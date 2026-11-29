import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Sparkles,
  Link2,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  Flame,
  Award,
  Clock,
  MessageCircle,
  Truck,
  ShieldCheck,
  PackageCheck,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
  Tag,
  Compass,
  Grid,
} from 'lucide-react';
import { Product, Category, Banner, StoreSettings } from '../types';
import { ProductCard } from '../components/common/ProductCard';
import { SmartImage } from '../components/common/SmartImage';

interface HomePageProps {
  products: Product[];
  categories: Category[];
  banners: Banner[];
  storeSettings?: StoreSettings;
  onSelectProduct: (product: Product) => void;
  onSelectCategory: (categoryId: string) => void;
  onSelectBrand?: (brand: string) => void;
  onRefreshData?: () => void;
  setCurrentTab: (tab: string) => void;
}

function getTimeLeftToday() {
  const now = new Date();
  const endOfDay = new Date(now);
  endOfDay.setHours(23, 59, 59, 999);
  const diffMs = Math.max(0, endOfDay.getTime() - now.getTime());
  const totalSec = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return {
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
  };
}

export const HomePage: React.FC<HomePageProps> = ({
  products,
  categories,
  banners,
  storeSettings,
  onSelectProduct,
  onSelectCategory,
  onSelectBrand,
  onRefreshData,
  setCurrentTab,
}) => {
  const [currentBannerIndex, setCurrentBannerIndex] = useState(0);
  const touchStartXRef = useRef<number | null>(null);

  // Pull-to-refresh state
  const pullStartYRef = useRef<number | null>(null);
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Daily deals countdown
  const [dealTimer, setDealTimer] = useState(getTimeLeftToday);

  // Category showcase selector & progressive load
  const [activeShowcaseCatId, setActiveShowcaseCatId] = useState<string>('all');
  const [discoverLimit, setDiscoverLimit] = useState(8);
  const loadMoreTriggerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const t = setInterval(() => {
      setDealTimer(getTimeLeftToday());
    }, 1000);
    return () => clearInterval(t);
  }, []);

  const dealsProducts = useMemo(
    () => products.filter((p) => p.discountPercentage && p.discountPercentage > 0).slice(0, 6),
    [products]
  );

  const bestSellers = useMemo(
    () =>
      [...products]
        .filter((p) => p.bestSeller || (p.salesCount || 0) > 0)
        .sort((a, b) => (b.salesCount || 0) - (a.salesCount || 0))
        .slice(0, 6),
    [products]
  );

  const trendingProducts = useMemo(
    () =>
      [...products]
        .sort(
          (a, b) =>
            (b.rating || 4.5) * 10 +
            (b.salesCount || 0) -
            ((a.rating || 4.5) * 10 + (a.salesCount || 0))
        )
        .slice(0, 6),
    [products]
  );

  const latestProducts = useMemo(
    () =>
      [...products]
        .filter((p) => p.latest !== false)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 6),
    [products]
  );

  const featuredProducts = useMemo(
    () => products.filter((p) => p.featured).slice(0, 6),
    [products]
  );

  const suggestedProducts = useMemo(() => {
    const usedIds = new Set([...dealsProducts, ...featuredProducts].map((p) => p.id));
    const fresh = products.filter((p) => !usedIds.has(p.id));
    return (fresh.length >= 4 ? fresh : products).slice(0, 6);
  }, [products, dealsProducts, featuredProducts]);

  const brands = useMemo(() => {
    const map = new Map<string, number>();
    products.forEach((p) => {
      const b = p.brand?.trim();
      if (b) {
        map.set(b, (map.get(b) || 0) + 1);
      }
    });
    return Array.from(map.entries()).map(([name, count]) => ({ name, count }));
  }, [products]);

  const activeBanners = useMemo(
    () => [...banners].filter((b) => b.active).sort((a, b) => (a.order || 0) - (b.order || 0)),
    [banners]
  );

  const activeCategories = useMemo(
    () => [...categories].filter((c) => c.active).sort((a, b) => (a.order || 0) - (b.order || 0)),
    [categories]
  );

  const showcaseProducts = useMemo(() => {
    if (activeShowcaseCatId === 'all') return products;
    return products.filter((p) => p.categoryId === activeShowcaseCatId);
  }, [products, activeShowcaseCatId]);

  const visibleShowcaseProducts = useMemo(
    () => showcaseProducts.slice(0, discoverLimit),
    [showcaseProducts, discoverLimit]
  );

  // Progressive scroll loading when user scrolls down
  useEffect(() => {
    const el = loadMoreTriggerRef.current;
    if (!el || discoverLimit >= showcaseProducts.length) return;
    if (typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setDiscoverLimit((prev) => Math.min(showcaseProducts.length, prev + 8));
        }
      },
      { rootMargin: '120px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [discoverLimit, showcaseProducts.length]);

  useEffect(() => {
    if (currentBannerIndex >= activeBanners.length && activeBanners.length > 0) {
      setCurrentBannerIndex(0);
    }
  }, [activeBanners.length, currentBannerIndex]);

  useEffect(() => {
    if (activeBanners.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentBannerIndex((prev) => (prev + 1) % activeBanners.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [activeBanners.length]);

  const triggerRefresh = () => {
    setIsRefreshing(true);
    if (onRefreshData) {
      onRefreshData();
    }
    setTimeout(() => {
      setIsRefreshing(false);
    }, 650);
  };

  const handleBannerAction = (banner: Banner) => {
    if (banner.linkType === 'request_link') {
      setCurrentTab('request_link');
      return;
    }
    if (banner.linkType === 'category') {
      if (banner.targetId) {
        onSelectCategory(banner.targetId);
      } else {
        setCurrentTab('categories');
      }
      return;
    }
    if (banner.linkType === 'product' && banner.targetId) {
      const targetProd = products.find((p) => p.id === banner.targetId);
      if (targetProd) {
        onSelectProduct(targetProd);
        return;
      }
    }
    setCurrentTab('products');
  };

  const whatsappRaw = (storeSettings?.whatsapp || '+967775881280').replace(/[^0-9]/g, '');
  const whatsappDisplay = (storeSettings?.whatsapp || '+967 775 881 280').replace('+967', '').trim();

  const showDeals = storeSettings?.showDealsSection !== false;
  const showBestSellers = storeSettings?.showBestSellersSection !== false;
  const showLatest = storeSettings?.showLatestSection !== false;
  const showFeatured = storeSettings?.showFeaturedSection !== false;
  const showSourcing = storeSettings?.showSourcingSection !== false;

  return (
    <div
      className="space-y-8 pb-12"
      onTouchStart={(e) => {
        if (window.scrollY <= 5) {
          pullStartYRef.current = e.touches[0]?.clientY ?? null;
        } else {
          pullStartYRef.current = null;
        }
      }}
      onTouchMove={(e) => {
        if (pullStartYRef.current === null || window.scrollY > 5) return;
        const dy = (e.touches[0]?.clientY ?? 0) - pullStartYRef.current;
        if (dy > 0) {
          setPullDistance(Math.min(80, dy * 0.45));
        }
      }}
      onTouchEnd={() => {
        if (pullDistance >= 55 && !isRefreshing) {
          triggerRefresh();
        }
        pullStartYRef.current = null;
        setPullDistance(0);
      }}
    >
      {/* Pull-to-refresh indicator */}
      {(pullDistance > 12 || isRefreshing) && (
        <div
          className="flex items-center justify-center gap-2 py-2 text-xs font-bold text-rose-800 dark:text-amber-300 bg-rose-50 dark:bg-slate-800 rounded-2xl border border-rose-200 dark:border-slate-700 transition-all"
          style={{ minHeight: pullDistance > 0 ? `${Math.max(36, pullDistance)}px` : '36px' }}
        >
          <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          <span>{isRefreshing ? 'جارٍ تحديث العروض والمنتجات...' : 'اسحب للأسفل لتحديث المتجر'}</span>
        </div>
      )}

      {/* 1. Marketing Banners Hero Carousel */}
      {activeBanners.length > 0 && (
        <section
          onTouchStart={(e) => {
            touchStartXRef.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartXRef.current === null || activeBanners.length <= 1) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
            const deltaX = endX - touchStartXRef.current;
            touchStartXRef.current = null;
            if (Math.abs(deltaX) > 45) {
              setCurrentBannerIndex((prev) =>
                deltaX > 0
                  ? (prev + 1) % activeBanners.length
                  : (prev - 1 + activeBanners.length) % activeBanners.length
              );
            }
          }}
          className="relative overflow-hidden rounded-3xl bg-gray-900 shadow-xl border border-gray-800"
        >
          <div
            className="flex transition-transform duration-700 ease-out"
            style={{ transform: `translateX(${currentBannerIndex * 100}%)` }}
          >
            {activeBanners.map((banner, index) => {
              const isActiveSlide = index === currentBannerIndex;
              return (
                <div
                  key={banner.id || index}
                  aria-hidden={!isActiveSlide}
                  className={`min-w-full relative min-h-[260px] sm:min-h-[380px] flex items-center ${
                    isActiveSlide ? 'pointer-events-auto' : 'pointer-events-none'
                  }`}
                >
                  <SmartImage
                    src={banner.imageUrl}
                    alt={banner.title}
                    className="absolute inset-0 w-full h-full object-cover opacity-45"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-gray-950 via-gray-950/70 to-transparent" />
                  <div className="absolute inset-0 bg-gradient-to-r from-gray-950 via-gray-950/40 to-transparent" />

                  <div className="relative z-10 max-w-2xl p-6 sm:p-12 text-white space-y-3 sm:space-y-4">
                    {banner.badge && (
                      <span className="inline-flex items-center gap-1.5 bg-gradient-to-r from-amber-500 to-amber-600 text-gray-950 text-xs font-black px-3 py-1 rounded-full shadow-md">
                        <Sparkles className="w-3.5 h-3.5" />
                        {banner.badge}
                      </span>
                    )}
                    <h2 className="text-2xl sm:text-4xl font-black leading-tight tracking-tight text-white drop-shadow-sm">
                      {banner.title}
                    </h2>
                    <p className="text-xs sm:text-base text-gray-300 leading-relaxed font-medium">
                      {banner.subtitle}
                    </p>

                    <div className="pt-2 flex flex-wrap items-center gap-3">
                      {banner.linkType === 'external' && banner.targetId ? (
                        <a
                          href={banner.targetId}
                          target="_blank"
                          rel="noopener noreferrer"
                          tabIndex={isActiveSlide ? 0 : -1}
                          className="bg-rose-800 hover:bg-rose-900 text-white font-black text-xs sm:text-sm px-5 py-2.5 rounded-xl shadow-lg border border-amber-400/50 flex items-center gap-2 transition-all cursor-pointer hover:scale-105 active:scale-95"
                        >
                          <ExternalLink className="w-4 h-4 text-amber-300" />
                          <span>فتح العرض</span>
                          <ChevronLeft className="w-4 h-4" />
                        </a>
                      ) : (
                        <button
                          type="button"
                          tabIndex={isActiveSlide ? 0 : -1}
                          onClick={() => handleBannerAction(banner)}
                          className="bg-rose-800 hover:bg-rose-900 text-white font-black text-xs sm:text-sm px-5 py-2.5 rounded-xl shadow-lg border border-amber-400/50 flex items-center gap-2 transition-all cursor-pointer hover:scale-105 active:scale-95"
                        >
                          {banner.linkType === 'request_link' ? (
                            <>
                              <Link2 className="w-4 h-4 text-amber-300" />
                              <span>أرسل رابطك الآن</span>
                            </>
                          ) : (
                            <span>تصفح العرض الآن</span>
                          )}
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        tabIndex={isActiveSlide ? 0 : -1}
                        onClick={() => setCurrentTab('categories')}
                        className="bg-white/10 hover:bg-white/20 text-white backdrop-blur-xs font-bold text-xs sm:text-sm px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
                      >
                        استكشف الأقسام
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {activeBanners.length > 1 && (
            <>
              <button
                type="button"
                onClick={() =>
                  setCurrentBannerIndex((prev) => (prev - 1 + activeBanners.length) % activeBanners.length)
                }
                aria-label="السابق"
                className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/40 hover:bg-black/70 text-white backdrop-blur-xs transition-colors z-20 cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setCurrentBannerIndex((prev) => (prev + 1) % activeBanners.length)
                }
                aria-label="التالي"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/40 hover:bg-black/70 text-white backdrop-blur-xs transition-colors z-20 cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>

              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 z-20">
                {activeBanners.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setCurrentBannerIndex(i)}
                    aria-label={`بنر ${i + 1}`}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      i === currentBannerIndex ? 'w-6 bg-rose-600' : 'w-2 bg-white/40'
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </section>
      )}

      {/* 2. Value Proposition Strip + Manual Refresh Button */}
      <section className="space-y-2">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
          <div className="bg-white p-2.5 sm:p-4 rounded-2xl border border-gray-200/80 shadow-xs flex items-center gap-2 sm:gap-3">
            <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl bg-rose-50 text-rose-800 flex items-center justify-center shrink-0">
              <Truck className="w-4 h-4 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <h4 className="text-xs sm:text-sm font-bold text-gray-900 truncate">توصيل سريع</h4>
              <p className="text-[10px] sm:text-[11px] text-gray-500 truncate">لكافة المحافظات والمدن</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setCurrentTab('request_link')}
            className="w-full text-right bg-gradient-to-l from-rose-50 to-amber-50 p-2.5 sm:p-4 rounded-2xl border border-amber-200/80 shadow-xs flex items-center gap-2 sm:gap-3 cursor-pointer hover:shadow-md transition-all group active:scale-95"
          >
            <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl bg-gradient-to-tr from-rose-800 to-rose-900 text-white flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Link2 className="w-4 h-4 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <h4 className="text-xs sm:text-sm font-bold text-rose-900 truncate">أرسل رابطك</h4>
                <span className="text-[8px] sm:text-[9px] bg-rose-800 text-white font-bold px-1 rounded shrink-0">
                  حصرية
                </span>
              </div>
              <p className="text-[10px] sm:text-[11px] text-gray-600 truncate">نوفر لك أي منتج</p>
            </div>
          </button>

          <div className="bg-white p-2.5 sm:p-4 rounded-2xl border border-gray-200/80 shadow-xs flex items-center gap-2 sm:gap-3">
            <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <h4 className="text-xs sm:text-sm font-bold text-gray-900 truncate">دفع عند الاستلام</h4>
              <p className="text-[10px] sm:text-[11px] text-gray-500 truncate">عاين طلبك قبل الدفع</p>
            </div>
          </div>

          <div className="bg-white p-2.5 sm:p-4 rounded-2xl border border-gray-200/80 shadow-xs flex items-center gap-2 sm:gap-3">
            <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <PackageCheck className="w-4 h-4 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <h4 className="text-xs sm:text-sm font-bold text-gray-900 truncate">ضمان الاستبدال</h4>
              <p className="text-[10px] sm:text-[11px] text-gray-500 truncate">حماية كاملة للمشتري</p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Categories Navigation Showcase */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-6 bg-rose-800 rounded-full" />
            <h3 className="text-lg sm:text-xl font-black text-gray-900">الأقسام الرئيسية</h3>
          </div>
          <div className="flex items-center gap-3">
            {onRefreshData && (
              <button
                type="button"
                onClick={triggerRefresh}
                className="text-xs font-bold text-gray-500 hover:text-rose-800 flex items-center gap-1 cursor-pointer"
                title="تحديث البيانات"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">تحديث</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setCurrentTab('categories')}
              className="text-xs font-bold text-rose-800 hover:text-rose-950 flex items-center gap-1 cursor-pointer"
            >
              <span>عرض جميع الأقسام</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
          {activeCategories.slice(0, 10).map((cat) => (
            <button
              type="button"
              key={cat.id}
              onClick={() => onSelectCategory(cat.id)}
              className="w-full group bg-white rounded-2xl p-3 border border-gray-200/80 hover:border-rose-400 shadow-xs hover:shadow-lg transition-all cursor-pointer flex flex-col items-center text-center active:scale-95"
            >
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden bg-gray-100 mb-2.5 group-hover:scale-105 transition-transform duration-300">
                <SmartImage
                  src={cat.image}
                  alt={cat.name}
                  className="w-full h-full object-cover object-center"
                />
              </div>
              <h4 className="text-xs font-bold text-gray-800 group-hover:text-rose-800 transition-colors line-clamp-1">
                {cat.name}
              </h4>
              <span className="text-[10px] text-gray-400 mt-0.5">تصفح المنتجات</span>
            </button>
          ))}
        </div>
      </section>

      {/* 4. Signature Sourcing Banner */}
      {showSourcing && (
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-rose-950 via-rose-900 to-rose-950 p-4 sm:p-10 text-white border-2 border-amber-400/40 shadow-xl">
          <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-5 sm:gap-6">
            <div className="space-y-2.5 text-center md:text-right max-w-xl">
              <div className="inline-flex items-center gap-1.5 bg-amber-400 text-rose-950 font-black text-xs px-3 py-1 rounded-full shadow-xs">
                <Sparkles className="w-3.5 h-3.5" />
                <span>خدمة متجر الوقزة الحصرية</span>
              </div>
              <h3 className="text-xl sm:text-3xl font-black text-white leading-tight">
                «اخترها… ونحن نوصلها!»
              </h3>
              <p className="text-xs sm:text-sm text-rose-100 leading-relaxed">
                لم تجد المنتج الذي تبحث عنه في متجرنا؟ لا تقلق! انسخ رابط أي منتج من أمازون، نون، علي إكسبرس، أو أي متجر إلكتروني وسنقوم بتوفيره لك وشحنه إلى باب منزلك بأفضل سعر.
              </p>
              <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-[11px] sm:text-xs text-amber-200 justify-center md:justify-start pt-1 font-semibold">
                <span className="flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" /> مراجعة فورية للرابط
                </span>
                <span className="flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" /> تحديد السعر الشامل
                </span>
                <span className="flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" /> بدون أي التزام مسبق
                </span>
              </div>
            </div>

            <div className="w-full md:w-auto shrink-0 flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => setCurrentTab('request_link')}
                className="w-full sm:w-auto justify-center bg-amber-400 hover:bg-amber-300 text-rose-950 font-black text-xs sm:text-sm px-6 py-3.5 rounded-2xl shadow-xl flex items-center gap-2.5 transition-all cursor-pointer active:scale-95"
              >
                <Link2 className="w-5 h-5 stroke-[2.5]" />
                <span>أرسل رابط المنتج الآن</span>
              </button>
              <span className="text-[10px] sm:text-[11px] text-rose-200 text-center">
                «اختيارك أسهل… ووصولك أسرع»
              </span>
            </div>
          </div>
        </section>
      )}

      {/* 5. Daily Deals & Flash Offers (with Live Countdown) */}
      {showDeals && dealsProducts.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-800 flex items-center justify-center font-bold">
                <Flame className="w-5 h-5 fill-current text-rose-700" />
              </div>
              <div>
                <h3 className="text-lg sm:text-xl font-black text-gray-900">
                  العروض اليومية والخصومات الكبرى
                </h3>
                <p className="text-xs text-gray-500">وفر حتى 40% على منتجات مختارة قبل انتهاء اليوم</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 bg-rose-950 text-white px-3 py-1.5 rounded-xl text-xs font-black font-mono tabular-nums shadow-xs">
                <Clock className="w-3.5 h-3.5 text-amber-400" />
                <span>{dealTimer.hours}</span>:<span>{dealTimer.minutes}</span>:
                <span className="text-amber-300">{dealTimer.seconds}</span>
              </div>
              <button
                type="button"
                onClick={() => setCurrentTab('products')}
                className="text-xs font-bold text-rose-800 hover:text-rose-950 flex items-center gap-1 cursor-pointer"
              >
                <span>مشاهدة الكل</span>
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3 sm:gap-4">
            {dealsProducts.map((product) => (
              <ProductCard key={product.id} product={product} onSelect={onSelectProduct} />
            ))}
          </div>
        </section>
      )}

      {/* 6. Featured Products */}
      {showFeatured && featuredProducts.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold">
                <Award className="w-5 h-5 text-amber-700" />
              </div>
              <div>
                <h3 className="text-lg sm:text-xl font-black text-gray-900">منتجات مميزة مختارة</h3>
                <p className="text-xs text-gray-500">اختيارات متجر الوقزة لأعلى جودة وقيمة</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCurrentTab('products')}
              className="text-xs font-bold text-rose-800 hover:text-rose-950 flex items-center gap-1 cursor-pointer"
            >
              <span>مشاهدة الكل</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3 sm:gap-4">
            {featuredProducts.map((product) => (
              <ProductCard key={product.id} product={product} onSelect={onSelectProduct} />
            ))}
          </div>
        </section>
      )}

      {/* 7. Best Sellers */}
      {showBestSellers && bestSellers.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold">
                <TrendingUp className="w-5 h-5 text-amber-700" />
              </div>
              <div>
                <h3 className="text-lg sm:text-xl font-black text-gray-900">
                  المنتجات الأكثر مبيعاً وطلباً
                </h3>
                <p className="text-xs text-gray-500">المنتجات الأعلى مبيعاً وإقبالاً في المتجر</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCurrentTab('products')}
              className="text-xs font-bold text-rose-800 hover:text-rose-950 flex items-center gap-1 cursor-pointer"
            >
              <span>مشاهدة الكل</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3 sm:gap-4">
            {bestSellers.map((product) => (
              <ProductCard key={product.id} product={product} onSelect={onSelectProduct} />
            ))}
          </div>
        </section>
      )}

      {/* 8. Trending Products Section */}
      {trendingProducts.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-800 flex items-center justify-center font-bold">
                <Sparkles className="w-5 h-5 text-purple-700" />
              </div>
              <div>
                <h3 className="text-lg sm:text-xl font-black text-gray-900">المنتجات الرائجة الآن</h3>
                <p className="text-xs text-gray-500">الأكثر بحثاً وتقييماً بين المتسوقين</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCurrentTab('products')}
              className="text-xs font-bold text-rose-800 hover:text-rose-950 flex items-center gap-1 cursor-pointer"
            >
              <span>استكشف المزيد</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3 sm:gap-4">
            {trendingProducts.map((product) => (
              <ProductCard key={product.id} product={product} onSelect={onSelectProduct} />
            ))}
          </div>
        </section>
      )}

      {/* 9. Latest Products */}
      {showLatest && latestProducts.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-800 flex items-center justify-center font-bold">
                <Clock className="w-5 h-5 text-rose-700" />
              </div>
              <div>
                <h3 className="text-lg sm:text-xl font-black text-gray-900">أحدث المنتجات المضافة</h3>
                <p className="text-xs text-gray-500">جديد متجر الوقزة واصل حديثاً</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCurrentTab('products')}
              className="text-xs font-bold text-rose-800 hover:text-rose-950 flex items-center gap-1 cursor-pointer"
            >
              <span>مشاهدة الكل</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3 sm:gap-4">
            {latestProducts.map((product) => (
              <ProductCard key={product.id} product={product} onSelect={onSelectProduct} />
            ))}
          </div>
        </section>
      )}

      {/* 10. Suggested For You Section */}
      {suggestedProducts.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-sky-100 text-sky-800 flex items-center justify-center font-bold">
                <Compass className="w-5 h-5 text-sky-700" />
              </div>
              <div>
                <h3 className="text-lg sm:text-xl font-black text-gray-900">منتجات مقترحة لك</h3>
                <p className="text-xs text-gray-500">مختارة بعناية لتناسب ذوقك واحتياجاتك</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3 sm:gap-4">
            {suggestedProducts.map((product) => (
              <ProductCard key={product.id} product={product} onSelect={onSelectProduct} />
            ))}
          </div>
        </section>
      )}

      {/* 11. Brands Strip */}
      {brands.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-gray-100 text-gray-800 flex items-center justify-center font-bold">
                <Tag className="w-5 h-5 text-rose-800" />
              </div>
              <div>
                <h3 className="text-lg sm:text-xl font-black text-gray-900">العلامات التجارية المعتمدة</h3>
                <p className="text-xs text-gray-500">اضغط على أي علامة لتصفح منتجاتها مباشرة</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 overflow-x-auto pb-2 no-scrollbar">
            {brands.map((brand) => (
              <button
                key={brand.name}
                type="button"
                onClick={() => {
                  if (onSelectBrand) {
                    onSelectBrand(brand.name);
                  } else {
                    setCurrentTab('products');
                  }
                }}
                className="shrink-0 bg-white border border-gray-200 hover:border-rose-400 rounded-2xl px-4 py-3 flex items-center gap-2.5 shadow-xs hover:shadow-md transition-all cursor-pointer active:scale-95"
              >
                <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-800 font-black text-xs flex items-center justify-center uppercase">
                  {brand.name.slice(0, 2)}
                </div>
                <div className="text-right">
                  <span className="block text-xs font-black text-gray-900">{brand.name}</span>
                  <span className="block text-[10px] text-gray-400">{brand.count} منتج</span>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 12. Interactive Products By Category Showcase + Progressive Scroll Load */}
      {products.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-800 flex items-center justify-center font-bold">
                <Grid className="w-5 h-5 text-rose-700" />
              </div>
              <div>
                <h3 className="text-lg sm:text-xl font-black text-gray-900">المنتجات حسب الفئات</h3>
                <p className="text-xs text-gray-500">استكشف منتجات المتجر بسرعة وتدرج تلقائي عند التمرير</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            <button
              type="button"
              onClick={() => {
                setActiveShowcaseCatId('all');
                setDiscoverLimit(8);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 transition-colors cursor-pointer ${
                activeShowcaseCatId === 'all'
                  ? 'bg-rose-800 text-white shadow-xs'
                  : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-100'
              }`}
            >
              الكل ({products.length})
            </button>
            {activeCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setActiveShowcaseCatId(cat.id);
                  setDiscoverLimit(8);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 transition-colors cursor-pointer ${
                  activeShowcaseCatId === cat.id
                    ? 'bg-rose-800 text-white shadow-xs'
                    : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-100'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {visibleShowcaseProducts.map((product) => (
              <ProductCard key={product.id} product={product} onSelect={onSelectProduct} />
            ))}
          </div>

          {discoverLimit < showcaseProducts.length && (
            <div ref={loadMoreTriggerRef} className="text-center pt-2">
              <button
                type="button"
                onClick={() => setDiscoverLimit((prev) => prev + 8)}
                className="px-6 py-2.5 bg-white border border-gray-300 hover:border-rose-500 text-rose-900 font-bold text-xs rounded-xl shadow-xs cursor-pointer"
              >
                عرض المزيد ({showcaseProducts.length - discoverLimit} منتج متبقٍ)
              </button>
            </div>
          )}
        </section>
      )}

      {/* 13. 3-Step Guide: How "Request by Link" works */}
      <section className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-200/90 shadow-sm space-y-6">
        <div className="text-center max-w-xl mx-auto space-y-2">
          <span className="text-xs font-bold text-rose-800 bg-rose-50 px-3 py-1 rounded-full">
            كيف تعمل الخدمة؟
          </span>
          <h3 className="text-xl sm:text-2xl font-black text-gray-900">
            ٣ خطوات سهلة للحصول على أي منتج تريده
          </h3>
          <p className="text-xs sm:text-sm text-gray-500">
            نوفر عليك عناء الشحن الدولي، بطاقات الدفع الخارجية، والجمارك.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative">
          <div className="bg-gray-50 rounded-2xl p-5 border border-gray-100 flex flex-col items-center text-center relative group hover:border-rose-300 transition-all">
            <div className="w-12 h-12 rounded-2xl bg-rose-800 text-white font-black text-base flex items-center justify-center mb-3 shadow-md">
              1
            </div>
            <h4 className="font-bold text-gray-900 text-sm mb-1">انسخ رابط المنتج</h4>
            <p className="text-xs text-gray-500 leading-relaxed">
              تصفح أي موقع (أمازون، نون، علي إكسبرس، شي إن، أو أي متجر) وانسخ الرابط.
            </p>
          </div>

          <div className="bg-gray-50 rounded-2xl p-5 border border-gray-100 flex flex-col items-center text-center relative group hover:border-rose-300 transition-all">
            <div className="w-12 h-12 rounded-2xl bg-rose-800 text-white font-black text-base flex items-center justify-center mb-3 shadow-md">
              2
            </div>
            <h4 className="font-bold text-gray-900 text-sm mb-1">ألصق الرابط وحدد المواصفات</h4>
            <p className="text-xs text-gray-500 leading-relaxed">
              أدخل الرابط، الكمية، واللون أو المقاس المطلوب، وسنحدد لك السعر الشامل للتوصيل.
            </p>
          </div>

          <div className="bg-gray-50 rounded-2xl p-5 border border-gray-100 flex flex-col items-center text-center relative group hover:border-rose-300 transition-all">
            <div className="w-12 h-12 rounded-2xl bg-amber-500 text-gray-950 font-black text-base flex items-center justify-center mb-3 shadow-md">
              3
            </div>
            <h4 className="font-bold text-gray-900 text-sm mb-1">وافق واستلم لباب بيتك</h4>
            <p className="text-xs text-gray-500 leading-relaxed">
              بعد موافقتك على العرض، نوفر المنتج ونشحنه إليك مع خيار الدفع عند الاستلام.
            </p>
          </div>
        </div>

        <div className="text-center pt-2">
          <button
            type="button"
            onClick={() => setCurrentTab('request_link')}
            className="bg-rose-800 hover:bg-rose-900 text-white font-bold text-xs sm:text-sm px-6 py-3 rounded-xl transition-all cursor-pointer shadow-sm hover:shadow-md"
          >
            جرب الخدمة الآن وأرسل رابطك
          </button>
        </div>
      </section>

      {/* 14. Direct WhatsApp & Support Strip */}
      <section className="bg-gradient-to-r from-emerald-900 to-teal-900 text-white rounded-3xl p-4 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-4 sm:gap-6 shadow-md">
        <div className="flex items-center gap-3 sm:gap-4 text-center sm:text-right">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0 border border-emerald-400/30">
            <MessageCircle className="w-7 h-7 sm:w-8 sm:h-8" />
          </div>
          <div>
            <h4 className="text-base sm:text-lg font-black text-white">هل تحتاج مساعدة أو استفسار فوري؟</h4>
            <p className="text-[11px] sm:text-xs text-emerald-100 mt-0.5">
              فريق دعم متجر الوقزة متواجد على مدار الساعة لخدمتكم عبر واتساب
            </p>
          </div>
        </div>

        <a
          href={`https://wa.me/${whatsappRaw}`}
          target="_blank"
          rel="noreferrer"
          className="w-full sm:w-auto justify-center bg-emerald-500 hover:bg-emerald-400 text-gray-950 font-black text-xs sm:text-sm px-6 py-3 rounded-xl shadow-lg transition-transform active:scale-95 shrink-0 flex items-center gap-2"
        >
          <MessageCircle className="w-4 h-4 fill-current" />
          <span>تواصل عبر واتساب ({whatsappDisplay})</span>
        </a>
      </section>
    </div>
  );
};
