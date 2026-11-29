import React, { useState, useEffect, useCallback } from 'react';
import {
  KeyRound,
  ShieldCheck,
  Clock,
  LogOut,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  Activity,
} from 'lucide-react';
import {
  changeSuperAdminPasscode,
  fetchAdminSecurityOverview,
  updateAdminSecuritySettings,
  revokeOtherAdminSessions,
  SecurityOverview,
} from '../../lib/superAdminApi';
import { useAuth } from '../../context/AuthContext';

interface AdminSecurityTabProps {
  showToast: (msg: string) => void;
  onSessionTerminated: () => void;
}

const EVENT_LABELS: Record<string, { label: string; badge: string }> = {
  LOGIN_SUCCESS: { label: 'دخول ناجح', badge: 'bg-emerald-100 text-emerald-800' },
  LOGIN_FAILED: { label: 'محاولة فاشلة', badge: 'bg-amber-100 text-amber-900' },
  LOCKOUT_TRIGGERED: { label: 'إيقاف مؤقت (تخمين)', badge: 'bg-rose-100 text-rose-900' },
  LOGOUT: { label: 'تسجيل خروج آمن', badge: 'bg-gray-100 text-gray-700' },
  SESSION_EXPIRED_IDLE: { label: 'انتهاء تلقائي (خمول)', badge: 'bg-orange-100 text-orange-900' },
  PASSCODE_CHANGED: { label: 'تغيير الرمز السري', badge: 'bg-indigo-100 text-indigo-900' },
  PASSCODE_CHANGE_FAILED: { label: 'فشل تغيير الرمز', badge: 'bg-rose-100 text-rose-800' },
  SECURITY_SETTINGS_UPDATED: { label: 'تحديث إعدادات الأمان', badge: 'bg-blue-100 text-blue-900' },
  OTHER_SESSIONS_REVOKED: { label: 'إنهاء الجلسات الأخرى', badge: 'bg-purple-100 text-purple-900' },
  UNAUTHORIZED_ACCESS_BLOCKED: { label: 'صد محاولة تجاوز', badge: 'bg-rose-200 text-rose-950' },
};

