import React, { createContext, useContext, useEffect, useState, useRef, useCallback } from 'react';
import {
  User as FirebaseUser,
  onAuthStateChanged,
  signInWithPopup,
  signInWithCredential,
  browserPopupRedirectResolver,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInAnonymously,
  signOut,
  updateProfile,
  updatePassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
  deleteUser,
  sendPasswordResetEmail,
  sendEmailVerification,
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, onSnapshot } from 'firebase/firestore';
import {
  auth,
  googleProvider,
  db,
  ADMIN_EMAIL,
  PRIMARY_SUPER_ADMIN_EMAIL,
  LEGACY_ADMIN_EMAIL,
  AUTHORIZED_ADMIN_EMAILS,
  isPrimarySuperAdminEmail,
  isAuthorizedAdminEmail,
  logFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  isNativeAndroidPlatform,
  isNativeGoogleAuthAvailable,
  isAndroidWebViewEnvironment,
  getGoogleAuthEnvironmentInfo,
  signInWithNativeGoogle,
  signOutNativeGoogle,
} from '../lib/nativeGoogleAuth';
import { UserProfile, UserRole, StaffMember, StaffPermission, AdminMember } from '../types';
import {
  loginSuperAdmin,
  loginSuperAdminWithFirebase,
  fetchSuperAdminSession,
  pingSuperAdminActivity,
  logoutSuperAdmin,
  clearInMemoryAdminToken,
  SuperAdminLoginResult,
} from '../lib/superAdminApi';

interface AuthContextType {
  currentUser: FirebaseUser | null;
  userProfile: UserProfile | null;
  staffRecord: StaffMember | null;
  adminRecord: AdminMember | null;
  isPrimarySuperAdmin: boolean;
  isSuperAdmin: boolean;
  isFirebaseAdminLinked: boolean;
  isStaff: boolean;
  isAdmin: boolean;
  hasPermission: (perm: StaffPermission) => boolean;
  loading: boolean;
  superAdminLoading: boolean;
  remainingIdleSeconds: number | null;
  superAdminExpiredNotice: string | null;
  clearSuperAdminExpiredNotice: () => void;
  loginSuperAdminWithFirebaseToken: (idToken?: string) => Promise<SuperAdminLoginResult>;
  loginSuperAdminWithPasscode: (passcode: string) => Promise<SuperAdminLoginResult>;
  logoutSuperAdminSession: () => Promise<void>;
  refreshSuperAdminSession: () => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  linkAdminGoogleAccount: (preferredEmail?: string) => Promise<void>;
  loginWithEmail: (email: string, pass: string) => Promise<void>;
  registerWithEmail: (email: string, pass: string, name: string, phone?: string) => Promise<void>;
  loginAsGuest: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  deleteCustomerAccount: (currentPassword?: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  logout: () => Promise<void>;
  updateProfileData: (data: Partial<UserProfile>) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function stripUndefined<T extends Record<string, any>>(obj: T): Partial<T> {
  const result: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      result[k] = v;
    }
  }
  return result as Partial<T>;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [staffRecord, setStaffRecord] = useState<StaffMember | null>(null);
  const [adminRecord, setAdminRecord] = useState<AdminMember | null>(null);
  const [loading, setLoading] = useState(true);

  // Server-verified Super Admin session state
  const [superAdminAuthenticated, setSuperAdminAuthenticated] = useState(false);
  const [superAdminLoading, setSuperAdminLoading] = useState(true);
  const [remainingIdleSeconds, setRemainingIdleSeconds] = useState<number | null>(null);
  const [superAdminExpiredNotice, setSuperAdminExpiredNotice] = useState<string | null>(null);

  const idleExpiresAtRef = useRef<number | null>(null);
  const lastActivityPingRef = useRef<number>(0);

  useEffect(() => {
    try {
      localStorage.removeItem('alwaqza_demo_admin');
    } catch {
      // ignore
    }
  }, []);

