import React, { useState, useEffect } from 'react';
import {
  User,
  MapPin,
  Package,
  Link2,
  Heart,
  ShieldCheck,
  LogOut,
  Save,
  Plus,
  Trash2,
  KeyRound,
  MailCheck,
  Star,
  Bell,
  Settings,
  AlertTriangle,
} from 'lucide-react';
import {
  collection,
  onSnapshot,
  addDoc,
  deleteDoc,
  doc,
  updateDoc,
} from 'firebase/firestore';
import {
  db,
  logFirestoreError,
  getFriendlyFirestoreErrorMessage,
  OperationType,
} from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { SavedAddress } from '../types';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { SmartImage } from '../components/common/SmartImage';
import { ImageUploader } from '../components/common/ImageUploader';

interface AccountPageProps {
  setCurrentTab: (tab: string) => void;
  onOpenAuth: () => void;
}

export const AccountPage: React.FC<AccountPageProps> = ({ setCurrentTab, onOpenAuth }) => {
  const {
    currentUser,
    userProfile,
    isAdmin,
    isSuperAdmin,
    isPrimarySuperAdmin,
    isStaff,
    logout,
    updateProfileData,
    resetPassword,
    changePassword,
    deleteCustomerAccount,
    resendVerificationEmail,
  } = useAuth();
  const { showToast } = useCart();

  const [displayName, setDisplayName] = useState(userProfile?.displayName || '');
  const [phoneNumber, setPhoneNumber] = useState(userProfile?.phoneNumber || '');
  const [governorate, setGovernorate] = useState(userProfile?.governorate || 'صنعاء');
  const [city, setCity] = useState(userProfile?.city || '');
  const [address, setAddress] = useState(userProfile?.address || '');
  const [photoURL, setPhotoURL] = useState(userProfile?.photoURL || '');
  const [saving, setSaving] = useState(false);

  // Direct Password Change State
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [changingPass, setChangingPass] = useState(false);

  // Delete Account State
  const [showDeleteAccount, setShowDeleteAccount] = useState(false);
  const [deletePass, setDeletePass] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  // Saved Addresses CRUD
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [showAddAddress, setShowAddAddress] = useState(false);
  const [addrLabel, setAddrLabel] = useState('');
  const [addrRecipient, setAddrRecipient] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [addrGov, setAddrGov] = useState('صنعاء');
  const [addrCity, setAddrCity] = useState('');
  const [addrArea, setAddrArea] = useState('');
  const [addrDetails, setAddrDetails] = useState('');
  const [addrDefault, setAddrDefault] = useState(false);
  const [deleteAddrId, setDeleteAddrId] = useState<string | null>(null);

  useEffect(() => {
    if (userProfile) {
      setDisplayName(userProfile.displayName || '');
      setPhoneNumber(userProfile.phoneNumber || '');
      setGovernorate(userProfile.governorate || 'صنعاء');
      setCity(userProfile.city || '');
      setAddress(userProfile.address || '');
      setPhotoURL(userProfile.photoURL || '');
      setAddrRecipient(userProfile.displayName || '');
      setAddrPhone(userProfile.phoneNumber || '');
    }
  }, [userProfile]);

  useEffect(() => {
    if (!currentUser || currentUser.isAnonymous) {
      setAddresses([]);
      return;
    }

    const unsubscribe = onSnapshot(
      collection(db, 'users', currentUser.uid, 'addresses'),
      (snap) => {
        const list: SavedAddress[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() } as SavedAddress));
        list.sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
        setAddresses(list);
      },
      () => {}
    );

    return () => unsubscribe();
  }, [currentUser?.uid]);

  if (!currentUser) {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-rose-50 text-rose-800 flex items-center justify-center mx-auto">
          <User className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-gray-900">حسابي</h2>
        <p className="text-xs text-gray-500">
          سجل الدخول لحفظ عناوين التوصيل، إدارة الطلبات، ومتابعة العروض الحصرية.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="bg-rose-800 hover:bg-rose-900 text-white text-xs font-bold px-6 py-2.5 rounded-xl cursor-pointer"
        >
          تسجيل الدخول / إنشاء حساب
        </button>
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfileData({
        displayName,
        phoneNumber,
        governorate,
        city,
        address,
        photoURL: photoURL.trim(),
      });
      showToast('تم حفظ وتحديث بيانات حسابك بنجاح! ✓');
    } catch {
      showToast('تعذر حفظ البيانات، يرجى المحاولة لاحقاً');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateAvatar = async (nextUrl: string) => {
    setPhotoURL(nextUrl);
    try {
      await updateProfileData({ photoURL: nextUrl.trim() });
      showToast('تم تحديث الصورة الشخصية بنجاح ✓');
    } catch {
      showToast('تعذر حفظ الصورة الشخصية');
    }
  };

  const handleDirectPasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPass.length < 6) {
      showToast('كلمة المرور الجديدة يجب أن لا تقل عن 6 أحرف.');
      return;
    }
    setChangingPass(true);
    try {
      await changePassword(currentPass, newPass);
      setCurrentPass('');
      setNewPass('');
      setShowPasswordModal(false);
      showToast('تم تغيير كلمة المرور بنجاح ✓');
    } catch (err: any) {
      showToast(err?.message || 'تعذر تغيير كلمة المرور، تأكد من صحة كلمة المرور الحالية.');
    } finally {
      setChangingPass(false);
    }
  };

  const handleConfirmDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeletingAccount(true);
    try {
      await deleteCustomerAccount(deletePass || undefined);
      showToast('تم حذف حسابك وبياناتك الشخصية بنجاح.');
      setCurrentTab('home');
    } catch (err: any) {
      showToast(err?.message || 'تعذر حذف الحساب.');
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || currentUser.isAnonymous) return;

    try {
      if (addrDefault) {
        for (const existing of addresses) {
          if (existing.isDefault) {
            await updateDoc(doc(db, 'users', currentUser.uid, 'addresses', existing.id), {
              isDefault: false,
            });
          }
        }
      }

      await addDoc(collection(db, 'users', currentUser.uid, 'addresses'), {
        label: addrLabel.trim() || 'المنزل',
        recipientName: addrRecipient.trim(),
        phone: addrPhone.trim(),
        governorate: addrGov,
        city: addrCity.trim(),
        area: addrArea.trim(),
        address: addrDetails.trim(),
        isDefault: addrDefault || addresses.length === 0,
        createdAt: new Date().toISOString(),
      });

      setAddrLabel('');
      setAddrCity('');
      setAddrArea('');
      setAddrDetails('');
      setAddrDefault(false);
      setShowAddAddress(false);
      showToast('تمت إضافة العنوان إلى حسابك بنجاح ✓');
    } catch (err) {
      logFirestoreError(err, OperationType.CREATE, `users/${currentUser.uid}/addresses`);
      showToast(getFriendlyFirestoreErrorMessage(err));
    }
  };

  const handleSetDefaultAddress = async (addrId: string) => {
    if (!currentUser) return;
    try {
      for (const a of addresses) {
        if (a.isDefault && a.id !== addrId) {
          await updateDoc(doc(db, 'users', currentUser.uid, 'addresses', a.id), {
            isDefault: false,
          });
        }
      }
      await updateDoc(doc(db, 'users', currentUser.uid, 'addresses', addrId), {
        isDefault: true,
      });
      showToast('تم تعيين العنوان الافتراضي بنجاح');
    } catch (err) {
      logFirestoreError(err, OperationType.UPDATE, `users/${currentUser.uid}/addresses/${addrId}`);
      showToast(getFriendlyFirestoreErrorMessage(err));
    }
  };

  const confirmDeleteAddress = async () => {
    if (!deleteAddrId || !currentUser) return;
    const id = deleteAddrId;
    setDeleteAddrId(null);
    try {
      await deleteDoc(doc(db, 'users', currentUser.uid, 'addresses', id));
      showToast('تم حذف العنوان');
    } catch (err) {
      logFirestoreError(err, OperationType.DELETE, `users/${currentUser.uid}/addresses/${id}`);
      showToast(getFriendlyFirestoreErrorMessage(err));
    }
  };

  const handleSendPasswordReset = async () => {
    if (!currentUser?.email) return;
    try {
      await resetPassword(currentUser.email);
      showToast('تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني.');
    } catch {
      showToast('تعذر إرسال رابط التغيير حالياً.');
    }
  };

  const handleResendVerification = async () => {
    try {
      await resendVerificationEmail();
      showToast('تم إرسال رابط تأكيد البريد الإلكتروني، يرجى مراجعة بريدك.');
    } catch {
      showToast('تم إرسال الطلب مسبقاً، يرجى الانتظار قليلاً.');
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      {/* User Header Profile Card */}
      <div className="bg-white rounded-3xl p-6 border border-gray-200/90 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-4 text-center sm:text-right">
          {photoURL ? (
            <SmartImage
              src={photoURL}
              alt={userProfile?.displayName || 'صورة العميل'}
              className="w-18 h-18 rounded-2xl object-cover shadow-md border-2 border-amber-400 shrink-0"
            />
          ) : (
            <div className="w-18 h-18 rounded-2xl bg-gradient-to-tr from-rose-900 to-rose-700 text-white flex items-center justify-center text-2xl font-black shadow-md border-2 border-amber-400 shrink-0">
              {(userProfile?.displayName || currentUser.email || 'ع')[0].toUpperCase()}
            </div>
          )}
          <div>
            <div className="flex items-center gap-2 justify-center sm:justify-start flex-wrap">
              <h2 className="text-xl font-black text-gray-900">
                {userProfile?.displayName || 'عميل متجر الوقزة'}
              </h2>
              {isPrimarySuperAdmin ? (
                <span className="bg-gradient-to-r from-amber-200 to-yellow-100 text-rose-950 text-[10px] font-black px-2.5 py-0.5 rounded-md border border-amber-400">
                  المسؤول الرئيسي والأساسي 👑
                </span>
              ) : isSuperAdmin ? (
                <span className="bg-amber-100 text-amber-900 text-[10px] font-black px-2 py-0.5 rounded-md border border-amber-300">
                  المدير العام ⭐
                </span>
              ) : isAdmin && !isStaff ? (
                <span className="bg-indigo-100 text-indigo-900 text-[10px] font-black px-2 py-0.5 rounded-md border border-indigo-300">
                  مسؤول إداري 🛡️
                </span>
              ) : isAdmin ? (
                <span className="bg-blue-100 text-blue-900 text-[10px] font-black px-2 py-0.5 rounded-md border border-blue-300">
                  موظف إداري
                </span>
              ) : null}
            </div>
            <p className="text-xs text-gray-500 font-mono mt-0.5">
              {currentUser.isAnonymous ? 'حساب زائر مؤقت' : currentUser.email}
            </p>
            <span className="text-[11px] text-rose-800 font-bold block mt-1">
              «اختيارك أسهل… ووصولك أسرع»
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 justify-center">
          {isAdmin && (
            <button
              type="button"
              onClick={() => setCurrentTab('admin')}
              className="bg-amber-500 hover:bg-amber-600 text-gray-950 text-xs font-black px-4 py-2.5 rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>لوحة تحكم الإدارة</span>
            </button>
          )}

          {!currentUser.isAnonymous && currentUser.email && (
            <button
              type="button"
              onClick={() => setShowPasswordModal(!showPasswordModal)}
              className="px-3 py-2.5 text-xs font-bold text-gray-700 hover:text-gray-950 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5"
              title="تغيير كلمة المرور"
            >
              <KeyRound className="w-4 h-4" />
              <span>تغيير كلمة المرور</span>
            </button>
          )}

          <button
            type="button"
            onClick={logout}
            className="p-2.5 text-gray-600 hover:text-rose-800 bg-gray-50 hover:bg-rose-50 rounded-xl border border-gray-200 transition-colors cursor-pointer flex items-center gap-1.5 text-xs font-bold"
            title="تسجيل الخروج"
          >
            <LogOut className="w-4 h-4" />
            <span className="sm:hidden">خروج</span>
          </button>
        </div>
      </div>

      {/* Password Change Inline Card */}
      {showPasswordModal && !currentUser.isAnonymous && (
        <div className="bg-white rounded-3xl p-6 border border-rose-200 shadow-sm space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-black text-sm text-gray-900 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-rose-800" />
              تغيير كلمة المرور للحساب
            </h3>
            <button
              type="button"
              onClick={handleSendPasswordReset}
              className="text-rose-800 font-bold hover:underline cursor-pointer"
            >
              أو إرسال رابط استعادة للبريد
            </button>
          </div>
          <form onSubmit={handleDirectPasswordChange} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="password"
              required
              value={currentPass}
              onChange={(e) => setCurrentPass(e.target.value)}
              placeholder="كلمة المرور الحالية"
              className="px-3 py-2 border border-gray-300 rounded-xl bg-gray-50"
            />
            <input
              type="password"
              required
              minLength={6}
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              placeholder="كلمة المرور الجديدة (6 أحرف+)"
              className="px-3 py-2 border border-gray-300 rounded-xl bg-gray-50"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={changingPass}
                className="flex-1 bg-rose-800 hover:bg-rose-900 text-white font-bold rounded-xl px-4 py-2 cursor-pointer disabled:opacity-50"
              >
                {changingPass ? 'جارٍ التحديث...' : 'حفظ كلمة المرور'}
              </button>
              <button
                type="button"
                onClick={() => setShowPasswordModal(false)}
                className="px-3 py-2 bg-gray-100 text-gray-700 font-bold rounded-xl cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Email verification notice if applicable */}
      {!currentUser.isAnonymous && !currentUser.emailVerified && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <MailCheck className="w-5 h-5 text-amber-700 shrink-0" />
            <span>بريدك الإلكتروني غير مؤكد بعد. يرجى تأكيده لحماية حسابك بشكل كامل.</span>
          </div>
          <button
            type="button"
            onClick={handleResendVerification}
            className="bg-amber-400 hover:bg-amber-500 text-gray-950 font-bold px-4 py-2 rounded-xl cursor-pointer self-start sm:self-auto shrink-0"
          >
            إرسال رابط التأكيد
          </button>
        </div>
      )}

      {/* Quick shortcuts */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <button
          type="button"
          onClick={() => setCurrentTab('my_orders')}
          className="p-4 rounded-2xl bg-white border border-gray-200/90 hover:border-rose-400 shadow-xs flex items-center gap-3 transition-all cursor-pointer text-right"
        >
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-800 flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <span className="font-bold text-xs text-gray-900 block">طلباتي</span>
            <span className="text-[11px] text-gray-400">تتبع الشحنات</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setCurrentTab('my_requests')}
          className="p-4 rounded-2xl bg-white border border-gray-200/90 hover:border-amber-400 shadow-xs flex items-center gap-3 transition-all cursor-pointer text-right"
        >
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
            <Link2 className="w-5 h-5" />
          </div>
          <div>
            <span className="font-bold text-xs text-gray-900 block">طلبات الروابط</span>
            <span className="text-[11px] text-gray-400">عروض الأسعار</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setCurrentTab('favorites')}
          className="p-4 rounded-2xl bg-white border border-gray-200/90 hover:border-rose-400 shadow-xs flex items-center gap-3 transition-all cursor-pointer text-right"
        >
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-800 flex items-center justify-center shrink-0">
            <Heart className="w-5 h-5" />
          </div>
          <div>
            <span className="font-bold text-xs text-gray-900 block">المفضلة</span>
            <span className="text-[11px] text-gray-400">منتجاتك المحفوظة</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setCurrentTab('notifications')}
          className="p-4 rounded-2xl bg-white border border-gray-200/90 hover:border-rose-400 shadow-xs flex items-center gap-3 transition-all cursor-pointer text-right"
        >
          <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <span className="font-bold text-xs text-gray-900 block">الإشعارات</span>
            <span className="text-[11px] text-gray-400">سجل التنبيهات</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setCurrentTab('settings')}
          className="p-4 rounded-2xl bg-white border border-gray-200/90 hover:border-rose-400 shadow-xs flex items-center gap-3 transition-all cursor-pointer text-right"
        >
          <div className="w-10 h-10 rounded-xl bg-gray-100 text-gray-800 flex items-center justify-center shrink-0">
            <Settings className="w-5 h-5" />
          </div>
          <div>
            <span className="font-bold text-xs text-gray-900 block">الإعدادات</span>
            <span className="text-[11px] text-gray-400">المظهر والتنبيه</span>
          </div>
        </button>
      </div>

      {/* Saved Addresses Manager */}
      {!currentUser.isAnonymous && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-200/90 shadow-sm space-y-5">
          <div className="flex items-center justify-between border-b border-gray-100 pb-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-800 flex items-center justify-center">
                <MapPin className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-black text-gray-900 text-sm sm:text-base">العناوين المحفوظة</h3>
                <p className="text-xs text-gray-500">أضف عناوينك (المنزل، العمل) لاختيارها بضغطة واحدة عند الطلب</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowAddAddress(!showAddAddress)}
              className="bg-rose-800 hover:bg-rose-900 text-white text-xs font-bold px-3.5 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>عنوان جديد</span>
            </button>
          </div>

          {showAddAddress && (
            <form onSubmit={handleAddAddress} className="bg-gray-50 p-4 rounded-2xl border border-gray-200 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={addrLabel}
                  onChange={(e) => setAddrLabel(e.target.value)}
                  placeholder="تسمية العنوان (مثال: المنزل، المكتب)"
                  className="px-3 py-2 bg-white border border-gray-300 rounded-xl"
                />
                <input
                  type="text"
                  required
                  value={addrRecipient}
                  onChange={(e) => setAddrRecipient(e.target.value)}
                  placeholder="اسم المستلم"
                  className="px-3 py-2 bg-white border border-gray-300 rounded-xl"
                />
                <input
                  type="tel"
                  required
                  value={addrPhone}
                  onChange={(e) => setAddrPhone(e.target.value)}
                  placeholder="رقم الهاتف"
                  className="px-3 py-2 bg-white border border-gray-300 rounded-xl text-left dir-ltr"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={addrGov}
                  onChange={(e) => setAddrGov(e.target.value)}
                  className="px-3 py-2 bg-white border border-gray-300 rounded-xl font-bold"
                >
                  <option value="صنعاء">صنعاء</option>
                  <option value="عدن">عدن</option>
                  <option value="تعز">تعز</option>
                  <option value="الحديدة">الحديدة</option>
                  <option value="إب">إب</option>
                  <option value="حضرموت">حضرموت</option>
                  <option value="ذمار">ذمار</option>
                  <option value="مأرب">مأرب</option>
                  <option value="عمران">عمران</option>
                  <option value="لحج">لحج</option>
                  <option value="محافظة أخرى">محافظة أخرى</option>
                </select>
                <input
                  type="text"
                  required
                  value={addrCity}
                  onChange={(e) => setAddrCity(e.target.value)}
                  placeholder="المدينة / المديرية"
                  className="px-3 py-2 bg-white border border-gray-300 rounded-xl"
                />
                <input
                  type="text"
                  value={addrArea}
                  onChange={(e) => setAddrArea(e.target.value)}
                  placeholder="الحي / الشارع"
                  className="px-3 py-2 bg-white border border-gray-300 rounded-xl"
                />
              </div>
              <input
                type="text"
                required
                value={addrDetails}
                onChange={(e) => setAddrDetails(e.target.value)}
                placeholder="العنوان التفصيلي وأقرب معلم..."
                className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl"
              />
              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-2 font-bold text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={addrDefault}
                    onChange={(e) => setAddrDefault(e.target.checked)}
                    className="w-4 h-4 rounded text-rose-800"
                  />
                  <span>تعيين كعنوان افتراضي</span>
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddAddress(false)}
                    className="px-4 py-2 rounded-xl bg-gray-200 text-gray-700 font-bold cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-rose-800 text-white font-bold cursor-pointer"
                  >
                    حفظ العنوان
                  </button>
                </div>
              </div>
            </form>
          )}

          {addresses.length === 0 ? (
            <p className="text-xs text-gray-400 text-center py-4">
              لا توجد عناوين إضافية محفوظة بعد.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {addresses.map((addr) => (
                <div
                  key={addr.id}
                  className={`p-4 rounded-2xl border text-xs space-y-1.5 ${
                    addr.isDefault ? 'border-rose-300 bg-rose-50/40' : 'border-gray-200 bg-gray-50/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="font-black text-gray-900">{addr.label}</span>
                      {addr.isDefault && (
                        <span className="bg-rose-800 text-white text-[9px] px-2 py-0.5 rounded-full font-bold">
                          افتراضي
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      {!addr.isDefault && (
                        <button
                          type="button"
                          onClick={() => handleSetDefaultAddress(addr.id)}
                          className="p-1 text-gray-500 hover:text-amber-600 cursor-pointer"
                          title="تعيين كافتراضي"
                        >
                          <Star className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDeleteAddrId(addr.id)}
                        className="p-1 text-gray-400 hover:text-rose-800 cursor-pointer"
                        title="حذف"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="font-bold text-gray-700">{addr.recipientName} — {addr.phone}</p>
                  <p className="text-gray-600">
                    {addr.governorate}، {addr.city} {addr.area ? `(${addr.area})` : ''} - {addr.address}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Profile Edit */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-200/90 shadow-sm space-y-6">
        <div className="flex items-center justify-between border-b border-gray-100 pb-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-800 flex items-center justify-center font-bold">
              <User className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-black text-gray-900 text-sm sm:text-base">
                البيانات الشخصية وعنوان التوصيل الأساسي
              </h3>
              <p className="text-xs text-gray-500">تستخدم هذه البيانات لتسريع عمليات الشراء اللاحقة</p>
            </div>
          </div>
        </div>

        {!currentUser.isAnonymous && (
          <ImageUploader
            mode="single"
            compact
            folder="avatars"
            label="الصورة الشخصية للحساب"
            value={photoURL}
            onChange={handleUpdateAvatar}
          />
        )}

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">الاسم الكريم</label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-xl focus:ring-2 focus:ring-rose-800 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">رقم الهاتف</label>
              <input
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="770 000 000"
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-xl focus:ring-2 focus:ring-rose-800 focus:outline-hidden text-left dir-ltr"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">المحافظة</label>
              <select
                value={governorate}
                onChange={(e) => setGovernorate(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-xl focus:ring-2 focus:ring-rose-800 focus:outline-hidden font-bold"
              >
                <option value="صنعاء">صنعاء</option>
                <option value="عدن">عدن</option>
                <option value="تعز">تعز</option>
                <option value="الحديدة">الحديدة</option>
                <option value="إب">إب</option>
                <option value="حضرموت">حضرموت</option>
                <option value="ذمار">ذمار</option>
                <option value="مأرب">مأرب</option>
                <option value="لحج">لحج</option>
                <option value="عمران">عمران</option>
                <option value="محافظة أخرى">محافظة أخرى</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">المدينة أو المديرية</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="المدينة"
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-xl focus:ring-2 focus:ring-rose-800 focus:outline-hidden"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1.5">
              العنوان التفصيلي وأقرب معلم
            </label>
            <textarea
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="الشارع، المبنى، معلم مميز..."
              className="w-full px-3 py-2 text-xs border border-gray-300 rounded-xl focus:ring-2 focus:ring-rose-800 focus:outline-hidden"
            />
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="py-2.5 px-6 bg-rose-800 hover:bg-rose-900 text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'جارٍ الحفظ...' : 'حفظ التعديلات'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Secure Account Deletion Section */}
      {!currentUser.isAnonymous && !isSuperAdmin && (
        <div className="bg-rose-50/70 rounded-3xl p-6 border border-rose-200 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
              <div>
                <h4 className="font-black text-rose-950">حذف الحساب نهائياً</h4>
                <p className="text-rose-800">
                  يؤدي حذف الحساب إلى إزالة بياناتك الشخصية المسجلة ولا يمكن التراجع عنه.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowDeleteAccount(!showDeleteAccount)}
              className="px-4 py-2 bg-white border border-rose-300 text-rose-800 font-bold rounded-xl cursor-pointer hover:bg-rose-100"
            >
              حذف الحساب
            </button>
          </div>

          {showDeleteAccount && (
            <form onSubmit={handleConfirmDeleteAccount} className="pt-3 border-t border-rose-200 flex flex-col sm:flex-row gap-2">
              <input
                type="password"
                value={deletePass}
                onChange={(e) => setDeletePass(e.target.value)}
                placeholder="أدخل كلمة المرور لتأكيد الحذف (لحسابات البريد)"
                className="flex-1 px-3 py-2 bg-white border border-rose-300 rounded-xl"
              />
              <button
                type="submit"
                disabled={deletingAccount}
                className="px-5 py-2 bg-rose-700 hover:bg-rose-800 text-white font-bold rounded-xl cursor-pointer disabled:opacity-50"
              >
                {deletingAccount ? 'جارٍ الحذف...' : 'تأكيد حذف حسابي'}
              </button>
            </form>
          )}
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(deleteAddrId)}
        title="حذف العنوان"
        message="هل أنت متأكد من حذف هذا العنوان المحفوظ؟"
        confirmLabel="حذف"
        onConfirm={confirmDeleteAddress}
        onCancel={() => setDeleteAddrId(null)}
      />
    </div>
  );
};
