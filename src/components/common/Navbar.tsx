import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Search,
  ShoppingCart,
  Heart,
  User,
  Bell,
  Link as LinkIcon,
  ShieldCheck,
  Menu,
  X,
  Clock,
  Sparkles,
  Sun,
  Moon,
  Trash2,
  History,
  ArrowUpLeft,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useTheme } from '../../context/ThemeContext';
import { Product, Category, StoreSettings } from '../../types';
import { SmartImage } from './SmartImage';

interface NavbarProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  onOpenNotifications: () => void;
  onOpenAuth: () => void;
  unreadNotificationsCount?: number;
  storeSettings?: StoreSettings;
  products?: Product[];
  categories?: Category[];
  onSelectProduct?: (product: Product) => void;
  onSelectCategory?: (categoryId: string) => void;
}

const SEARCH_HISTORY_KEY = 'alwaqza_search_history';

function loadSearchHistory(): string[] {
  try {
    const raw = localStorage.getItem(SEARCH_HISTORY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveSearchHistory(items: string[]) {
  try {
    localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(items.slice(0, 12)));
  } catch {
    // ignore
  }
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  setCurrentTab,
  searchQuery,
  setSearchQuery,
  onOpenNotifications,
  onOpenAuth,
  unreadNotificationsCount = 0,
  storeSettings,
  products = [],
  categories = [],
  onSelectProduct,
  onSelectCategory,
}) => {
  const { currentUser, userProfile, isAdmin } = useAuth();
  const { itemCount, favorites } = useCart();
  const { isDark, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [searchHistory, setSearchHistory] = useState<string[]>(loadSearchHistory);

  const desktopSearchRef = useRef<HTMLDivElement | null>(null);
  const mobileSearchRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMobileMenuOpen(false);
    setSearchFocused(false);
  }, [currentTab]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        desktopSearchRef.current?.contains(target) ||
        mobileSearchRef.current?.contains(target)
      ) {
        return;
      }
      setSearchFocused(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleNavigate = (tab: string) => {
    setMobileMenuOpen(false);
    setSearchFocused(false);
    setCurrentTab(tab);
  };

  const recordSearchTerm = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setSearchHistory((prev) => {
      const next = [clean, ...prev.filter((item) => item !== clean)].slice(0, 10);
      saveSearchHistory(next);
      return next;
    });
  };

  const removeHistoryTerm = (term: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSearchHistory((prev) => {
      const next = prev.filter((item) => item !== term);
      saveSearchHistory(next);
      return next;
    });
  };

  const clearHistory = () => {
    setSearchHistory([]);
    saveSearchHistory([]);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    recordSearchTerm(searchQuery);
    setMobileMenuOpen(false);
    setSearchFocused(false);
    setCurrentTab('products');
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  const handlePickSuggestionTerm = (term: string) => {
    setSearchQuery(term);
    recordSearchTerm(term);
    setSearchFocused(false);
    setCurrentTab('products');
  };

  const liveSuggestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { products: [] as Product[], categories: [] as Category[] };
    const matchedCats = categories
      .filter((c) => c.active && c.name.toLowerCase().includes(q))
      .slice(0, 3);
    const matchedProds = products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.categoryName || '').toLowerCase().includes(q) ||
          (p.brand || '').toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
      )
      .slice(0, 5);
    return { products: matchedProds, categories: matchedCats };
  }, [searchQuery, products, categories]);

  const showSuggestionsDropdown =
    searchFocused &&
    (searchQuery.trim().length > 0
      ? liveSuggestions.products.length > 0 || liveSuggestions.categories.length > 0
      : searchHistory.length > 0);

  const renderSearchDropdown = () => {
    if (!showSuggestionsDropdown) return null;
    const q = searchQuery.trim();
    return (
      <div className="absolute top-full left-0 right-0 mt-1.5 bg-white rounded-2xl border border-gray-200 shadow-2xl z-50 overflow-hidden text-xs max-h-80 overflow-y-auto">
        {q ? (
          <div className="p-2 space-y-2">
            {liveSuggestions.categories.length > 0 && (
              <div>
                <div className="px-2 py-1 text-[10px] font-bold text-gray-400">الأقسام المطابقة</div>
                {liveSuggestions.categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setSearchFocused(false);
                      if (onSelectCategory) onSelectCategory(cat.id);
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl hover:bg-rose-50 text-right cursor-pointer"
                  >
                    <span className="font-bold text-gray-900">{cat.name}</span>
                    <span className="text-[10px] text-rose-800 font-bold">قسم</span>
                  </button>
                ))}
              </div>
            )}

            {liveSuggestions.products.length > 0 && (
              <div>
                <div className="px-2 py-1 text-[10px] font-bold text-gray-400">اقتراحات المنتجات</div>
                {liveSuggestions.products.map((prod) => (
                  <button
                    key={prod.id}
                    type="button"
                    onClick={() => {
                      recordSearchTerm(prod.name);
                      setSearchFocused(false);
                      if (onSelectProduct) onSelectProduct(prod);
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-gray-50 text-right cursor-pointer"
                  >
                    <SmartImage
                      src={prod.images?.[0]}
                      alt={prod.name}
                      className="w-9 h-9 rounded-lg object-cover bg-gray-100 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-gray-900 truncate">{prod.name}</p>
                      <span className="text-[10px] text-gray-400">{prod.categoryName}</span>
                    </div>
                    <span className="font-black text-rose-800 shrink-0">${prod.price}</span>
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => handlePickSuggestionTerm(q)}
              className="w-full py-2 text-center font-bold text-rose-800 bg-rose-50 hover:bg-rose-100 rounded-xl cursor-pointer"
            >
              عرض جميع نتائج «{q}»
            </button>
          </div>
        ) : (
          <div className="p-2.5 space-y-1.5">
            <div className="flex items-center justify-between px-1.5 pb-1 border-b border-gray-100">
              <span className="text-[11px] font-bold text-gray-500 flex items-center gap-1">
                <History className="w-3.5 h-3.5" />
                سجل عمليات البحث
              </span>
              <button
                type="button"
                onClick={clearHistory}
                className="text-[11px] font-bold text-rose-700 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                مسح السجل
              </button>
            </div>
            {searchHistory.map((term) => (
              <div
                key={term}
                onClick={() => handlePickSuggestionTerm(term)}
                className="flex items-center justify-between px-2.5 py-2 rounded-xl hover:bg-gray-50 cursor-pointer group"
              >
                <span className="flex items-center gap-2 text-gray-700 font-medium truncate">
                  <ArrowUpLeft className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                  <span className="truncate">{term}</span>
                </span>
                <button
                  type="button"
                  onClick={(e) => removeHistoryTerm(term, e)}
                  className="p-1 text-gray-400 hover:text-rose-700 cursor-pointer"
                  aria-label="حذف من السجل"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const showAnnouncement = storeSettings?.showAnnouncementBar !== false;
  const announcement =
    storeSettings?.announcementText || '«اخترها… ونحن نوصلها!» — اختيارك أسهل… ووصولك أسرع';

  return (
    <header
      className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-gray-200 shadow-xs transition-all"
      style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
    >
      {/* Top micro bar for store highlights */}
      {showAnnouncement && (
        <div className="bg-rose-900 text-white text-[11px] sm:text-xs py-1 px-3 md:px-6">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-medium truncate">
              <span className="bg-amber-400 text-gray-950 px-1.5 py-0.2 rounded-full text-[10px] font-black shrink-0">
                الوقزة
              </span>
              <span className="truncate">{announcement}</span>
            </div>
            <div className="hidden md:flex items-center gap-4 text-rose-100 text-xs shrink-0">
              <span className="flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                توفير أي منتج من المواقع الخارجية
              </span>
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-rose-300" />
                توصيل سريع ودفع عند الاستلام
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Main navigation bar */}
      <div className="max-w-7xl mx-auto px-2.5 sm:px-6 py-2 sm:py-2.5">
        <div className="flex items-center justify-between gap-1.5 sm:gap-3">
          {/* Logo & Brand Identity */}
          <button
            type="button"
            onClick={() => handleNavigate('home')}
            className="flex items-center gap-2 cursor-pointer group shrink-0 active:scale-95 transition-transform text-right"
          >
            <div className="relative w-9 h-9 sm:w-11 sm:h-11 rounded-xl overflow-hidden shadow-xs border border-rose-100 bg-white flex items-center justify-center p-0.5">
              <img
                src="/assets/aistudio/SAVE_________________1199c6ee.jpg"
                alt="شعار متجر الوقزة"
                className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-200"
              />
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-1">
                <span className="text-base sm:text-xl font-black text-gray-900 tracking-tight leading-none">
                  الوقـزة
                </span>
                <span className="text-[9px] sm:text-xs bg-rose-50 text-rose-800 font-bold px-1 py-0.2 rounded border border-rose-200">
                  متجر
                </span>
              </div>
              <span className="text-[9px] sm:text-[11px] font-semibold text-amber-700 leading-none mt-0.5 truncate">
                AL-WAQZA
              </span>
            </div>
          </button>

          {/* Search Bar (Desktop & Tablet) */}
          <div ref={desktopSearchRef} className="hidden md:flex flex-1 max-w-xl mx-4 relative">
            <form onSubmit={handleSearchSubmit} className="w-full relative">
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث عن المنتجات، الساعات، الإلكترونيات، الأزياء..."
                className="w-full bg-gray-50 border border-gray-300 rounded-xl pr-11 pl-24 py-2 text-sm text-gray-800 placeholder-gray-400 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-rose-800 focus:border-rose-800 transition-all shadow-inner"
              />
              <Search className="w-5 h-5 text-gray-400 absolute right-3.5 top-2.5 pointer-events-none" />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute left-16 top-2.5 text-gray-400 hover:text-gray-700 p-0.5 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="submit"
                className="absolute left-1.5 top-1.5 bottom-1.5 bg-rose-800 hover:bg-rose-900 text-white text-xs font-bold px-3 rounded-lg transition-colors cursor-pointer"
              >
                بحث
              </button>
            </form>
            {renderSearchDropdown()}
          </div>

          {/* Top Quick Actions */}
          <div className="flex items-center gap-1 sm:gap-2">
            {/* Theme Toggle (Light / Dark) */}
            <button
              type="button"
              onClick={toggleTheme}
              className="p-1.5 sm:p-2 text-gray-600 hover:text-rose-800 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer active:scale-95"
              title={isDark ? 'الوضع النهاري' : 'الوضع الليلي'}
              aria-label={isDark ? 'تفعيل الوضع النهاري' : 'تفعيل الوضع الليلي'}
            >
              {isDark ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5" />}
            </button>

            {/* Signature CTA: Request External Link (Desktop/Large screen) */}
            <button
              type="button"
              onClick={() => handleNavigate('request_link')}
              className="hidden lg:flex items-center gap-2 bg-gradient-to-r from-rose-800 via-rose-700 to-rose-900 hover:from-rose-900 hover:to-rose-950 text-white text-xs font-extrabold px-3.5 py-2 rounded-xl shadow-xs border border-amber-400/40 hover:shadow-md transition-all cursor-pointer group"
            >
              <div className="w-5 h-5 rounded-full bg-amber-400 text-rose-950 flex items-center justify-center font-bold">
                <LinkIcon className="w-3 h-3 group-hover:rotate-45 transition-transform" />
              </div>
              <span>أرسل رابط المنتج</span>
              <span className="bg-amber-400/20 text-amber-200 text-[10px] px-1.5 py-0.5 rounded">
                نوفرها لك
              </span>
            </button>

            {/* Notifications */}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenNotifications();
              }}
              className="relative p-1.5 sm:p-2 text-gray-600 hover:text-rose-800 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer active:scale-95"
              title="الإشعارات والتحديثات"
              aria-label="الإشعارات والتحديثات"
            >
              <Bell className="w-5 h-5" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 bg-amber-500 text-rose-950 text-[9px] font-black rounded-full flex items-center justify-center ring-2 ring-white">
                  {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                </span>
              )}
            </button>

            {/* Wishlist (Desktop & Tablet — mobile uses BottomNav) */}
            <button
              type="button"
              onClick={() => handleNavigate('favorites')}
              className="hidden sm:flex relative p-1.5 sm:p-2 text-gray-600 hover:text-rose-800 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer active:scale-95"
              title="قائمة المفضلة"
              aria-label="قائمة المفضلة"
            >
              <Heart className="w-5 h-5" />
              {favorites.length > 0 && (
                <span className="absolute -top-1 -right-1 bg-rose-800 text-white text-[10px] font-bold w-4.5 h-4.5 rounded-full flex items-center justify-center border-2 border-white">
                  {favorites.length}
                </span>
              )}
            </button>

            {/* Cart Button */}
            <button
              type="button"
              onClick={() => handleNavigate('cart')}
              className="relative flex items-center gap-1.5 bg-rose-50 hover:bg-rose-100 text-rose-900 border border-rose-200 p-1.5 sm:px-3 sm:py-2 rounded-xl transition-colors cursor-pointer active:scale-95"
              title="سلة المشتريات"
              aria-label="سلة المشتريات"
            >
              <ShoppingCart className="w-5 h-5 text-rose-800" />
              <span className="hidden sm:inline text-xs font-bold">السلة</span>
              {itemCount > 0 && (
                <span className="bg-rose-800 text-white text-[10px] sm:text-[11px] font-black px-1.5 py-0.2 rounded-full min-w-4 text-center">
                  {itemCount}
                </span>
              )}
            </button>

            {/* Admin Portal Button — only shown to authenticated Admin / Staff */}
            {isAdmin && (
              <button
                type="button"
                onClick={() => handleNavigate('admin')}
                className={`flex items-center gap-1.5 text-xs font-black px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl border transition-all cursor-pointer active:scale-95 shadow-xs ${
                  currentTab === 'admin'
                    ? 'bg-amber-400 text-rose-950 border-amber-500 ring-2 ring-amber-300'
                    : 'bg-gradient-to-r from-amber-50 to-amber-100/90 text-amber-950 border-amber-300 hover:bg-amber-200/80'
                }`}
                title="قائمة المسؤول والتحكم بالمتجر"
              >
                <ShieldCheck className="w-4 h-4 text-amber-800" />
                <span className="hidden sm:inline">لوحة الإدارة</span>
                <span className="sm:hidden">إدارة</span>
              </button>
            )}

            {/* User Account / Profile */}
            {currentUser ? (
              <button
                type="button"
                onClick={() => handleNavigate('account')}
                className="p-1 sm:p-1.5 text-gray-700 hover:text-rose-800 hover:bg-gray-100 rounded-xl transition-colors flex items-center gap-1 cursor-pointer"
                title="حسابي"
                aria-label="حسابي"
              >
                {userProfile?.photoURL ? (
                  <img
                    src={userProfile.photoURL}
                    alt={userProfile.displayName}
                    className="w-7 h-7 rounded-full object-cover border border-rose-300"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-rose-800 text-white text-xs font-bold flex items-center justify-center">
                    {(userProfile?.displayName || currentUser.email || 'ع')[0].toUpperCase()}
                  </div>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuth();
                }}
                className="flex items-center gap-1 bg-gray-900 hover:bg-black text-white text-xs font-bold px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl transition-colors cursor-pointer active:scale-95"
                aria-label="تسجيل الدخول"
              >
                <User className="w-4 h-4" />
                <span className="hidden sm:inline">دخول</span>
              </button>
            )}

            {/* Mobile Menu Toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="md:hidden p-1.5 text-gray-700 hover:bg-gray-100 rounded-xl active:scale-95 transition-transform cursor-pointer"
              aria-label="القائمة الجانبية"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Search Bar for Mobile */}
        <div ref={mobileSearchRef} className="mt-2 md:hidden relative">
          <form onSubmit={handleSearchSubmit} className="relative">
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث عن منتج، ماركة، أو قسم..."
              className="w-full bg-gray-100 border border-gray-200 rounded-xl pr-9 pl-18 py-2 text-sm text-gray-800 placeholder-gray-400 focus:bg-white focus:ring-2 focus:ring-rose-800 focus:outline-hidden"
            />
            <Search className="w-4 h-4 text-gray-400 absolute right-3 top-2.5 pointer-events-none" />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute left-14 top-2 text-gray-400 hover:text-gray-700 p-0.5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="submit"
              className="absolute left-1.5 top-1.5 bottom-1.5 bg-rose-800 active:bg-rose-900 text-white text-xs font-bold px-3 rounded-lg cursor-pointer"
            >
              بحث
            </button>
          </form>
          {renderSearchDropdown()}
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden mt-2 pt-2 border-t border-gray-200 space-y-2 pb-2 animate-in fade-in slide-in-from-top-2 duration-200">
            <button
              type="button"
              onClick={() => handleNavigate('request_link')}
              className="w-full flex items-center justify-between p-3 rounded-xl bg-gradient-to-l from-rose-100/70 to-amber-50 text-rose-900 font-bold text-xs sm:text-sm border border-rose-200 shadow-xs cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <LinkIcon className="w-4 h-4 text-rose-700" />
                أرسل رابط منتج خارجي لنوفرها لك
              </span>
              <span className="bg-amber-400 text-rose-950 text-[10px] px-2 py-0.5 rounded-full font-bold">
                خدمة حصرية
              </span>
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={() => handleNavigate('admin')}
                className="w-full flex items-center justify-between p-3 rounded-xl bg-gradient-to-l from-amber-500/20 via-amber-400/10 to-rose-900/10 text-gray-900 font-extrabold text-xs sm:text-sm border border-amber-300 shadow-xs cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-amber-700" />
                  <span>قائمة المسؤول والتحكم بالمتجر</span>
                </span>
                <span className="bg-amber-400 text-rose-950 text-[10px] px-2 py-0.5 rounded-full font-black">
                  لوحة التحكم
                </span>
              </button>
            )}

            <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
              <button
                type="button"
                onClick={() => handleNavigate('products')}
                className="p-2.5 rounded-lg bg-gray-50 text-gray-800 text-right hover:bg-gray-100 cursor-pointer"
              >
                جميع المنتجات والعروض
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('my_orders')}
                className="p-2.5 rounded-lg bg-gray-50 text-gray-800 text-right hover:bg-gray-100 cursor-pointer"
              >
                طلباتي وتتبع الشحنات
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('my_requests')}
                className="p-2.5 rounded-lg bg-gray-50 text-gray-800 text-right hover:bg-gray-100 cursor-pointer"
              >
                طلبات التوفير بالروابط
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('notifications')}
                className="p-2.5 rounded-lg bg-gray-50 text-gray-800 text-right hover:bg-gray-100 cursor-pointer"
              >
                سجل الإشعارات
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('about')}
                className="p-2.5 rounded-lg bg-gray-50 text-gray-800 text-right hover:bg-gray-100 cursor-pointer"
              >
                من نحن - متجر الوقزة
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('faq')}
                className="p-2.5 rounded-lg bg-gray-50 text-gray-800 text-right hover:bg-gray-100 cursor-pointer"
              >
                الأسئلة الشائعة
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('settings')}
                className="p-2.5 rounded-lg bg-gray-50 text-gray-800 text-right hover:bg-gray-100 cursor-pointer"
              >
                إعدادات التطبيق
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('contact')}
                className="p-2.5 rounded-lg bg-gray-50 text-gray-800 text-right hover:bg-gray-100 cursor-pointer"
              >
                خدمة العملاء والتواصل
              </button>
            </div>
          </div>
        )}
      </div>
    </header>
  );
};