  const applySessionState = useCallback(
    (
      authenticated: boolean,
      idleExpiresAt?: number,
      remainingSec?: number,
      expiredReason?: string
    ) => {
      if (authenticated) {
        setSuperAdminAuthenticated(true);
        setSuperAdminExpiredNotice(null);
        const computedExpiry =
          typeof idleExpiresAt === 'number'
            ? idleExpiresAt
            : typeof remainingSec === 'number'
            ? Date.now() + remainingSec * 1000
            : Date.now() + 10 * 60 * 1000;
        idleExpiresAtRef.current = computedExpiry;
        setRemainingIdleSeconds(
          Math.max(0, Math.floor((computedExpiry - Date.now()) / 1000))
        );
      } else {
        setSuperAdminAuthenticated((wasAuthed) => {
          if (wasAuthed && expiredReason === 'inactivity') {
            setSuperAdminExpiredNotice(
              'تم إنهاء جلسة المسؤول الرئيسي تلقائياً بسبب عدم النشاط.'
            );
          }
          return false;
        });
        idleExpiresAtRef.current = null;
        setRemainingIdleSeconds(null);
        clearInMemoryAdminToken();
      }
    },
    []
  );

  const refreshSuperAdminSession = useCallback(async () => {
    try {
      const status = await fetchSuperAdminSession();
      applySessionState(
        Boolean(status.authenticated),
        status.idleExpiresAt,
        status.remainingIdleSeconds,
        status.expiredReason
      );
    } finally {
      setSuperAdminLoading(false);
    }
  }, [applySessionState]);

  // Verify Super Admin session on initial mount
  useEffect(() => {
    refreshSuperAdminSession();
  }, [refreshSuperAdminSession]);

