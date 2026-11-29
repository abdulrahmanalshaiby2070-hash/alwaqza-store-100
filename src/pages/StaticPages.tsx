import React, { useState } from 'react';
import {
  ShieldCheck,
  RefreshCw,
  FileText,
  Phone,
  MessageCircle,
  Mail,
  Send,
  CheckCircle2,
  Store,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  Sun,
  Moon,
  Bell,
  Trash2,
  CheckCheck,
  Sparkles,
  Link2,
} from 'lucide-react';
import { collection, addDoc } from 'firebase/firestore';
import {
  db,
  logFirestoreError,
  getFriendlyFirestoreErrorMessage,
  OperationType,
} from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useTheme } from '../context/ThemeContext';
import { NotificationItem, StoreSettings } from '../types';

interface StaticPageProps {
  setCurrentTab: (tab: string) => void;
  storeSettings: StoreSettings;
}

export const ExchangePolicyPage: React.FC<StaticPageProps> = ({ storeSettings }) => (
  <div className="max-w-4xl mx-auto bg-white rounded-3xl p-6 sm:p-10 border border-gray-200/90 shadow-sm space-y-6 pb-12">
    <div className="flex items-center gap-3 border-b border-gray-100 pb-4">
      <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-800 flex items-center justify-center font-bold">
        <RefreshCw className="w-5 h-5" />
      </div>
      <div>
        <h1 className="text-xl sm:text-2xl font-black text-gray-900">
          سياسة الاستبدال والاسترجاع
        </h1>
        <p className="text-xs text-gray-500">{storeSettings.storeName}</p>
      </div>
    </div>

    <div className="space-y-4 text-xs sm:text-sm text-gray-700 leading-relaxed">
      <div className="p-4 bg-rose-50 rounded-2xl border border-rose-200 text-rose-900 font-bold whitespace-pre-line">
        {storeSettings.exchangePolicy}
      </div>

      <h3 className="font-bold text-gray-900 text-base">1. شروط الاستبدال والاسترجاع</h3>
      <p>
        يحق للعميل طلب استبدال أو إرجاع المنتج خلال <strong>3 أيام</strong> من تاريخ استلام الشحنة، شريطة أن يكون المنتج بحالته الأصلية غير مستخدم ومغلفاً في عبوته وتغليفه الأصلي.
      </p>

      <h3 className="font-bold text-gray-900 text-base">2. الحالات التي يحق فيها الإرجاع المجاني</h3>
      <ul className="list-disc list-inside space-y-1.5 pr-2">
        <li>وجود عيب مصنعي أو تلف ناتج عن عملية الشحن والتوصيل.</li>
        <li>استلام منتج أو مقاس أو لون مختلف عما تم تأكيده في الطلب.</li>
        <li>عدم مطابقة مواصفات المنتج الأساسية للمعلومات المعتمدة.</li>
      </ul>

      <h3 className="font-bold text-gray-900 text-base">3. خدمة توفير المنتجات بالروابط الخارجية</h3>
      <p>
        المنتجات التي يتم توفيرها خصيصاً بناءً على طلب العميل برابط خارجي تخضع لشروط المتجر المصدر، ويتم فحصها والتأكد من مطابقتها لطلب العميل قبل تسليمها له لضمان حقه.
      </p>

      <h3 className="font-bold text-gray-900 text-base">4. طريقة تقديم الطلب</h3>
      <p>
        يمكنك تقديم طلب إرجاع مباشرة من صفحة «طلباتي» على الطلبات المستلمة، أو التواصل مع فريق الدعم الفني عبر واتساب{' '}
        <strong className="dir-ltr inline-block">{storeSettings.whatsapp || storeSettings.phone}</strong>{' '}
        مع تزويدنا برقم الطلب.
      </p>
    </div>
  </div>
);

