import { initializeApp } from 'firebase/app';
import {
  getAuth,
  initializeAuth,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  browserPopupRedirectResolver,
  GoogleAuthProvider,
  Auth,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  doc,
  getDocFromServer,
  Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

let authInstance: Auth;
try {
  authInstance = initializeAuth(app, {
    persistence: [
      indexedDBLocalPersistence,
      browserLocalPersistence,
      browserSessionPersistence,
    ],
    popupRedirectResolver: browserPopupRedirectResolver,
  });
} catch (err) {
  console.warn('[Firebase Auth] initializeAuth fallback to getAuth:', err);
  authInstance = getAuth(app);
}
export const auth = authInstance;

let firestoreInstance: Firestore;
try {
  firestoreInstance = initializeFirestore(
    app,
    {
      localCache: memoryLocalCache(),
    },
    firebaseConfig.firestoreDatabaseId
  );
} catch {
  firestoreInstance = getFirestore(app, firebaseConfig.firestoreDatabaseId);
}

export const db = firestoreInstance;
export const googleProvider = new GoogleAuthProvider();

export const PRIMARY_SUPER_ADMIN_EMAIL = 'alwqza.store@gmail.com';
export const LEGACY_ADMIN_EMAIL = 'alwaqzastoreapp@gmail.com';
export const ADMIN_EMAIL = PRIMARY_SUPER_ADMIN_EMAIL;
export const AUTHORIZED_ADMIN_EMAILS = [
  PRIMARY_SUPER_ADMIN_EMAIL.toLowerCase(),
  LEGACY_ADMIN_EMAIL.toLowerCase(),
];

export function isPrimarySuperAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === PRIMARY_SUPER_ADMIN_EMAIL.toLowerCase();
}

export function isAuthorizedAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const lower = email.trim().toLowerCase();
  return AUTHORIZED_ADMIN_EMAILS.includes(lower);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function logFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  return errInfo;
}

export function getFriendlyFirestoreErrorMessage(
  error: unknown,
  isFirebaseAdminLinked?: boolean
): string {
  const raw = error instanceof Error ? error.message : String(error || '');
  const lower = raw.toLowerCase();

  if (lower.includes('permission-denied') || lower.includes('insufficient permissions')) {
    if (isFirebaseAdminLinked === false) {
      return 'يرجى ربط حساب Google الإداري أولاً عبر زر «ربط قاعدة البيانات السحابية» أعلى لوحة التحكم لحفظ التعديلات.';
    }
    return 'ليس لديك صلاحية تنفيذ هذا الإجراء في قاعدة البيانات.';
  }

  if (
    lower.includes('unavailable') ||
    lower.includes('offline') ||
    lower.includes('network') ||
    lower.includes('failed to get document')
  ) {
    return 'تعذر الاتصال بقاعدة البيانات السحابية. تحقق من الإنترنت وحاول مرة أخرى.';
  }

  if (
    lower.includes('exceeds the maximum') ||
    lower.includes('too large') ||
    lower.includes('invalid-argument') ||
    lower.includes('resource-exhausted')
  ) {
    return 'حجم البيانات أو الصورة كبير جداً. يرجى اختيار صورة أصغر أو تقليل عدد الصور.';
  }

  return 'تعذر إتمام العملية حالياً. يرجى المحاولة مرة أخرى.';
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo = logFirestoreError(error, operationType, path);
  throw new Error(JSON.stringify(errInfo));
}

// Test connection on boot per SKILL.md
export async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore offline mode active — serving cached data.');
    }
  }
}
testConnection();