  // Inactivity monitoring & automatic logout while Super Admin session is active
  useEffect(() => {
    if (!superAdminAuthenticated) return;

    const handleUserActivity = () => {
      const now = Date.now();
      if (now - lastActivityPingRef.current < 20000) return;
      lastActivityPingRef.current = now;
      pingSuperAdminActivity().then((status) => {
        if (status.authenticated) {
          applySessionState(true, status.idleExpiresAt, status.remainingIdleSeconds);
        } else {
          applySessionState(false, undefined, undefined, status.expiredReason || 'inactivity');
        }
      });
    };

    const events: (keyof WindowEventMap)[] = [
      'mousemove',
      'mousedown',
      'keydown',
      'touchstart',
      'scroll',
    ];
    events.forEach((ev) => window.addEventListener(ev, handleUserActivity, { passive: true }));

    // 1-second countdown ticker
    const countdownTimer = window.setInterval(() => {
      if (!idleExpiresAtRef.current) return;
      const secs = Math.max(0, Math.floor((idleExpiresAtRef.current - Date.now()) / 1000));
      setRemainingIdleSeconds(secs);
      if (secs <= 0) {
        logoutSuperAdmin().finally(() => {
          applySessionState(false, undefined, undefined, 'inactivity');
        });
      }
    }, 1000);

    // Periodic authoritative server check every 25s (does NOT extend idle timer)
    const serverPollTimer = window.setInterval(() => {
      refreshSuperAdminSession();
    }, 25000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshSuperAdminSession();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, handleUserActivity));
      window.clearInterval(countdownTimer);
      window.clearInterval(serverPollTimer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [superAdminAuthenticated, applySessionState, refreshSuperAdminSession]);

  // Sync profile from Firestore
  const fetchUserProfile = async (user: FirebaseUser) => {
    try {
      const userRef = doc(db, 'users', user.uid);
      const userSnap = await getDoc(userRef);

      const isPrimaryEmail = Boolean(
        user.email && isPrimarySuperAdminEmail(user.email) && user.emailVerified
      );
      const isLegacyEmail = Boolean(
        user.email && user.email.toLowerCase() === LEGACY_ADMIN_EMAIL.toLowerCase() && user.emailVerified
      );

      let expectedRole: UserRole = 'customer';
      if (isPrimaryEmail) {
        expectedRole = 'super_admin';
      } else if (isLegacyEmail) {
        expectedRole = 'admin';
      }

      if (userSnap.exists()) {
        const data = userSnap.data() as UserProfile;
        if (expectedRole !== 'customer' && data.role !== expectedRole) {
          try {
            await updateDoc(userRef, { role: expectedRole, updatedAt: new Date().toISOString() });
            data.role = expectedRole;
          } catch {
            // ignore if offline
          }
        }
        setUserProfile(data);
      } else {
        const newProfile: UserProfile = {
          userId: user.uid,
          email: user.email || `guest_${user.uid.slice(0, 6)}@alwaqza.local`,
          displayName:
            user.displayName ||
            (isPrimaryEmail
              ? 'المدير العام والمالك الأساسي'
              : isLegacyEmail
              ? 'المسؤول الإداري'
              : 'عميل متجر الوقزة'),
          phoneNumber: user.phoneNumber || '',
          photoURL: user.photoURL || '',
          role: expectedRole,
          favoriteIds: [],
          cartItems: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        await setDoc(userRef, newProfile);
        setUserProfile(newProfile);
      }

      // Ensure /admins/{uid} doc exists and is active for the primary super admin
      if (isPrimaryEmail) {
        try {
          const adminRef = doc(db, 'admins', user.uid);
          const adminSnap = await getDoc(adminRef);
          if (!adminSnap.exists()) {
            await setDoc(adminRef, {
              userId: user.uid,
              email: user.email,
              displayName: user.displayName || 'المدير العام والمالك الأساسي',
              role: 'super_admin',
              isPrimary: true,
              active: true,
              addedBy: 'system',
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            });
          }
        } catch (err) {
          console.warn('Admins record sync:', err);
        }
      }
    } catch (err) {
      console.warn('Error fetching or creating user profile:', err);
    }
  };

  useEffect(() => {
    let unsubscribeStaff: (() => void) | null = null;
    let unsubscribeAdmin: (() => void) | null = null;

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (unsubscribeStaff) {
        unsubscribeStaff();
        unsubscribeStaff = null;
      }
      if (unsubscribeAdmin) {
        unsubscribeAdmin();
        unsubscribeAdmin = null;
      }

      setCurrentUser(user);
      if (user) {
        await fetchUserProfile(user);

        // Auto-authenticate Super Admin session with the backend if verified primary super admin
        if (!user.isAnonymous && isPrimarySuperAdminEmail(user.email) && user.emailVerified) {
          try {
            const idToken = await user.getIdToken();
            loginSuperAdminWithFirebase(idToken).then((res) => {
              if (res.ok && res.authenticated) {
                lastActivityPingRef.current = Date.now();
                applySessionState(true, res.idleExpiresAt, res.remainingIdleSeconds);
              }
            }).catch(() => {});
          } catch (tokenErr) {
            console.warn('Auto Firebase Super Admin token auth:', tokenErr);
          }
        }

        // Live listener on staff/{uid} for real-time RBAC enforcement
        if (!user.isAnonymous) {
          unsubscribeStaff = onSnapshot(
            doc(db, 'staff', user.uid),
            (snap) => {
              if (snap.exists()) {
                setStaffRecord({ id: snap.id, ...snap.data() } as StaffMember);
              } else {
                setStaffRecord(null);
              }
            },
            () => {
              setStaffRecord(null);
            }
          );

          // Live listener on admins/{uid} for real-time admin status
          unsubscribeAdmin = onSnapshot(
            doc(db, 'admins', user.uid),
            (snap) => {
              if (snap.exists()) {
                setAdminRecord({ id: snap.id, ...snap.data() } as AdminMember);
              } else {
                setAdminRecord(null);
              }
            },
            () => {
              setAdminRecord(null);
            }
          );
        } else {
          setStaffRecord(null);
          setAdminRecord(null);
        }
      } else {
        setUserProfile(null);
        setStaffRecord(null);
        setAdminRecord(null);
      }
      setLoading(false);
    });

    return () => {
      unsubscribe();
      if (unsubscribeStaff) unsubscribeStaff();
      if (unsubscribeAdmin) unsubscribeAdmin();
    };
  }, []);

  const loginSuperAdminWithPasscode = async (passcode: string): Promise<SuperAdminLoginResult> => {
    const res = await loginSuperAdmin(passcode);
    if (res.ok && res.authenticated) {
      lastActivityPingRef.current = Date.now();
      applySessionState(true, res.idleExpiresAt, res.remainingIdleSeconds);
    }
    return res;
  };

  const logoutSuperAdminSession = async () => {
    await logoutSuperAdmin();
    applySessionState(false);
  };