export const PrivacyPolicyPage: React.FC<StaticPageProps> = ({ storeSettings }) => (
  <div className="max-w-4xl mx-auto bg-white rounded-3xl p-6 sm:p-10 border border-gray-200/90 shadow-sm space-y-6 pb-12">
    <div className="flex items-center gap-3 border-b border-gray-100 pb-4">
      <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold">
        <ShieldCheck className="w-5 h-5" />
      </div>
      <div>
        <h1 className="text-xl sm:text-2xl font-black text-gray-900">
          سياسة الخصوصية وأمان البيانات
        </h1>
        <p className="text-xs text-gray-500">حماية خصوصية عملائنا الكرام أولوية قصوى</p>
      </div>
    </div>

    <div className="space-y-4 text-xs sm:text-sm text-gray-700 leading-relaxed">
      <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 text-emerald-950 font-medium whitespace-pre-line">
        {storeSettings.privacyPolicy}
      </div>

      <h3 className="font-bold text-gray-900 text-base">1. البيانات التي نجمعها</h3>
      <ul className="list-disc list-inside space-y-1.5 pr-2">
        <li>معلومات التواصل (الاسم، رقم الهاتف، البريد الإلكتروني).</li>
        <li>عناوين الشحن والتوصيل والمدينة والمنطقة.</li>
        <li>سجل الطلبات وروابط توفير المنتجات المطلوبة.</li>
      </ul>

      <h3 className="font-bold text-gray-900 text-base">2. كيف نستخدم معلوماتك؟</h3>
      <p>
        تُستخدم المعلومات فقط لمعالجة الطلبات، التنسيق مع مندوبي الشحن والتوصيل، والتواصل معك لتأكيد عروض الأسعار وحالة الطلبية، دون مشاركتها إطلاقاً مع أي أطراف إعلانية غير مصرح بها.
      </p>

      <h3 className="font-bold text-gray-900 text-base">3. أمان الحسابات</h3>
      <p>
        نطبق معايير أمان وتشفير متقدمة عبر بنية Firebase التحتية وقواعد بيانات سحابية محصنة لمنع أي وصول غير مصرح به.
      </p>
    </div>
  </div>
);

export const TermsPage: React.FC<StaticPageProps> = ({ storeSettings }) => (
  <div className="max-w-4xl mx-auto bg-white rounded-3xl p-6 sm:p-10 border border-gray-200/90 shadow-sm space-y-6 pb-12">
    <div className="flex items-center gap-3 border-b border-gray-100 pb-4">
      <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center font-bold">
        <FileText className="w-5 h-5" />
      </div>
      <div>
        <h1 className="text-xl sm:text-2xl font-black text-gray-900">الشروط والأحكام العامة</h1>
        <p className="text-xs text-gray-500">اتفاقية استخدام {storeSettings.storeName}</p>
      </div>
    </div>

    <div className="space-y-4 text-xs sm:text-sm text-gray-700 leading-relaxed">
      <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200 text-amber-950 font-medium whitespace-pre-line">
        {storeSettings.terms}
      </div>

      <h3 className="font-bold text-gray-900 text-base">1. الحسابات والطلبات</h3>
      <p>
        يلتزم العميل بتقديم بيانات دقيقة وصحيحة (الاسم، الهاتف، العنوان) لضمان دقة وسرعة التوصيل.
      </p>

      <h3 className="font-bold text-gray-900 text-base">2. الأسعار والدفع</h3>
      <p>
        الأسعار المعروضة هي الأسعار المعتمدة بالمتجر، ويتم احتساب رسوم التوصيل وفقاً للمنطقة المحددة عند إتمام الشراء.
      </p>

      <h3 className="font-bold text-gray-900 text-base">3. خدمة توفير المنتجات بالروابط</h3>
      <p>
        طلب التوفير برابط خارجي لا يعتبر عملية شراء نهائية حتى يتلقى العميل عرض السعر الشامل للمنتج والتوصيل ويضغط زر «أوافق على العرض وتأكيد الطلب».
      </p>
    </div>
  </div>
);

