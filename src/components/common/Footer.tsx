import React from 'react';
import { Phone, MessageCircle, Mail, MapPin, ShieldCheck, Truck, Headphones, ExternalLink } from 'lucide-react';
import { StoreSettings } from '../../types';
import { useAuth } from '../../context/AuthContext';

interface FooterProps {
  setCurrentTab: (tab: string) => void;
  storeSettings?: StoreSettings;
  onSecretPortalTrigger?: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  setCurrentTab,
  storeSettings,
  onSecretPortalTrigger,
}) => {
  const { isAdmin } = useAuth();
  const tapCountRef = React.useRef(0);
  const lastTapRef = React.useRef(0);

  const handleCopyrightTap = () => {
    if (!onSecretPortalTrigger) return;
    const now = Date.now();
    if (now - lastTapRef.current > 2000) {
      tapCountRef.current = 0;
    }
    lastTapRef.current = now;
    tapCountRef.current += 1;
    if (tapCountRef.current >= 7) {
      tapCountRef.current = 0;
      onSecretPortalTrigger();
    }
  };
  const phone = storeSettings?.phone || '+967 775 881 280';
  const whatsappRaw = (storeSettings?.whatsapp || '+967775881280').replace(/[^0-9]/g, '');
  const email = storeSettings?.email || 'alwqza.store@gmail.com';
  const slogan = storeSettings?.storeSlogan || 'اخترها… ونحن نوصلها!';

  return (
    <footer className="bg-gray-900 text-gray-300 pt-12 pb-24 md:pb-12 border-t border-gray-800 text-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        {/* Core Value Pillars */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 pb-10 border-b border-gray-800">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-rose-950/80 text-rose-400 flex items-center justify-center shrink-0 border border-rose-800/40">
              <Truck className="w-6 h-6" />
            </div>
            <div>
              <h4 className="font-bold text-white text-sm">توصيل سريع وموثوق</h4>
              <p className="text-xs text-gray-400">تغطية لكافة المناطق والمدن</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-950/80 text-amber-400 flex items-center justify-center shrink-0 border border-amber-800/40">
              <ExternalLink className="w-6 h-6" />
            </div>
            <div>
              <h4 className="font-bold text-white text-sm">أرسل رابطك ونحن نوفره</h4>
              <p className="text-xs text-gray-400">نوفر لك أي منتج من المواقع العالمية</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-rose-950/80 text-rose-400 flex items-center justify-center shrink-0 border border-rose-800/40">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h4 className="font-bold text-white text-sm">الدفع عند الاستلام</h4>
              <p className="text-xs text-gray-400">عاين طلبيتك وادفع بأمان</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-950/80 text-amber-400 flex items-center justify-center shrink-0 border border-amber-800/40">
              <Headphones className="w-6 h-6" />
            </div>
            <div>
              <h4 className="font-bold text-white text-sm">خدمة عملاء مباشرة</h4>
              <p className="text-xs text-gray-400">دعم متواصل عبر واتساب وهاتف</p>
            </div>
          </div>
        </div>

        {/* Links Grid */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 py-10">
          {/* Brand & Slogan */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-white p-1 border border-gray-700 flex items-center justify-center">
                <img
                  src="/assets/aistudio/SAVE_________________1199c6ee.jpg"
                  alt="شعار متجر الوقزة"
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <h3 className="font-black text-white text-lg tracking-tight">متجر الوقزة</h3>
                <p className="text-xs text-amber-400 font-bold">AL-WAQZA STORE</p>
              </div>
            </div>

            <p className="text-xs text-gray-400 leading-relaxed">
              «{slogan}» — متجر إلكتروني متعدد المنتجات، رائد في تقديم حلول التسوق المباشر وتوفير المنتجات من كبرى المتاجر العالمية بأسعار منافسة وبأعلى معايير المصداقية.
            </p>

            <div className="p-3 bg-gray-800/60 rounded-xl border border-gray-700/60 text-xs">
              <span className="text-amber-400 font-bold block mb-1">العبارة التسويقية:</span>
              <p className="text-gray-300 font-medium">«اختيارك أسهل… ووصولك أسرع»</p>
            </div>
          </div>

          {/* Quick Navigation */}
          <div>
            <h4 className="text-white font-bold mb-4 text-sm border-r-2 border-rose-600 pr-2">
              روابط سريعة
            </h4>
            <ul className="space-y-2.5 text-xs">
              <li>
                <button
                  type="button"
                  onClick={() => setCurrentTab('home')}
                  className="hover:text-rose-400 transition-colors text-right cursor-pointer"
                >
                  الصفحة الرئيسية
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setCurrentTab('categories')}
                  className="hover:text-rose-400 transition-colors text-right cursor-pointer"
                >
                  جميع الأقسام والتصنيفات
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setCurrentTab('request_link')}
                  className="text-amber-400 font-bold hover:text-amber-300 transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <span>أرسل رابط المنتج (خدمة حصرية)</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setCurrentTab('my_orders')}
                  className="hover:text-rose-400 transition-colors text-right cursor-pointer"
                >
                  تتبع طلبياتي
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setCurrentTab('my_requests')}
                  className="hover:text-rose-400 transition-colors text-right cursor-pointer"
                >
                  متابعة طلبات توفير المنتجات
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setCurrentTab('about')}
                  className="hover:text-rose-400 transition-colors text-right cursor-pointer"
                >
                  من نحن - عن متجر الوقزة
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setCurrentTab('faq')}
                  className="hover:text-rose-400 transition-colors text-right cursor-pointer"
                >
                  الأسئلة الشائعة
                </button>
              </li>
            </ul>
          </div>

          {/* Customer Policies */}
          <div>
            <h4 className="text-white font-bold mb-4 text-sm border-r-2 border-rose-600 pr-2">
              السياسات والشروط
            </h4>
            <ul className="space-y-2.5 text-xs">
              <li>
                <button
                  type="button"
                  onClick={() => setCurrentTab('exchange_policy')}
                  className="hover:text-rose-400 transition-colors text-right cursor-pointer"
                >
                  سياسة الاستبدال والاسترجاع
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setCurrentTab('privacy_policy')}
                  className="hover:text-rose-400 transition-colors text-right cursor-pointer"
                >
                  سياسة الخصوصية وأمان البيانات
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setCurrentTab('terms')}
                  className="hover:text-rose-400 transition-colors text-right cursor-pointer"
                >
                  الشروط والأحكام العامة
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setCurrentTab('contact')}
                  className="hover:text-rose-400 transition-colors text-right cursor-pointer"
                >
                  مركز المساعدة وتواصل معنا
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setCurrentTab('settings')}
                  className="hover:text-rose-400 transition-colors text-right cursor-pointer"
                >
                  إعدادات المظهر والتنبيهات
                </button>
              </li>
              {isAdmin && (
                <li>
                  <button
                    type="button"
                    onClick={() => setCurrentTab('admin')}
                    className="text-amber-400 hover:text-amber-300 transition-colors text-right font-bold cursor-pointer"
                  >
                    دخول لوحة تحكم الإدارة
                  </button>
                </li>
              )}
            </ul>
          </div>

          {/* Contact Details */}
          <div>
            <h4 className="text-white font-bold mb-4 text-sm border-r-2 border-rose-600 pr-2">
              تواصل مع متجر الوقزة
            </h4>
            <div className="space-y-3 text-xs">
              <a
                href={`https://wa.me/${whatsappRaw}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2.5 text-emerald-400 hover:text-emerald-300 transition-colors bg-gray-800/80 p-2.5 rounded-xl border border-gray-700"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span className="font-bold dir-ltr">{storeSettings?.whatsapp || phone}</span>
              </a>

              <a
                href={`tel:${phone.replace(/\s+/g, '')}`}
                className="flex items-center gap-2 text-gray-300 hover:text-white transition-colors"
              >
                <Phone className="w-4 h-4 text-rose-400 shrink-0" />
                <span className="dir-ltr">{phone}</span>
              </a>

              <a
                href={`mailto:${email}`}
                className="flex items-center gap-2 text-gray-300 hover:text-white transition-colors"
              >
                <Mail className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{email}</span>
              </a>

              <div className="flex items-center gap-2 text-gray-400">
                <MapPin className="w-4 h-4 text-rose-400 shrink-0" />
                <span>خدمة الشحن لكافة المحافظات والمدن</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-6 border-t border-gray-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-gray-500">
          <p onClick={handleCopyrightTap}>
            © {new Date().getFullYear()} متجر الوقزة | AL-WAQZA STORE. جميع الحقوق محفوظة.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {storeSettings?.enableCod !== false && (
              <span className="bg-gray-800 text-gray-400 px-2.5 py-1 rounded text-[11px]">
                الدفع عند الاستلام
              </span>
            )}
            {storeSettings?.enableBankTransfer !== false && (
              <span className="bg-gray-800 text-gray-400 px-2.5 py-1 rounded text-[11px]">
                التحويل البنكي والمحافظ
              </span>
            )}
            {storeSettings?.enableOnlinePayment && (
              <span className="bg-gray-800 text-gray-400 px-2.5 py-1 rounded text-[11px]">
                الدفع الإلكتروني
              </span>
            )}
            <span className="bg-rose-950 text-rose-300 border border-rose-800 px-2.5 py-1 rounded text-[11px] font-bold">
              ضمان الجودة
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
};