export const AdminSecurityTab: React.FC<AdminSecurityTabProps> = ({
  showToast,
  onSessionTerminated,
}) => {
  const { refreshSuperAdminSession, logoutSuperAdminSession, remainingIdleSeconds } = useAuth();

  const [overview, setOverview] = useState<SecurityOverview | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);

  // Change passcode form
  const [currentPasscode, setCurrentPasscode] = useState('');
  const [newPasscode, setNewPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [changingPasscode, setChangingPasscode] = useState(false);
  const [passcodeError, setPasscodeError] = useState<string | null>(null);
  const [passcodeSuccess, setPasscodeSuccess] = useState<string | null>(null);

  // Idle timeout setting
  const [idleMinutes, setIdleMinutes] = useState<number>(10);
  const [savingSettings, setSavingSettings] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoadingOverview(true);
    try {
      const data = await fetchAdminSecurityOverview();
      setOverview(data);
      setIdleMinutes(data.idleTimeoutMinutes);
    } catch (err: any) {
      showToast(err?.message || 'تعذر تحميل سجل الأمان.');
    } finally {
      setLoadingOverview(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleChangePasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasscodeError(null);
    setPasscodeSuccess(null);

    if (newPasscode !== confirmPasscode) {
      setPasscodeError('الرمز السري الجديد وتأكيده غير متطابقين.');
      return;
    }
    if (newPasscode.length < 10) {
      setPasscodeError('يجب أن يتكون الرمز السري الجديد من 10 أحرف على الأقل.');
      return;
    }

    setChangingPasscode(true);
    try {
      const res = await changeSuperAdminPasscode(currentPasscode, newPasscode, confirmPasscode);
      if (!res.ok) {
        setPasscodeError(res.error || 'تعذر تغيير الرمز السري.');
        return;
      }
      setCurrentPasscode('');
      setNewPasscode('');
      setConfirmPasscode('');
      setPasscodeSuccess(res.message || 'تم تغيير الرمز السري بنجاح.');
      showToast('تم تحديث الرمز السري للمسؤول الرئيسي بنجاح.');
      await refreshSuperAdminSession();
      await loadOverview();
    } catch {
      setPasscodeError('حدث خطأ أثناء الاتصال بالخادم.');
    } finally {
      setChangingPasscode(false);
    }
  };

  const handleSaveIdleTimeout = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await updateAdminSecuritySettings(idleMinutes);
      if (!res.ok) {
        showToast(res.error || 'تعذر حفظ مهلة الخروج التلقائي.');
        return;
      }
      showToast(`تم ضبط الخروج التلقائي بعد ${res.idleTimeoutMinutes} دقيقة من عدم النشاط.`);
      await refreshSuperAdminSession();
      await loadOverview();
    } finally {
      setSavingSettings(false);
    }
  };

  const handleRevokeOthers = async () => {
    const res = await revokeOtherAdminSessions();
    if (res.ok) {
      showToast(`تم إنهاء ${res.revokedCount || 0} جلسة أخرى بنجاح.`);
      loadOverview();
    } else {
      showToast(res.error || 'تعذر إنهاء الجلسات الأخرى.');
    }
  };

  const handleSecureLogout = async () => {
    await logoutSuperAdminSession();
    showToast('تم تسجيل الخروج الآمن من جلسة المسؤول الرئيسي.');
    onSessionTerminated();
  };

  const formatSecs = (sec: number | null) => {
    if (sec === null) return '--:--';
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6">
      {/* Top Security Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div className="bg-white rounded-2xl p-5 border border-gray-200/90 shadow-xs space-y-1.5">
          <div className="flex items-center justify-between text-gray-500 font-bold">
            <span>حالة التشفير والتحقق</span>
            <ShieldCheck className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="text-base font-black text-emerald-800">scrypt + HMAC-SHA256</div>
          <p className="text-[11px] text-gray-500">
            الرمز السري محفوظ بتجزئة غير قابلة للعكس على الخادم فقط.
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-gray-200/90 shadow-xs space-y-1.5">
          <div className="flex items-center justify-between text-gray-500 font-bold">
            <span>العد التنازلي للخمول</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-xl font-black text-gray-900 font-mono">
            {formatSecs(remainingIdleSeconds)}
          </div>
          <p className="text-[11px] text-gray-500">
            تُنهى الجلسة تلقائياً بعد {overview?.idleTimeoutMinutes || idleMinutes} دقائق من عدم النشاط.
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-gray-200/90 shadow-xs flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-gray-500 font-bold">
            <span>الجلسات النشطة الآن</span>
            <Activity className="w-4 h-4 text-rose-800" />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xl font-black text-gray-900 font-mono">
              {overview?.activeSessionsCount ?? 1}
            </span>
            <button
              onClick={handleSecureLogout}
              className="px-3 py-1.5 bg-rose-800 hover:bg-rose-900 text-white font-bold rounded-xl flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>تسجيل خروج آمن</span>
            </button>
          </div>
        </div>
      </div>

      {/* Change Secret Passcode + Session Timeout Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Change Passcode */}
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-200/90 shadow-sm space-y-4">
          <div className="border-b border-gray-100 pb-3">
            <h3 className="text-base font-black text-gray-900 flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-rose-800" />
              <span>تغيير رمز الدخول السري للمسؤول الرئيسي</span>
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              يتطلب التحقق من الرمز الحالي، ويُبطل تلقائياً جميع الجلسات الأخرى المفتوحة.
            </p>
          </div>

          {passcodeError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{passcodeError}</span>
            </div>
          )}

          {passcodeSuccess && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{passcodeSuccess}</span>
            </div>
          )}

          <form onSubmit={handleChangePasscode} className="space-y-3 text-xs">
            <div>
              <label className="block font-bold text-gray-700 mb-1">الرمز السري الحالي</label>
              <div className="relative">
                <input
                  type={showCurrent ? 'text' : 'password'}
                  required
                  value={currentPasscode}
                  onChange={(e) => setCurrentPasscode(e.target.value)}
                  placeholder="أدخل الرمز السري الحالي"
                  className="w-full pl-9 pr-3 py-2.5 border border-gray-300 rounded-xl dir-ltr text-left font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((v) => !v)}
                  className="absolute left-2.5 top-2.5 text-gray-400 hover:text-gray-700 cursor-pointer"
                >
                  {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block font-bold text-gray-700 mb-1">
                الرمز السري الجديد (10 أحرف على الأقل)
              </label>
              <div className="relative">
                <input
                  type={showNew ? 'text' : 'password'}
                  required
                  minLength={10}
                  value={newPasscode}
                  onChange={(e) => setNewPasscode(e.target.value)}
                  placeholder="أدخل الرمز السري الجديد القوي"
                  className="w-full pl-9 pr-3 py-2.5 border border-gray-300 rounded-xl dir-ltr text-left font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  className="absolute left-2.5 top-2.5 text-gray-400 hover:text-gray-700 cursor-pointer"
                >
                  {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block font-bold text-gray-700 mb-1">تأكيد الرمز السري الجديد</label>
              <input
                type={showNew ? 'text' : 'password'}
                required
                minLength={10}
                value={confirmPasscode}
                onChange={(e) => setConfirmPasscode(e.target.value)}
                placeholder="أعد كتابة الرمز السري الجديد"
                className="w-full px-3 py-2.5 border border-gray-300 rounded-xl dir-ltr text-left font-mono"
              />
            </div>

            <button
              type="submit"
              disabled={changingPasscode}
              className="w-full py-2.5 bg-rose-800 hover:bg-rose-900 text-white font-black rounded-xl cursor-pointer disabled:opacity-50"
            >
              {changingPasscode ? 'جارٍ التحديث والتشفير...' : 'حفظ الرمز السري الجديد'}
            </button>
          </form>
        </div>

        {/* Inactivity & Session Controls */}
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-200/90 shadow-sm space-y-5 text-xs">
          <div className="border-b border-gray-100 pb-3">
            <h3 className="text-base font-black text-gray-900 flex items-center gap-2">
              <Clock className="w-5 h-5 text-amber-600" />
              <span>إعدادات الجلسة والحماية من التخمين</span>
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              التحكم بمدة الخمول المسموحة قبل تسجيل الخروج التلقائي وإدارة الجلسات النشطة.
            </p>
          </div>

          <form onSubmit={handleSaveIdleTimeout} className="space-y-3">
            <div>
              <label className="block font-bold text-gray-700 mb-1">
                مهلة إنهاء الجلسة تلقائياً عند عدم النشاط (بالدقائق)
              </label>
              <div className="flex gap-2">
                <select
                  value={idleMinutes}
                  onChange={(e) => setIdleMinutes(Number(e.target.value))}
                  className="flex-1 px-3 py-2.5 border border-gray-300 rounded-xl bg-white font-bold"
                >
                  <option value={5}>5 دقائق</option>
                  <option value={10}>10 دقائق (موصى به)</option>
                  <option value={15}>15 دقيقة</option>
                  <option value={30}>30 دقيقة</option>
                  <option value={60}>60 دقيقة</option>
                </select>
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-4 py-2.5 bg-gray-900 hover:bg-black text-white font-bold rounded-xl cursor-pointer disabled:opacity-50"
                >
                  {savingSettings ? 'حفظ...' : 'تحديث'}
                </button>
              </div>
            </div>
          </form>

          <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-1.5">
            <div className="font-black text-amber-950">الحماية التلقائية ضد التخمين (Rate Limiting):</div>
            <p className="text-[11px] text-amber-900 leading-relaxed">
              يتم حظر محاولات الدخول مؤقتاً لمدة{' '}
              <strong>{overview?.lockoutMinutes || 15} دقيقة</strong> تلقائياً بعد{' '}
              <strong>{overview?.maxFailedAttempts || 5} محاولات فاشلة</strong> متتالية على مستوى
              الخادم.
            </p>
          </div>

          <div className="pt-2 border-t border-gray-100 flex items-center justify-between gap-2">
            <span className="text-gray-600 font-bold">
              الجلسات النشطة حالياً: {overview?.activeSessionsCount ?? 1}
            </span>
            <button
              type="button"
              onClick={handleRevokeOthers}
              className="px-3.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-900 font-bold rounded-xl cursor-pointer"
            >
              إنهاء جميع الجلسات الأخرى
            </button>
          </div>
        </div>
      </div>

      {/* Security Audit Log */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-200/90 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <div>
            <h3 className="text-base font-black text-gray-900">سجل الأحداث الأمنية (Audit Log)</h3>
            <p className="text-xs text-gray-500">
              توثيق جميع محاولات الدخول، الحظر المؤقت، تغييرات الرمز السري، وتسجيل الخروج.
            </p>
          </div>
          <button
            type="button"
            onClick={loadOverview}
            className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 cursor-pointer"
            title="تحديث السجل"
          >
            <RefreshCw className={`w-4 h-4 ${loadingOverview ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {!overview || overview.auditLogs.length === 0 ? (
          <p className="text-xs text-gray-400 text-center py-6">لا توجد أحداث مسجلة بعد.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-gray-50 text-gray-600 font-bold border-b border-gray-200">
                <tr>
                  <th className="p-3">الحدث</th>
                  <th className="p-3">التفاصيل</th>
                  <th className="p-3">المصدر</th>
                  <th className="p-3">الوقت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {overview.auditLogs.map((log) => {
                  const meta = EVENT_LABELS[log.event] || {
                    label: log.event,
                    badge: 'bg-gray-100 text-gray-700',
                  };
                  return (
                    <tr key={log.id} className="hover:bg-gray-50/70">
                      <td className="p-3 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${meta.badge}`}>
                          {meta.label}
                        </span>
                      </td>
                      <td className="p-3 text-gray-700">{log.details}</td>
                      <td className="p-3 font-mono text-gray-500 dir-ltr text-right">
                        {log.ipMasked}
                      </td>
                      <td className="p-3 text-gray-400 whitespace-nowrap font-mono text-[11px]">
                        {new Date(log.timestamp).toLocaleString('ar-EG')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