  const formatGoogleAuthError = (err: any): { isCancelled: boolean; message: string } => {
    const code = String(err?.code || '');
    const raw = String(err?.message || '');
    const lower = `${code} ${raw}`.toLowerCase();

    if (
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/cancelled-popup-request' ||
      code === '12501' ||
      raw.includes('popup-closed-by-user') ||
      raw.includes('cancelled-popup-request') ||
      raw.includes('SIGN_IN_CANCELLED')
    ) {
      return {
        isCancelled: true,
        message: 'تم إلغاء تسجيل الدخول بحساب Google قبل إتمام العملية.',
      };
    }

    if (code === 'auth/unauthorized-domain' || lower.includes('unauthorized-domain')) {
      const activeHost =
        typeof window !== 'undefined' && window.location?.hostname
          ? window.location.hostname
          : 'غير معروف';
      return {
        isCancelled: false,
        message: `النطاق الحالي (${activeHost}) غير مصرح به في إعدادات Firebase Authentication (auth/unauthorized-domain). أضف هذا النطاق إلى Authorized domains في Firebase Console.`,
      };
    }

    if (code === 'auth/popup-blocked' || raw.includes('popup-blocked')) {
      return {
        isCancelled: false,
        message: 'تم حظر النافذة المنبثقة من المتصفح، يرجى السماح بالنوافذ المنبثقة والمحاولة مرة أخرى (auth/popup-blocked).',
      };
    }

    if (code === 'auth/operation-not-allowed' || lower.includes('operation-not-allowed')) {
      return {
        isCancelled: false,
        message: 'مزود تسجيل الدخول بحساب Google غير مفعّل في Firebase Console (auth/operation-not-allowed).',
      };
    }

    if (
      code === 'auth/account-exists-with-different-credential' ||
      lower.includes('account-exists-with-different-credential')
    ) {
      return {
        isCancelled: false,
        message: 'هذا البريد الإلكتروني مسجل مسبقاً بطريقة دخول أخرى (auth/account-exists-with-different-credential).',
      };
    }

    if (
      code === 'auth/network-request-failed' ||
      code === '7' ||
      raw.includes('GOOGLE_NETWORK_ERROR')
    ) {
      return {
        isCancelled: false,
        message: `تعذر الاتصال بخدمات Google أو Firebase (${code || 'network-error'}). تحقق من اتصال الإنترنت وحاول مرة أخرى.`,
      };
    }

    if (code === '10' || raw.includes('GOOGLE_DEVELOPER_ERROR')) {
      return {
        isCancelled: false,
        message:
          'خطأ إعدادات OAuth / SHA-1 في تطبيق Android (Google Sign-In ApiException 10). تأكد من تسجيل بصمة SHA-1 للتطبيق com.alwaqzastore.app في Firebase Console وتحديث google-services.json.',
      };
    }

    if (code === '12502' || raw.includes('GOOGLE_SIGN_IN_IN_PROGRESS')) {
      return {
        isCancelled: false,
        message: 'عملية تسجيل دخول بحساب Google جارية بالفعل، يرجى الانتظار لحظة والمحاولة مجدداً (12502).',
      };
    }

    if (code === '12500' || raw.includes('GOOGLE_SIGN_IN_FAILED')) {
      return {
        isCancelled: false,
        message:
          'فشل تسجيل الدخول بحساب Google على Android (كود 12500). تأكد من تفعيل مزود Google وإضافة بريد الدعم (Support email) وبصمة SHA-1 في Firebase Console.',
      };
    }

    if (
      code === 'auth/native-plugin-unavailable' ||
      code === 'UNIMPLEMENTED' ||
      raw.includes('not implemented on android')
    ) {
      return {
        isCancelled: false,
        message:
          'نسخة تطبيق Android المثبتة لا تحتوي على مكوّن المصادقة الأصلي NativeGoogleAuth. يرجى تثبيت النسخة المحدثة من التطبيق (auth/native-plugin-unavailable).',
      };
    }

    if (
      code === 'auth/invalid-api-key' ||
      code === 'auth/app-not-authorized' ||
      lower.includes('invalid-api-key') ||
      lower.includes('app-not-authorized')
    ) {
      return {
        isCancelled: false,
        message: `إعدادات مفتاح API أو تطبيق Firebase غير صالحة (${code || 'auth/invalid-api-key'}).`,
      };
    }

    if (
      code === 'auth/argument-error' ||
      lower.includes('argument-error')
    ) {
      return {
        isCancelled: false,
        message: `تعذر تمرير بيانات الاعتماد أو تهيئة نافذة Google إلى Firebase (${code || 'auth/argument-error'}). تم تسجيل التفاصيل في Console.`,
      };
    }

    if (
      code === 'auth/operation-not-supported-in-this-environment' ||
      raw.includes('disallowed_useragent') ||
      raw.includes('operation-not-supported-in-this-environment')
    ) {
      return {
        isCancelled: false,
        message: `تسجيل الدخول عبر المتصفح المدمج غير مدعوم (${code || 'auth/operation-not-supported-in-this-environment'}). استخدم تطبيق Android الرسمي أو المتصفح القياسي.`,
      };
    }

    return {
      isCancelled: false,
      message: raw
        ? `${raw}${code && !raw.includes(code) ? ` (${code})` : ''}`
        : `تعذر تسجيل الدخول بحساب Google (${code || 'unknown-error'}).`,
    };
  };

