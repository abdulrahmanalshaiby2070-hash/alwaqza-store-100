import React, { useState } from 'react';
import { X, Mail, Lock, User, Phone, CheckCircle, AlertCircle, KeyRound, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'login' | 'register';
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, initialMode = 'login' }) => {
  const { loginWithGoogle, loginWithEmail, registerWithEmail, loginAsGuest, resetPassword } = useAuth();
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleGoogleLogin = async () => {
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      await loginWithGoogle();
      onClose();
    } catch (err: any) {
      if (err?.isCancelled) {
        setError('تم إلغاء تسجيل الدخول عبر Google.');
      } else {
        console.error('[AuthModal Google Login Error]', {
          code: err?.code,
          message: err?.message,
          err,
        });
        setError(err?.message || 'تعذر تسجيل الدخول بحساب Google، يرجى المحاولة مرة أخرى.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      if (mode === 'reset') {
        if (!email.trim()) {
          throw new Error('يرجى إدخال البريد الإلكتروني لاستعادة كلمة المرور.');
        }
        await resetPassword(email);
        setSuccessMsg('تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني. يرجى مراجعة صندوق الوارد أو الرسائل غير المرغوب فيها.');
        setLoading(false);
        return;
      }

      if (mode === 'login') {
        await loginWithEmail(email, password);
        onClose();
      } else {
        if (!name.trim()) {
          throw new Error('يرجى إدخال الاسم الكريم.');
        }
        if (password.length < 6) {
          throw new Error('كلمة المرور يجب أن لا تقل عن 6 أحرف.');
        }
        await registerWithEmail(email, password, name, phone);
        onClose();
      }
    } catch (err: any) {
      const code = String(err?.code || '');
      const raw = String(err?.message || '');
      const combined = `${code} ${raw}`.toLowerCase();
      let msg = raw || 'حدث خطأ أثناء معالجة الطلب.';
      if (
        combined.includes('auth/unauthorized-domain') ||
        combined.includes('unauthorized-domain')
      ) {
        const activeHost =
          typeof window !== 'undefined' && window.location?.hostname
            ? window.location.hostname
            : 'غير معروف';
        msg = `النطاق الحالي (${activeHost}) غير مصرح به في Firebase Authentication (auth/unauthorized-domain). أضفه إلى Authorized domains في Firebase Console.`;
      } else if (
        combined.includes('auth/invalid-credential') ||
        combined.includes('wrong-password') ||
        combined.includes('user-not-found')
      ) {
        msg = `البريد الإلكتروني أو كلمة المرور غير صحيحة (${code || 'auth/invalid-credential'}).`;
      } else if (combined.includes('email-already-in-use')) {
        msg = `هذا البريد الإلكتروني مسجل مسبقاً، يرجى تسجيل الدخول (${code || 'auth/email-already-in-use'}).`;
      } else if (combined.includes('weak-password')) {
        msg = `كلمة المرور ضعيفة، يرجى إدخال 6 أحرف على الأقل (${code || 'auth/weak-password'}).`;
      } else if (combined.includes('invalid-email')) {
        msg = `صيغة البريد الإلكتروني غير صحيحة (${code || 'auth/invalid-email'}).`;
      } else if (combined.includes('too-many-requests')) {
        msg = `تم تجاوز عدد المحاولات المسموح به، يرجى الانتظار قليلاً (${code || 'auth/too-many-requests'}).`;
      } else if (combined.includes('operation-not-allowed')) {
        msg = `طريقة تسجيل الدخول هذه غير مفعّلة في Firebase Console (${code || 'auth/operation-not-allowed'}).`;
      } else if (combined.includes('admin-restricted-operation')) {
        msg = `هذه العملية مقيدة من إعدادات Firebase Console (${code || 'auth/admin-restricted-operation'}).`;
      } else if (combined.includes('invalid-api-key') || combined.includes('app-not-authorized')) {
        msg = `إعدادات Firebase (apiKey / appId) غير صالحة أو غير مصرح بها (${code || 'auth/invalid-api-key'}).`;
      } else if (combined.includes('network-request-failed')) {
        msg = `تعذر الاتصال بخوادم Firebase (${code || 'auth/network-request-failed'}). تحقق من الإنترنت.`;
      } else if (combined.includes('user-disabled')) {
        msg = 'تم تعطيل هذا الحساب من قبل الإدارة (auth/user-disabled).';
      } else if (code && !raw.includes(code)) {
        msg = `${msg} (${code})`;
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleGuest = async () => {
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      await loginAsGuest();
      onClose();
    } catch (err: any) {
      const code = String(err?.code || '');
      const raw = String(err?.message || '');
      const combined = `${code} ${raw}`.toLowerCase();
      if (combined.includes('unauthorized-domain')) {
        const activeHost =
          typeof window !== 'undefined' && window.location?.hostname
            ? window.location.hostname
            : 'غير معروف';
        setError(
          `النطاق (${activeHost}) غير مصرح به في Firebase Authentication (auth/unauthorized-domain).`
        );
      } else if (
        combined.includes('operation-not-allowed') ||
        combined.includes('admin-restricted-operation')
      ) {
        setError(
          `الدخول كزائر (Anonymous Auth) غير مفعّل في Firebase Console (${code || 'auth/admin-restricted-operation'}).`
        );
      } else {
        setError(raw ? `${raw}${code && !raw.includes(code) ? ` (${code})` : ''}` : 'تعذر المتابعة كزائر.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto safe-top safe-bottom">
      <div onClick={onClose} className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity" />

      <div className="relative bg-white w-full max-w-md max-h-modal flex flex-col rounded-3xl shadow-2xl overflow-hidden border border-gray-100 z-10 animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-rose-900 via-rose-800 to-rose-950 p-4 sm:p-6 text-white text-center relative shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-3.5 left-3.5 p-2 rounded-full hover:bg-white/20 text-white/80 hover:text-white transition-colors cursor-pointer active:scale-95"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white p-1 mx-auto mb-2 shadow-md flex items-center justify-center">
            <img
              src="/assets/aistudio/SAVE_________________1199c6ee.jpg"
              alt="متجر الوقزة"
              className="w-full h-full object-contain"
            />
          </div>

          <h3 className="text-base sm:text-lg font-black tracking-tight leading-tight">متجر الوقزة | AL-WAQZA</h3>
          <p className="text-[11px] sm:text-xs text-rose-200 mt-0.5">«اخترها… ونحن نوصلها!»</p>
        </div>

        {/* Tabs */}
        {mode !== 'reset' ? (
          <div className="flex border-b border-gray-100 text-sm font-bold bg-gray-50 shrink-0">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
                setSuccessMsg(null);
              }}
              className={`flex-1 py-3 text-center transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-rose-900 border-b-2 border-rose-800'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              تسجيل الدخول
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
                setSuccessMsg(null);
              }}
              className={`flex-1 py-3 text-center transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-white text-rose-900 border-b-2 border-rose-800'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              إنشاء حساب جديد
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 bg-gray-50 shrink-0">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
                setSuccessMsg(null);
              }}
              className="text-xs font-bold text-rose-800 hover:text-rose-950 flex items-center gap-1 cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              العودة لتسجيل الدخول
            </button>
            <span className="text-xs font-extrabold text-gray-800 flex items-center gap-1">
              <KeyRound className="w-3.5 h-3.5 text-rose-800" />
              استعادة كلمة المرور
            </span>
          </div>
        )}

        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
              <CheckCircle className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {mode !== 'reset' && (
            <>
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading}
                className="w-full flex items-center justify-center gap-3 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 font-bold py-2.5 px-4 rounded-xl text-xs shadow-xs transition-all cursor-pointer mb-4"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>متابعة باستخدام حساب Google</span>
              </button>

              <div className="relative flex py-2 items-center mb-4">
                <div className="grow border-t border-gray-200"></div>
                <span className="shrink mx-3 text-gray-400 text-[11px]">أو بالبريد الإلكتروني</span>
                <div className="grow border-t border-gray-200"></div>
              </div>
            </>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">الاسم الكامل</label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="مثال: أحمد عبد الله"
                    className="w-full pr-10 pl-3 py-2 text-xs border border-gray-300 rounded-xl focus:ring-2 focus:ring-rose-800 focus:outline-hidden"
                  />
                  <User className="w-4 h-4 text-gray-400 absolute right-3 top-2.5" />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">البريد الإلكتروني</label>
              <div className="relative">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full pr-10 pl-3 py-2 text-xs border border-gray-300 rounded-xl focus:ring-2 focus:ring-rose-800 focus:outline-hidden text-left dir-ltr"
                />
                <Mail className="w-4 h-4 text-gray-400 absolute right-3 top-2.5" />
              </div>
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  رقم الهاتف للتوصيل (اختياري)
                </label>
                <div className="relative">
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="770 000 000"
                    className="w-full pr-10 pl-3 py-2 text-xs border border-gray-300 rounded-xl focus:ring-2 focus:ring-rose-800 focus:outline-hidden text-left dir-ltr"
                  />
                  <Phone className="w-4 h-4 text-gray-400 absolute right-3 top-2.5" />
                </div>
              </div>
            )}

            {mode !== 'reset' && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-gray-700">كلمة المرور</label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('reset');
                        setError(null);
                        setSuccessMsg(null);
                      }}
                      className="text-[11px] font-bold text-rose-800 hover:underline cursor-pointer"
                    >
                      نسيت كلمة المرور؟
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pr-10 pl-3 py-2 text-xs border border-gray-300 rounded-xl focus:ring-2 focus:ring-rose-800 focus:outline-hidden text-left dir-ltr"
                  />
                  <Lock className="w-4 h-4 text-gray-400 absolute right-3 top-2.5" />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 bg-rose-800 hover:bg-rose-900 text-white font-bold py-2.5 px-4 rounded-xl text-xs transition-colors shadow-sm cursor-pointer disabled:opacity-50"
            >
              {loading
                ? 'جارٍ المعالجة...'
                : mode === 'reset'
                ? 'إرسال رابط استعادة كلمة المرور'
                : mode === 'login'
                ? 'تسجيل الدخول إلى حسابي'
                : 'إنشاء الحساب الجديد'}
            </button>
          </form>

          {mode !== 'reset' && (
            <div className="mt-4 pt-3 border-t border-gray-100 text-center">
              <button
                type="button"
                onClick={handleGuest}
                disabled={loading}
                className="text-xs text-gray-500 hover:text-gray-800 font-medium cursor-pointer"
              >
                المتابعة كزائر دون تسجيل حالياً
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