export const AboutPage: React.FC<StaticPageProps> = ({ setCurrentTab, storeSettings }) => (
  <div className="max-w-4xl mx-auto space-y-6 pb-12">
    <div className="bg-gradient-to-br from-rose-950 via-rose-900 to-gray-950 text-white rounded-3xl p-6 sm:p-10 shadow-xl border border-amber-400/30 space-y-4">
      <div className="flex items-center gap-4">
        <img
          src="/assets/aistudio/SAVE_________________1199c6ee.jpg"
          alt="شعار متجر الوقزة"
          className="w-16 h-16 rounded-2xl object-cover border-2 border-amber-400 shadow-lg"
        />
        <div>
          <span className="inline-flex items-center gap-1 text-[11px] bg-amber-400 text-rose-950 font-black px-2.5 py-0.5 rounded-full">
            <Sparkles className="w-3 h-3" /> من نحن
          </span>
          <h1 className="text-2xl sm:text-3xl font-black mt-1">{storeSettings.storeName}</h1>
          <p className="text-xs sm:text-sm text-amber-300 font-bold">{storeSettings.storeSlogan}</p>
        </div>
      </div>
      <p className="text-xs sm:text-sm text-rose-100 leading-relaxed whitespace-pre-line">
        {storeSettings.aboutUs ||
          'متجر الوقزة الإلكتروني وجهتك الموثوقة للتسوق العصري في اليمن، حيث نجمع لك أرقى المنتجات الجاهزة للتوصيل السريع، إلى جانب خدمة «اخترها… ونحن نوصلها!» لتوفير أي منتج من المتاجر العالمية بضمان كامل وشفافية تامة في الأسعار.'}
      </p>
      <div className="flex flex-wrap gap-3 pt-2">
        <button
          type="button"
          onClick={() => setCurrentTab('products')}
          className="bg-amber-400 hover:bg-amber-300 text-rose-950 font-black text-xs px-5 py-2.5 rounded-xl cursor-pointer"
        >
          تصفح المنتجات
        </button>
        <button
          type="button"
          onClick={() => setCurrentTab('request_link')}
          className="bg-white/10 hover:bg-white/20 text-white font-bold text-xs px-5 py-2.5 rounded-xl flex items-center gap-1.5 cursor-pointer"
        >
          <Link2 className="w-4 h-4" />
          <span>اطلب بالرابط</span>
        </button>
      </div>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
      <div className="bg-white p-5 rounded-2xl border border-gray-200 space-y-2">
        <Store className="w-6 h-6 text-rose-800" />
        <h3 className="font-black text-gray-900 text-sm">جودة ومنشأ موثوق</h3>
        <p className="text-gray-600 leading-relaxed">
          نتأكد من فحص كل منتج ومطابقته للمواصفات قبل الشحن لضمان رضا العميل التام.
        </p>
      </div>
      <div className="bg-white p-5 rounded-2xl border border-gray-200 space-y-2">
        <ShieldCheck className="w-6 h-6 text-emerald-700" />
        <h3 className="font-black text-gray-900 text-sm">خيارات دفع مرنة</h3>
        <p className="text-gray-600 leading-relaxed">
          ندعم الدفع عند الاستلام والتحويل المصرفي والمحافظ الإلكترونية المعتمدة محلياً.
        </p>
      </div>
      <div className="bg-white p-5 rounded-2xl border border-gray-200 space-y-2">
        <RefreshCw className="w-6 h-6 text-amber-600" />
        <h3 className="font-black text-gray-900 text-sm">استبدال وإرجاع واضح</h3>
        <p className="text-gray-600 leading-relaxed">
          نظام متكامل لمتابعة الطلبات وطلب الإرجاع مباشرة من حسابك خلال المهلة المحددة.
        </p>
      </div>
    </div>
  </div>
);

const FAQ_ITEMS = [
  {
    q: 'كيف أطلب منتجاً عبر خدمة الروابط الخارجية؟',
    a: 'افتح صفحة «أرسل رابطك» من القائمة، ألصق رابط المنتج من أي متجر عالمي مع الكمية والمقاس أو اللون، وسيقوم فريقنا بمراجعة السعر والشحن وإرسال عرض سعر رسمي لك للموافقة.',
  },
  {
    q: 'ما هي وسائل الدفع المتاحة في متجر الوقزة؟',
    a: 'يتوفر الدفع عند الاستلام للمحافظات المشمولة، والتحويل البنكي والمحافظ الإلكترونية اليمنية عبر إدخال رقم المرجع أو الحوالة ومراجعته من فريق المحاسبة.',
  },
  {
    q: 'كم تستغرق مدة التوصيل؟',
    a: 'للمنتجات المتوفرة محلياً يتم التوصيل خلال 24 إلى 72 ساعة حسب المحافظة ومنطقة التوصيل، أما طلبات الروابط الدولية فتستغرق عادةً المدة الموضحة في عرض السعر.',
  },
  {
    q: 'هل يمكنني تتبع طلبي أو طلب إرجاعه؟',
    a: 'نعم، يمكنك متابعة مراحل الطلب لحظة بلحظة ورقم التتبع وشركة الشحن عبر صفحة «طلباتي»، كما يمكنك تقديم طلب إرجاع بعد تسليم الطلب إذا استوفى الشروط.',
  },
];