  const signInWithGooglePlatform = async () => {
    const envInfo = getGoogleAuthEnvironmentInfo();
    console.info('[GoogleAuth] Environment check:', envInfo);

    if (isNativeAndroidPlatform()) {
      if (!isNativeGoogleAuthAvailable()) {
        const err = new Error(
          'مكوّن NativeGoogleAuth غير مدمج في هذه النسخة من تطبيق Android. يرجى تحديث APK التطبيق.'
        ) as Error & { code?: string };
        err.code = 'auth/native-plugin-unavailable';
        throw err;
      }

      const nativeResult = await signInWithNativeGoogle();
      const idToken = typeof nativeResult?.idToken === 'string' ? nativeResult.idToken.trim() : '';
      if (!idToken || idToken.split('.').length !== 3) {
        const err = new Error(
          'لم يُرجع Google رمز التحقق (idToken) بصيغة JWT صالحة. تأكد من إعداد Web Client ID و SHA-1 في Firebase Console.'
        ) as Error & { code?: string };
        err.code = 'auth/missing-id-token';
        throw err;
      }

      const credential = GoogleAuthProvider.credential(idToken);
      console.info('[GoogleAuth] Created Firebase GoogleAuthCredential', {
        providerId: credential.providerId,
        signInMethod: credential.signInMethod,
        tokenLength: idToken.length,
      });

      const result = await signInWithCredential(auth, credential);
      if (result.user) {
        await fetchUserProfile(result.user);
      }
      return;
    }

    if (isAndroidWebViewEnvironment()) {
      const err = new Error(
        'تسجيل الدخول عبر Google Popup غير مدعوم داخل Android WebView. يرجى استخدام تطبيق Android الرسمي المحدّث أو المتصفح الخارجي.'
      ) as Error & { code?: string };
      err.code = 'auth/operation-not-supported-in-this-environment';
      throw err;
    }

    googleProvider.setCustomParameters({ prompt: 'select_account' });
    const result = await signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
    if (result.user) {
      await fetchUserProfile(result.user);
    }
  };

  const loginWithGoogle = async () => {
    try {
      await signInWithGooglePlatform();
    } catch (err: any) {
      const parsed = formatGoogleAuthError(err);
      if (!parsed.isCancelled) {
        console.error('[GoogleAuth Error Details]', {
          code: err?.code || null,
          name: err?.name || null,
          message: err?.message || String(err),
          customData: err?.customData || null,
          env: getGoogleAuthEnvironmentInfo(),
          error: err,
        });
      }
      const wrapped = new Error(parsed.message) as Error & { code?: string; isCancelled?: boolean };
      wrapped.code = err?.code;
      wrapped.isCancelled = parsed.isCancelled;
      throw wrapped;
    }
  };

