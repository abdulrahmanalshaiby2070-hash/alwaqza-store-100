import React, { useState, useEffect } from 'react';
import { ShieldCheck, Lock, Eye, EyeOff, AlertTriangle, Clock, ArrowRight, Chrome } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PRIMARY_SUPER_ADMIN_EMAIL, isPrimarySuperAdminEmail } from '../lib/firebase';

interface SuperAdminGatePageProps {
  onSuccess: () => void;
  onCancel: () => void;
}

export const SuperAdminGatePage: React.FC<SuperAdminGatePageProps> = ({
  onSuccess,
  onCancel,
}) => {
  const {
    currentUser,
    isSuperAdmin,
    loginSuperAdminWithPasscode,
    loginWithGoogle,
    loginSuperAdminWithFirebaseToken,
  } = useAuth();
  const [passcode, setPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remainingAttempts, setRemainingAttempts] = useState<number | null>(null);
  const [lockSeconds, setLockSeconds] = useState<number>(0);

  useEffect(() => {
    if (isSuperAdmin) {
      onSuccess();
    }
  }, [isSuperAdmin, onSuccess]);

  useEffect(() => {
    if (lockSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setLockSeconds((prev) => {
        if (prev <= 1) {
          setError(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockSeconds]);

  const formatCountdown = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const handleGoogleSuperAdminLogin = async () => {
    if (googleSubmitting || submitting) return;
    setGoogleSubmitting(true);
    setError(null);
    try {
      if (currentUser && isPrimarySuperAdminEmail(currentUser.email)) {
        const res = await loginSuperAdminWithFirebaseToken();
        if (res.ok && res.authenticated) {
          onSuccess();
          return;
        }
        setError(res.error || 'تعذر التحقق من جلسة المسؤول الرئيسي.');
        return;
      }

      await loginWithGoogle();
      const res = await loginSuperAdminWithFirebaseToken();
      if (res.ok && res.authenticated) {
        onSuccess();
        return;
      }
      setError(
        res.error ||
          `يتطلب الدخول المباشر حساب المسؤول الرئيسي المعتمد (${PRIMARY_SUPER_ADMIN_EMAIL}).`
      );
    } catch (err: any) {
      if (!err?.isCancelled) {
        setError(err?.message || 'تعذر إتمام تسجيل الدخول بحساب Google.');
      }
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockSeconds > 0 || submitting) return;
    if (!passcode.trim()) {
      setError('يرجى إدخال رمز الدخول السري.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const result = await loginSuperAdminWithPasscode(passcode);
      if (result.ok && result.authenticated) {
        setPasscode('');
        setRemainingAttempts(null);
        setLockSeconds(0);
        onSuccess();
        return;
      }

      if (result.locked) {
        setLockSeconds(result.retryAfterSeconds || 900);
        setRemainingAttempts(0);
      } else if (typeof result.remainingAttempts === 'number') {
        setRemainingAttempts(result.remainingAttempts);
      }
      setError(result.error || 'تعذر التحقق من الرمز السري.');
      setPasscode('');
    } catch {
      setError('تعذر الاتصال بالخادم للتحقق من الصلاحية.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[75vh] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-white rounded-3xl border border-gray-200/90 shadow-xl overflow-hidden">
        <div className="bg-gradient-to-l from-gray-950 via-rose-950 to-gray-900 p-6 text-white text-center space-y-2 border-b border-amber-400/30">
          <div className="w-14 h-14 rounded-2xl bg-amber-400 text-rose-950 flex items-center justify-center mx-auto shadow-md">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <h1 className="text-lg sm:text-xl font-black tracking-tight">
            بوابة المسؤول الرئيسي
          </h1>
          <p className="text-[11px] text-rose-200">
            متجر الوقزة — التحقق الأمني المشدد عبر الخادم و Firebase
          </p>
        </div>

        <div className="p-6 space-y-4 text-xs">
          {/* Direct Firebase Google Login for Primary Super Admin */}
          <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 space-y-2.5">
            <div className="text-[11px] font-bold text-amber-950 leading-relaxed">
              دخول المسؤول الرئيسي والأساسي عبر Firebase:
              <span className="block font-mono text-rose-900 dir-ltr text-left mt-0.5">
                {PRIMARY_SUPER_ADMIN_EMAIL}
              </span>
            </div>
            <button
              type="button"
              onClick={handleGoogleSuperAdminLogin}
              disabled={googleSubmitting || submitting}
              className="w-full py-2.5 px-4 bg-white hover:bg-amber-100/60 text-gray-900 font-black rounded-xl border border-amber-300 shadow-xs transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <Chrome className="w-4 h-4 text-rose-800" />
              <span>
                {googleSubmitting
                  ? 'جارٍ التحقق عبر Firebase...'
                  : 'تسجيل الدخول المباشر بحساب المسؤول الرئيسي'}
              </span>
            </button>
          </div>

          <div className="relative flex items-center justify-center">
            <div className="border-t border-gray-200 w-full" />
            <span className="bg-white px-3 text-[11px] text-gray-400 font-bold shrink-0">
              أو عبر الرمز السري
            </span>
            <div className="border-t border-gray-200 w-full" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {lockSeconds > 0 ? (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 space-y-2">
                <div className="flex items-center gap-2 font-black">
                  <Clock className="w-4 h-4 text-rose-700 shrink-0" />
                  <span>تم إيقاف محاولات الدخول مؤقتاً</span>
                </div>
                <p className="text-[11px] leading-relaxed">
                  تم تجاوز الحد الأقصى للمحاولات الخاطئة. يرجى الانتظار قبل إعادة المحاولة.
                </p>
                <div className="font-mono font-black text-base text-rose-800 bg-white border border-rose-200 rounded-xl py-2 text-center">
                  {formatCountdown(lockSeconds)}
                </div>
              </div>
            ) : (
              error && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <span className="font-bold block">{error}</span>
                    {remainingAttempts !== null && remainingAttempts > 0 && (
                      <span className="text-[11px] text-rose-700 block">
                        المحاولات المتبقية قبل الحظر المؤقت: {remainingAttempts}
                      </span>
                    )}
                  </div>
                </div>
              )
            )}

            <div className="space-y-1.5">
              <label className="block font-bold text-gray-800">
                الرمز السري للمسؤول الرئيسي
              </label>
              <div className="relative">
                <input
                  type={showPasscode ? 'text' : 'password'}
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  disabled={lockSeconds > 0 || submitting}
                  autoComplete="current-password"
                  placeholder="أدخل الرمز السري للتحقق"
                  className="w-full pr-10 pl-10 py-3 border border-gray-300 rounded-xl text-sm font-mono dir-ltr text-left focus:ring-2 focus:ring-rose-800 focus:border-rose-800 focus:outline-hidden disabled:bg-gray-100"
                />
                <Lock className="w-4 h-4 text-gray-400 absolute right-3.5 top-3.5 pointer-events-none" />
                <button
                  type="button"
                  onClick={() => setShowPasscode((s) => !s)}
                  className="absolute left-3 top-3 text-gray-400 hover:text-gray-700 p-0.5 cursor-pointer"
                  aria-label={showPasscode ? 'إخفاء الرمز' : 'إظهار الرمز'}
                >
                  {showPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={lockSeconds > 0 || submitting}
              className="w-full py-3 px-4 bg-gradient-to-r from-rose-800 to-rose-950 hover:from-rose-900 hover:to-black text-white font-black rounded-xl shadow-md transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <ShieldCheck className="w-4 h-4 text-amber-400" />
              <span>{submitting ? 'جارٍ التحقق عبر الخادم...' : 'تحقق ودخول لوحة المسؤول'}</span>
            </button>

            <div className="pt-2 border-t border-gray-100 text-center">
              <button
                type="button"
                onClick={onCancel}
                className="inline-flex items-center gap-1 text-gray-500 hover:text-gray-900 font-bold cursor-pointer"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>العودة إلى المتجر</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