export const FaqPage: React.FC<StaticPageProps> = ({ setCurrentTab }) => {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="max-w-4xl mx-auto bg-white rounded-3xl p-6 sm:p-10 border border-gray-200/90 shadow-sm space-y-6 pb-12">
      <div className="flex items-center gap-3 border-b border-gray-100 pb-4">
        <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-800 flex items-center justify-center font-bold">
          <HelpCircle className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-gray-900">الأسئلة الشائعة</h1>
          <p className="text-xs text-gray-500">إجابات واضحة حول الطلب، الدفع، التوصيل، والاستبدال</p>
        </div>
      </div>

      <div className="space-y-3">
        {FAQ_ITEMS.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div key={idx} className="rounded-2xl border border-gray-200 overflow-hidden bg-gray-50/50">
              <button
                type="button"
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="w-full p-4 flex items-center justify-between gap-3 text-right font-bold text-xs sm:text-sm text-gray-900 cursor-pointer"
              >
                <span>{item.q}</span>
                {isOpen ? <ChevronUp className="w-4 h-4 shrink-0" /> : <ChevronDown className="w-4 h-4 shrink-0" />}
              </button>
              {isOpen && (
                <div className="px-4 pb-4 text-xs sm:text-sm text-gray-600 leading-relaxed border-t border-gray-100 pt-3 bg-white">
                  {item.a}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="pt-2 text-center">
        <button
          type="button"
          onClick={() => setCurrentTab('contact')}
          className="bg-rose-800 hover:bg-rose-900 text-white text-xs font-bold px-6 py-2.5 rounded-xl cursor-pointer"
        >
          لم تجد إجابتك؟ تواصل معنا
        </button>
      </div>
    </div>
  );
};

export const UserSettingsPage: React.FC<StaticPageProps> = ({ setCurrentTab }) => {
  const { theme, setTheme } = useTheme();
  const { showToast } = useCart();
  const [notifPerm, setNotifPerm] = useState<string>(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );

  const handleRequestNotifPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showToast('التنبيهات المحلية غير مدعومة في هذا المتصفح.');
      return;
    }
    try {
      const res = await Notification.requestPermission();
      setNotifPerm(res);
      showToast(
        res === 'granted'
          ? 'تم تفعيل تنبيهات المتجر أثناء الاستخدام ✓'
          : 'لم يتم منح إذن الإشعارات.'
      );
    } catch {
      showToast('تعذر طلب إذن الإشعارات.');
    }
  };

  return (
    <div className="max-w-3xl mx-auto bg-white rounded-3xl p-6 sm:p-8 border border-gray-200/90 shadow-sm space-y-6 pb-12">
      <div className="border-b border-gray-100 pb-4">
        <h1 className="text-xl sm:text-2xl font-black text-gray-900">إعدادات التطبيق والمظهر</h1>
        <p className="text-xs text-gray-500">تخصيص المظهر الليلي والنهاري وتنبيهات متجر الوقزة</p>
      </div>

      <div className="space-y-4 text-xs">
        <div className="p-4 rounded-2xl border border-gray-200 bg-gray-50/70 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-black text-sm text-gray-900">مظهر التطبيق (النهاري / الليلي)</h3>
            <p className="text-gray-500">اختر الوضع المريح لعينيك في كل الأوقات</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`px-4 py-2 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer border ${
                theme === 'light'
                  ? 'bg-rose-800 text-white border-rose-800'
                  : 'bg-white text-gray-700 border-gray-300'
              }`}
            >
              <Sun className="w-4 h-4" />
              <span>نهاري</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`px-4 py-2 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer border ${
                theme === 'dark'
                  ? 'bg-rose-800 text-white border-rose-800'
                  : 'bg-white text-gray-700 border-gray-300'
              }`}
            >
              <Moon className="w-4 h-4" />
              <span>ليلي</span>
            </button>
          </div>
        </div>

        <div className="p-4 rounded-2xl border border-gray-200 bg-gray-50/70 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-black text-sm text-gray-900">تنبيهات العروض والطلبات</h3>
            <p className="text-gray-500">
              الحالة الحالية:{' '}
              {notifPerm === 'granted'
                ? 'مفعلة ✓'
                : notifPerm === 'denied'
                ? 'محظورة من إعدادات النظام'
                : 'بانتظار التفعيل'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleRequestNotifPermission}
            className="px-4 py-2 bg-rose-800 hover:bg-rose-900 text-white font-bold rounded-xl flex items-center gap-1.5 cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            <span>تفعيل التنبيهات</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => setCurrentTab('account')}
            className="p-3 rounded-xl bg-gray-50 border border-gray-200 hover:border-rose-400 font-bold text-gray-800 cursor-pointer"
          >
            البيانات والعناوين
          </button>
          <button
            type="button"
            onClick={() => setCurrentTab('about')}
            className="p-3 rounded-xl bg-gray-50 border border-gray-200 hover:border-rose-400 font-bold text-gray-800 cursor-pointer"
          >
            من نحن
          </button>
          <button
            type="button"
            onClick={() => setCurrentTab('faq')}
            className="p-3 rounded-xl bg-gray-50 border border-gray-200 hover:border-rose-400 font-bold text-gray-800 cursor-pointer"
          >
            الأسئلة الشائعة
          </button>
          <button
            type="button"
            onClick={() => setCurrentTab('privacy_policy')}
            className="p-3 rounded-xl bg-gray-50 border border-gray-200 hover:border-rose-400 font-bold text-gray-800 cursor-pointer"
          >
            الخصوصية والأمان
          </button>
        </div>
      </div>
    </div>
  );
};