  const linkAdminGoogleAccount = async (preferredEmail?: string) => {
    const targetEmail = (preferredEmail || PRIMARY_SUPER_ADMIN_EMAIL).toLowerCase();
    try {
      if (currentUser && currentUser.email?.toLowerCase() !== targetEmail) {
        await signOutNativeGoogle();
        await signOut(auth);
      }
      await signInWithGooglePlatform();
    } catch (err: any) {
      const parsed = formatGoogleAuthError(err);
      if (!parsed.isCancelled) {
        console.error('[Admin GoogleAuth Error Details]', {
          code: err?.code || null,
          name: err?.name || null,
          message: err?.message || String(err),
          customData: err?.customData || null,
          env: getGoogleAuthEnvironmentInfo(),
          error: err,
        });
      }
      const wrapped = new Error(parsed.message) as Error & { code?: string; isCancelled?: boolean };
      wrapped.code = err?.code;
      wrapped.isCancelled = parsed.isCancelled;
      throw wrapped;
    }
  };

  const loginWithEmail = async (email: string, pass: string) => {
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), pass);
      if (cred.user) {
        await fetchUserProfile(cred.user);
        if (isPrimarySuperAdminEmail(cred.user.email) && cred.user.emailVerified) {
          const idToken = await cred.user.getIdToken(true);
          loginSuperAdminWithFirebase(idToken).then((res) => {
            if (res.ok && res.authenticated) {
              lastActivityPingRef.current = Date.now();
              applySessionState(true, res.idleExpiresAt, res.remainingIdleSeconds);
            }
          }).catch(() => {});
        }
      }
    } catch (err) {
      console.error('Email sign in failed:', err);
      throw err;
    }
  };

  const registerWithEmail = async (email: string, pass: string, name: string, phone?: string) => {
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), pass);
      if (cred.user) {
        await updateProfile(cred.user, { displayName: name.trim() });
        try {
          await sendEmailVerification(cred.user);
        } catch {
          // non-blocking
        }
        const newProfile: UserProfile = {
          userId: cred.user.uid,
          email: email.trim(),
          displayName: name.trim(),
          phoneNumber: (phone || '').trim(),
          role: 'customer',
          favoriteIds: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        await setDoc(doc(db, 'users', cred.user.uid), newProfile);
        setUserProfile(newProfile);
      }
    } catch (err) {
      console.error('Email registration failed:', err);
      throw err;
    }
  };

  const loginAsGuest = async () => {
    try {
      const cred = await signInAnonymously(auth);
      if (cred.user) {
        await fetchUserProfile(cred.user);
      }
    } catch (err) {
      console.error('Anonymous login failed:', err);
      throw err;
    }
  };

  const resetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    if (!currentUser || !currentUser.email) {
      throw new Error('لا يوجد حساب مسجل بالبريد الإلكتروني حالياً.');
    }
    const credential = EmailAuthProvider.credential(currentUser.email, currentPassword);
    await reauthenticateWithCredential(currentUser, credential);
    await updatePassword(currentUser, newPassword);
  };

  const deleteCustomerAccount = async (currentPassword?: string) => {
    if (!currentUser) return;
    if (superAdminAuthenticated || isPrimarySuperAdminEmail(currentUser.email)) {
      throw new Error('لا يمكن حذف حساب المسؤول الرئيسي من واجهة المتجر.');
    }
    const usesPassword = currentUser.providerData.some((p) => p.providerId === 'password');
    if (usesPassword && currentUser.email) {
      if (!currentPassword) {
        throw new Error('يرجى إدخال كلمة المرور لتأكيد حذف الحساب.');
      }
      const credential = EmailAuthProvider.credential(currentUser.email, currentPassword);
      await reauthenticateWithCredential(currentUser, credential);
    }
    const uid = currentUser.uid;
    await deleteDoc(doc(db, 'users', uid));
    await deleteUser(currentUser);
    setCurrentUser(null);
    setUserProfile(null);
    setStaffRecord(null);
    setAdminRecord(null);
  };

  const resendVerificationEmail = async () => {
    if (!currentUser || currentUser.isAnonymous) return;
    await sendEmailVerification(currentUser);
  };

  const logout = async () => {
    try {
      if (superAdminAuthenticated) {
        await logoutSuperAdmin();
        applySessionState(false);
      }
      await signOutNativeGoogle();
      await signOut(auth);
      setCurrentUser(null);
      setUserProfile(null);
      setStaffRecord(null);
      setAdminRecord(null);
    } catch (err) {
      console.error('Sign out failed:', err);
    }
  };

  const updateProfileData = async (data: Partial<UserProfile>) => {
    if (!currentUser) return;
    try {
      const userRef = doc(db, 'users', currentUser.uid);
      const { role: _ignoredRole, userId: _ignoredUid, ...safeData } = data;
      const payload = stripUndefined({
        ...safeData,
        updatedAt: new Date().toISOString(),
      });
      await setDoc(
        userRef,
        {
          userId: currentUser.uid,
          email: userProfile?.email || currentUser.email || `guest_${currentUser.uid.slice(0, 6)}@alwaqza.local`,
          role: userProfile?.role || 'customer',
          ...payload,
        },
        { merge: true }
      );
      if (safeData.displayName && currentUser.displayName !== safeData.displayName) {
        try {
          await updateProfile(currentUser, { displayName: safeData.displayName });
        } catch {
          // ignore
        }
      }
      setUserProfile((prev) => (prev ? { ...prev, ...payload } : null));
    } catch (err) {
      logFirestoreError(err, OperationType.UPDATE, `users/${currentUser.uid}`);
      throw err;
    }
  };

  const isPrimarySuperAdmin = Boolean(
    currentUser?.email &&
      isPrimarySuperAdminEmail(currentUser.email) &&
      currentUser.emailVerified
  );

  // Super Admin: either server-verified session OR authenticated with verified primary email
  const isSuperAdmin = Boolean(
    superAdminAuthenticated ||
      isPrimarySuperAdmin ||
      (adminRecord && adminRecord.role === 'super_admin' && adminRecord.active !== false && isPrimarySuperAdmin)
  );

  const isStaff = Boolean(!isSuperAdmin && staffRecord && staffRecord.active === true);

  const isRegisteredAdmin = Boolean(
    !isSuperAdmin &&
      adminRecord &&
      adminRecord.active !== false
  );

  const isFirebaseAdminLinked = Boolean(
    (currentUser?.email &&
      isAuthorizedAdminEmail(currentUser.email) &&
      currentUser.emailVerified) ||
      isRegisteredAdmin
  );

  const isAdmin = Boolean(
    isSuperAdmin ||
      isStaff ||
      isRegisteredAdmin ||
      (currentUser?.email && isAuthorizedAdminEmail(currentUser.email) && currentUser.emailVerified)
  );

  const hasPermission = (perm: StaffPermission): boolean => {
    if (isSuperAdmin || isPrimarySuperAdmin) return true;
    if (isRegisteredAdmin) return true;
    if (currentUser?.email && isAuthorizedAdminEmail(currentUser.email) && currentUser.emailVerified) return true;
    if (!isStaff || !staffRecord) return false;
    return staffRecord.permissions.includes(perm);
  };

  const loginSuperAdminWithFirebaseToken = async (
    customToken?: string
  ): Promise<SuperAdminLoginResult> => {
    try {
      const token = customToken || (await currentUser?.getIdToken(true));
      if (!token) {
        return { ok: false, error: 'تعذر الحصول على رمز التحقق من Firebase.' };
      }
      const res = await loginSuperAdminWithFirebase(token);
      if (res.ok && res.authenticated) {
        lastActivityPingRef.current = Date.now();
        applySessionState(true, res.idleExpiresAt, res.remainingIdleSeconds);
      }
      return res;
    } catch (err: any) {
      return { ok: false, error: err?.message || 'فشل التحقق عبر الخادم.' };
    }
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        userProfile,
        staffRecord,
        adminRecord,
        isPrimarySuperAdmin,
        isSuperAdmin,
        isFirebaseAdminLinked,
        isStaff,
        isAdmin,
        hasPermission,
        loading,
        superAdminLoading,
        remainingIdleSeconds,
        superAdminExpiredNotice,
        clearSuperAdminExpiredNotice: () => setSuperAdminExpiredNotice(null),
        loginSuperAdminWithFirebaseToken,
        loginSuperAdminWithPasscode,
        logoutSuperAdminSession,
        refreshSuperAdminSession,
        loginWithGoogle,
        linkAdminGoogleAccount,
        loginWithEmail,
        registerWithEmail,
        loginAsGuest,
        resetPassword,
        changePassword,
        deleteCustomerAccount,
        resendVerificationEmail,
        logout,
        updateProfileData,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