interface NotificationsPageProps {
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onMarkRead: (id: string) => void;
  onDeleteNotification: (id: string) => void;
  onSelectNotification: (item: NotificationItem) => void;
}

export const NotificationsPage: React.FC<NotificationsPageProps> = ({
  notifications,
  onMarkAllRead,
  onMarkRead,
  onDeleteNotification,
  onSelectNotification,
}) => {
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const filtered = filter === 'unread' ? notifications.filter((n) => !n.read) : notifications;

  return (
    <div className="max-w-4xl mx-auto space-y-5 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-gray-900">مركز الإشعارات والتنبيهات</h1>
          <p className="text-xs text-gray-500">تحديثات الطلبات، عروض التوفير، وخصومات متجر الوقزة</p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-gray-200 text-xs font-bold">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3 py-1 rounded-lg cursor-pointer ${
                filter === 'all' ? 'bg-rose-800 text-white' : 'text-gray-600'
              }`}
            >
              الكل ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`px-3 py-1 rounded-lg cursor-pointer ${
                filter === 'unread' ? 'bg-rose-800 text-white' : 'text-gray-600'
              }`}
            >
              غير مقروء ({notifications.filter((n) => !n.read).length})
            </button>
          </div>
          {notifications.some((n) => !n.read) && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="px-3 py-2 bg-rose-50 text-rose-800 border border-rose-200 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <CheckCheck className="w-4 h-4" />
              <span>تحديد الكل كمقروء</span>
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-gray-200 space-y-2">
          <Bell className="w-10 h-10 text-gray-300 mx-auto" />
          <p className="text-sm font-bold text-gray-700">لا توجد إشعارات في هذه القائمة</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <div
              key={item.id}
              className={`p-4 rounded-2xl border flex items-start justify-between gap-3 transition-all ${
                item.read
                  ? 'bg-white border-gray-200'
                  : 'bg-rose-50/70 border-rose-200 shadow-xs'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectNotification(item)}
                className="flex-1 text-right space-y-1 cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  {!item.read && <span className="w-2 h-2 rounded-full bg-rose-700 shrink-0" />}
                  <h3 className="font-black text-xs sm:text-sm text-gray-900">{item.title}</h3>
                  <span className="text-[10px] text-gray-400">{item.date}</span>
                </div>
                <p className="text-xs text-gray-600 leading-relaxed">{item.message}</p>
              </button>

              <div className="flex items-center gap-1 shrink-0">
                {!item.read && (
                  <button
                    type="button"
                    onClick={() => onMarkRead(item.id)}
                    className="p-2 text-emerald-700 hover:bg-emerald-50 rounded-lg cursor-pointer"
                    title="تحديد كمقروء"
                  >
                    <CheckCheck className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onDeleteNotification(item.id)}
                  className="p-2 text-gray-400 hover:text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer"
                  title="حذف الإشعار"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const ContactPage: React.FC<StaticPageProps> = ({ storeSettings }) => {
  const { currentUser, userProfile } = useAuth();
  const { showToast } = useCart();
  const [name, setName] = useState(userProfile?.displayName || '');
  const [phone, setPhone] = useState(userProfile?.phoneNumber || '');
  const [msg, setMsg] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const whatsappRaw = (storeSettings.whatsapp || '+967775881280').replace(/[^0-9]/g, '');

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim() || !msg.trim() || sending) return;
    setSending(true);
    try {
      const payload: Record<string, any> = {
        name: name.trim(),
        phone: phone.trim(),
        message: msg.trim(),
        status: 'new',
        createdAt: new Date().toISOString(),
      };
      if (currentUser?.uid) {
        payload.userId = currentUser.uid;
      }
      await addDoc(collection(db, 'contact_messages'), payload);
      setSent(true);
      setMsg('');
      showToast('شكراً لتواصلك! تم حفظ رسالتك وسيرد عليك فريقنا في أقرب وقت.');
    } catch (err) {
      logFirestoreError(err, OperationType.CREATE, 'contact_messages');
      showToast(getFriendlyFirestoreErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      <div className="bg-white rounded-3xl p-6 sm:p-10 border border-gray-200/90 shadow-sm space-y-6">
        <div className="text-center max-w-xl mx-auto space-y-2">
          <span className="text-xs font-bold text-rose-800 bg-rose-50 px-3 py-1 rounded-full">
            خدمة العملاء متواجدة دائماً
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900">تواصل مع متجر الوقزة</h1>
          <p className="text-xs sm:text-sm text-gray-500">
            «{storeSettings.storeSlogan}» — يسعدنا استقبال استفساراتكم واقتراحاتكم في أي وقت
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start pt-4">
          <div className="space-y-4">
            <a
              href={`https://wa.me/${whatsappRaw}`}
              target="_blank"
              rel="noreferrer"
              className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center gap-3 text-emerald-950 hover:bg-emerald-100 transition-colors"
            >
              <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <MessageCircle className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-bold text-sm">محادثة واتساب مباشرة</h4>
                <p className="text-xs text-emerald-800 dir-ltr text-right">
                  {storeSettings.whatsapp || storeSettings.phone}
                </p>
                <span className="text-[10px] text-emerald-700 font-bold">متواجدون على مدار 24 ساعة</span>
              </div>
            </a>

            <a
              href={`tel:${storeSettings.phone.replace(/\s+/g, '')}`}
              className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-center gap-3 text-rose-950 hover:bg-rose-100 transition-colors"
            >
              <div className="w-12 h-12 rounded-xl bg-rose-800 text-white flex items-center justify-center shrink-0">
                <Phone className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-bold text-sm">الاتصال الهاتفي المباشر</h4>
                <p className="text-xs text-rose-800 dir-ltr text-right">{storeSettings.phone}</p>
                <span className="text-[10px] text-rose-700">أيام العمل: السبت - الخميس</span>
              </div>
            </a>

            <a
              href={`mailto:${storeSettings.email}`}
              className="p-4 rounded-2xl bg-gray-50 border border-gray-200 flex items-center gap-3 text-gray-800 hover:bg-gray-100 transition-colors"
            >
              <div className="w-12 h-12 rounded-xl bg-gray-800 text-white flex items-center justify-center shrink-0">
                <Mail className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-bold text-sm">البريد الإلكتروني</h4>
                <p className="text-xs text-gray-600">{storeSettings.email}</p>
              </div>
            </a>
          </div>

          <div className="bg-gray-50 rounded-2xl p-6 border border-gray-200 space-y-4">
            <h3 className="font-bold text-sm text-gray-900">أرسل لنا رسالة أو استفساراً:</h3>

            {sent ? (
              <div className="p-6 text-center space-y-2">
                <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                <h4 className="font-bold text-gray-900 text-sm">تم إرسال رسالتك بنجاح!</h4>
                <p className="text-xs text-gray-500">سيتواصل معك ممثل خدمة العملاء قريباً.</p>
                <button
                  type="button"
                  onClick={() => setSent(false)}
                  className="text-xs font-bold text-rose-800 hover:underline pt-2 cursor-pointer"
                >
                  إرسال رسالة أخرى
                </button>
              </div>
            ) : (
              <form onSubmit={handleSend} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">الاسم الكريم</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="اسمك"
                    className="w-full px-3 py-2 text-xs border border-gray-300 rounded-xl bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">رقم الهاتف أو واتساب</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="770 000 000"
                    className="w-full px-3 py-2 text-xs border border-gray-300 rounded-xl bg-white text-left dir-ltr"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">نص الرسالة</label>
                  <textarea
                    rows={3}
                    required
                    value={msg}
                    onChange={(e) => setMsg(e.target.value)}
                    placeholder="استفسارك أو ملاحظتك حول المنتجات أو خدمة التوصيل..."
                    className="w-full px-3 py-2 text-xs border border-gray-300 rounded-xl bg-white"
                  />
                </div>

                <button
                  type="submit"
                  disabled={sending}
                  className="w-full py-2.5 px-4 bg-rose-800 hover:bg-rose-900 text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  <span>{sending ? 'جارٍ الإرسال...' : 'إرسال الرسالة'}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
