/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { WifiOff } from 'lucide-react';
import { db } from './lib/firebase';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CartProvider, useCart } from './context/CartContext';
import { ThemeProvider } from './context/ThemeContext';
import {
  Product,
  Category,
  Banner,
  Order,
  NotificationItem,
  DeliveryZone,
  StoreSettings,
} from './types';
import {
  INITIAL_CATEGORIES,
  INITIAL_PRODUCTS,
  INITIAL_BANNERS,
  INITIAL_SETTINGS,
  INITIAL_DELIVERY_ZONES,
} from './lib/seedData';

// Common Components
import { Navbar } from './components/common/Navbar';
import { BottomNav } from './components/common/BottomNav';
import { Footer } from './components/common/Footer';
import { AuthModal } from './components/common/AuthModal';
import { NotificationDrawer } from './components/common/NotificationDrawer';

// Pages
import { HomePage } from './pages/HomePage';
import { CategoriesPage } from './pages/CategoriesPage';
import { ProductsPage } from './pages/ProductsPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { RequestProductPage } from './pages/RequestProductPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { OrderSuccessPage } from './pages/OrderSuccessPage';
import { MyOrdersPage } from './pages/MyOrdersPage';
import { MyRequestsPage } from './pages/MyRequestsPage';
import { FavoritesPage } from './pages/FavoritesPage';
import { AccountPage } from './pages/AccountPage';
import { AdminDashboard } from './pages/AdminDashboard';
import { SuperAdminGatePage } from './pages/SuperAdminGatePage';
import {
  ExchangePolicyPage,
  PrivacyPolicyPage,
  TermsPage,
  ContactPage,
  AboutPage,
  FaqPage,
  UserSettingsPage,
  NotificationsPage,
} from './pages/StaticPages';

const HIDDEN_SUPER_ADMIN_ROUTE = 'waqza-sys-portal';

const VALID_TABS = new Set([
  'home',
  'categories',
  'products',
  'product_detail',
  'request_link',
  'cart',
  'checkout',
  'order_success',
  'my_orders',
  'my_requests',
  'favorites',
  'account',
  'admin',
  HIDDEN_SUPER_ADMIN_ROUTE,
  'exchange_policy',
  'privacy_policy',
  'terms',
  'contact',
  'about',
  'faq',
  'settings',
  'notifications',
]);

const DEFAULT_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'notif-1',
    title: 'خدمة «اخترها… ونحن نوصلها!»',
    message:
      'يمكنك الآن إرسال رابط أي منتج من المواقع الخارجية وسنوفره لك بأفضل سعر وتوصيل لباب بيتك!',
    date: 'اليوم',
    read: false,
    type: 'request',
    link: 'request_link',
  },
  {
    id: 'notif-2',
    title: 'تخفيضات كبرى بمتجر الوقزة',
    message:
      'استمتع بخصومات تصل إلى 40% على الساعات والإلكترونيات والأزياء مع شحن مجاني للطلبات فوق $60.',
    date: 'اليوم',
    read: false,
    type: 'promo',
    link: 'products',
  },
];

function getFallbackCategories(): Category[] {
  return INITIAL_CATEGORIES.map((c, idx) => ({ ...c, id: `init-cat-${idx}` }));
}

function getFallbackProducts(cats: Category[]): Product[] {
  return INITIAL_PRODUCTS.map((p, idx) => {
    const matchedCat = cats.find((c) => c.name === p.categoryName);
    return {
      ...p,
      id: `init-prod-${idx}`,
      categoryId: matchedCat ? matchedCat.id : cats[0]?.id || 'init-cat-0',
    };
  });
}

function getFallbackBanners(): Banner[] {
  return INITIAL_BANNERS.map((b, idx) => ({ ...b, id: `init-banner-${idx}` }));
}

function getFallbackZones(): DeliveryZone[] {
  return INITIAL_DELIVERY_ZONES.map((z, idx) => ({ ...z, id: `init-zone-${idx}` }));
}

function loadReadNotificationIds(): string[] {
  try {
    const raw = localStorage.getItem('alwaqza_read_notifications');
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveReadNotificationIds(ids: string[]) {
  try {
    localStorage.setItem('alwaqza_read_notifications', JSON.stringify(ids.slice(-200)));
  } catch {
    // ignore
  }
}

function loadDismissedNotificationIds(): string[] {
  try {
    const raw = localStorage.getItem('alwaqza_dismissed_notifications');
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveDismissedNotificationIds(ids: string[]) {
  try {
    localStorage.setItem('alwaqza_dismissed_notifications', JSON.stringify(ids.slice(-200)));
  } catch {
    // ignore
  }
}

function getInitialTabFromHash(): string {
  try {
    const pathname = window.location.pathname.replace(/^\/+|\/+$/g, '').trim();
    if (pathname === HIDDEN_SUPER_ADMIN_ROUTE) {
      return HIDDEN_SUPER_ADMIN_ROUTE;
    }
    const hash = window.location.hash.replace(/^#\/?/, '').trim();
    if (hash && VALID_TABS.has(hash) && hash !== 'product_detail' && hash !== 'order_success') {
      return hash;
    }
  } catch {
    // ignore
  }
  return 'home';
}

function StoreContent() {
  const [currentTab, setCurrentTabState] = useState<string>(getInitialTabFromHash);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [selectedBrand, setSelectedBrand] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [recentOrder, setRecentOrder] = useState<Order | null>(null);

  // Boot splash screen & modals
  const [showSplash, setShowSplash] = useState(() => {
    try {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    } catch {
      // ignore
    }
    return true;
  });
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    if (!showSplash) return;
    const t = setTimeout(() => setShowSplash(false), 650);
    return () => clearTimeout(t);
  }, [showSplash]);

  // Live Firestore collections
  const [categories, setCategories] = useState<Category[]>(getFallbackCategories);
  const [products, setProducts] = useState<Product[]>(() =>
    getFallbackProducts(getFallbackCategories())
  );
  const [banners, setBanners] = useState<Banner[]>(getFallbackBanners);
  const [deliveryZones, setDeliveryZones] = useState<DeliveryZone[]>(getFallbackZones);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(INITIAL_SETTINGS);
  const [refreshTick, setRefreshTick] = useState(0);

  // Notifications state (merged global + user-targeted)
  const [globalNotifs, setGlobalNotifs] = useState<NotificationItem[]>([]);
  const [userNotifs, setUserNotifs] = useState<NotificationItem[]>([]);
  const [readIds, setReadIds] = useState<string[]>(loadReadNotificationIds);
  const [dismissedIds, setDismissedIds] = useState<string[]>(loadDismissedNotificationIds);
  const knownNotifIdsRef = useRef<Set<string>>(new Set());

  const { toastMessage, showToast, syncCartWithCatalog, setShippingRules } = useCart();
  const {
    currentUser,
    isAdmin,
    loading: authLoading,
    superAdminLoading,
    superAdminExpiredNotice,
    clearSuperAdminExpiredNotice,
  } = useAuth();

  const navDepthRef = useRef<number>(0);

  const resetScrollPosition = useCallback(() => {
    try {
      window.scrollTo({ top: 0, behavior: 'auto' });
    } catch {
      window.scrollTo(0, 0);
    }
    if (document.documentElement) document.documentElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;
  }, []);

  const buildUrlForTab = useCallback((target: string) => {
    const nextHash = target === 'home' ? '' : `#${target}`;
    const basePath =
      window.location.pathname === `/${HIDDEN_SUPER_ADMIN_ROUTE}`
        ? '/'
        : window.location.pathname;
    return `${basePath}${window.location.search}${nextHash}`;
  }, []);

  const navigateTab = useCallback(
    (
      tab: string,
      options?: {
        categoryId?: string | null;
        product?: Product | null;
        replace?: boolean;
      }
    ) => {
      const normalizedTab =
        tab === 'search'
          ? 'products'
          : tab === 'addresses'
          ? 'account'
          : tab === 'order_tracking'
          ? 'my_orders'
          : tab;
      const target = VALID_TABS.has(normalizedTab) ? normalizedTab : 'home';
      const hasExplicitCategory = Boolean(options && 'categoryId' in options);
      const nextCategoryId = hasExplicitCategory
        ? options!.categoryId ?? null
        : target === 'products'
        ? null
        : selectedCategoryId;
      const nextProductId =
        options && 'product' in options
          ? options.product?.id ?? null
          : target === 'product_detail'
          ? selectedProduct?.id ?? null
          : null;

      if (target === 'products' && !hasExplicitCategory) {
        setSelectedCategoryId(null);
      }

      setCurrentTabState(target);
      setNotificationsOpen(false);

      try {
        const nextUrl = buildUrlForTab(target);
        const statePayload = {
          tab: target,
          categoryId: nextCategoryId,
          productId: nextProductId,
        };
        const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
        const prevState = window.history.state;
        const isSameState =
          currentUrl === nextUrl &&
          prevState &&
          prevState.tab === statePayload.tab &&
          (prevState.categoryId ?? null) === statePayload.categoryId &&
          (prevState.productId ?? null) === statePayload.productId;
        if (options?.replace || isSameState) {
          window.history.replaceState(statePayload, '', nextUrl);
        } else {
          window.history.pushState(statePayload, '', nextUrl);
          navDepthRef.current += 1;
        }
      } catch {
        // ignore history API errors in restricted environments
      }

      resetScrollPosition();
      requestAnimationFrame(() => resetScrollPosition());
    },
    [buildUrlForTab, resetScrollPosition, selectedCategoryId, selectedProduct?.id]
  );

  // Initialize first history state entry cleanly
  useEffect(() => {
    try {
      const initialTab = getInitialTabFromHash();
      const nextUrl = buildUrlForTab(initialTab);
      window.history.replaceState(
        {
          tab: initialTab,
          categoryId: selectedCategoryId,
          productId: selectedProduct?.id ?? null,
        },
        '',
        nextUrl
      );
    } catch {
      // ignore
    }
    // run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Strict route guard: block direct navigation to #admin if not authenticated via server/staff
  useEffect(() => {
    if (!authLoading && !superAdminLoading && currentTab === 'admin' && !isAdmin) {
      navigateTab('home', { replace: true });
    }
  }, [authLoading, superAdminLoading, currentTab, isAdmin, navigateTab]);

  // Surface inactivity auto-logout message and exit admin immediately
  useEffect(() => {
    if (superAdminExpiredNotice) {
      showToast(superAdminExpiredNotice);
      clearSuperAdminExpiredNotice();
      if (currentTab === 'admin' && !isAdmin) {
        navigateTab('home', { replace: true });
      }
    }
  }, [
    superAdminExpiredNotice,
    clearSuperAdminExpiredNotice,
    showToast,
    currentTab,
    isAdmin,
    navigateTab,
  ]);

  const productsRef = useRef<Product[]>(products);
  productsRef.current = products;
  const recentOrderRef = useRef<Order | null>(recentOrder);
  recentOrderRef.current = recentOrder;

  // Listen to browser popstate, hashchange, and online/offline events
  useEffect(() => {
    const handlePopOrHash = (event?: PopStateEvent) => {
      if (event) {
        navDepthRef.current = Math.max(0, navDepthRef.current - 1);
      }
      const state = (event && event.state) || window.history.state;
      if (state && typeof state.tab === 'string' && VALID_TABS.has(state.tab)) {
        if ('categoryId' in state) {
          setSelectedCategoryId(state.categoryId ?? null);
        }
        if (state.tab === 'product_detail') {
          const matched = state.productId
            ? productsRef.current.find((p) => p.id === state.productId) || null
            : null;
          if (matched) {
            setSelectedProduct(matched);
            setCurrentTabState('product_detail');
          } else {
            setCurrentTabState('products');
          }
        } else if (state.tab === 'order_success' && !recentOrderRef.current) {
          setCurrentTabState('my_orders');
        } else {
          setCurrentTabState(state.tab);
        }
      } else {
        const next = getInitialTabFromHash();
        setCurrentTabState(next);
      }
      setNotificationsOpen(false);
      resetScrollPosition();
    };

    const handleHashChange = () => handlePopOrHash();
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('popstate', handlePopOrHash);
    window.addEventListener('hashchange', handleHashChange);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('popstate', handlePopOrHash);
      window.removeEventListener('hashchange', handleHashChange);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [resetScrollPosition]);

  // Expose back-button handler for Android Capacitor MainActivity
  useEffect(() => {
    (window as any).__alwaqzaHandleBack = (): boolean => {
      if (authModalOpen) {
        setAuthModalOpen(false);
        return true;
      }
      if (notificationsOpen) {
        setNotificationsOpen(false);
        return true;
      }
      if (currentTab !== 'home') {
        if (navDepthRef.current > 0) {
          window.history.back();
        } else {
          navigateTab('home', { replace: true });
        }
        return true;
      }
      return false;
    };
    return () => {
      delete (window as any).__alwaqzaHandleBack;
    };
  }, [authModalOpen, notificationsOpen, currentTab, navigateTab]);

  // Core catalog, banners, zones, and store_settings listeners
  useEffect(() => {
    let unsubProducts: () => void = () => {};
    let unsubCategories: () => void = () => {};
    let unsubBanners: () => void = () => {};
    let unsubZones: () => void = () => {};
    let unsubSettings: () => void = () => {};

    try {
      unsubCategories = onSnapshot(
        collection(db, 'categories'),
        (snapshot) => {
          if (!snapshot.empty) {
            const list: Category[] = [];
            snapshot.forEach((d) => list.push({ id: d.id, ...d.data() } as Category));
            list.sort((a, b) => (a.order || 0) - (b.order || 0));
            setCategories(list);
          } else {
            setCategories(getFallbackCategories());
          }
        },
        (err) => console.warn('Categories listener error:', err)
      );

      unsubProducts = onSnapshot(
        collection(db, 'products'),
        (snapshot) => {
          if (!snapshot.empty) {
            const list: Product[] = [];
            snapshot.forEach((d) => list.push({ id: d.id, ...d.data() } as Product));
            setProducts(list);
            syncCartWithCatalog(list);
          } else {
            const fallbackCats = getFallbackCategories();
            const fallbackProds = getFallbackProducts(fallbackCats);
            setProducts(fallbackProds);
          }
        },
        (err) => {
          console.warn('Products listener error:', err);
          const fallbackCats = getFallbackCategories();
          setProducts(getFallbackProducts(fallbackCats));
        }
      );

      unsubBanners = onSnapshot(
        collection(db, 'banners'),
        (snapshot) => {
          if (!snapshot.empty) {
            const list: Banner[] = [];
            snapshot.forEach((d) => list.push({ id: d.id, ...d.data() } as Banner));
            list.sort((a, b) => (a.order || 0) - (b.order || 0));
            setBanners(list);
          } else {
            setBanners(getFallbackBanners());
          }
        },
        (err) => console.warn('Banners listener error:', err)
      );

      unsubZones = onSnapshot(
        collection(db, 'delivery_zones'),
        (snapshot) => {
          if (!snapshot.empty) {
            const list: DeliveryZone[] = [];
            snapshot.forEach((d) => list.push({ id: d.id, ...d.data() } as DeliveryZone));
            list.sort((a, b) => (a.order || 0) - (b.order || 0));
            setDeliveryZones(list);
          } else {
            setDeliveryZones(getFallbackZones());
          }
        },
        (err) => console.warn('Zones listener error:', err)
      );

      unsubSettings = onSnapshot(
        doc(db, 'store_settings', 'main'),
        (snap) => {
          if (snap.exists()) {
            const rawData = snap.data() as Partial<StoreSettings>;
            const normalizedEmail =
              !rawData.email || rawData.email.trim().toLowerCase() === 'alwaqzastoreapp@gmail.com'
                ? INITIAL_SETTINGS.email
                : rawData.email;
            const merged = {
              ...INITIAL_SETTINGS,
              ...rawData,
              phone: rawData.phone || INITIAL_SETTINGS.phone,
              whatsapp: rawData.whatsapp || INITIAL_SETTINGS.whatsapp,
              email: normalizedEmail,
            } as StoreSettings;
            setStoreSettings(merged);
            setShippingRules(
              Number(merged.defaultShippingCost) || 0,
              Number(merged.freeShippingThreshold) || 0
            );
          } else {
            setStoreSettings(INITIAL_SETTINGS);
            setShippingRules(
              INITIAL_SETTINGS.defaultShippingCost,
              INITIAL_SETTINGS.freeShippingThreshold
            );
          }
        },
        (err) => console.warn('Settings listener error:', err)
      );
    } catch (e) {
      console.error('Snapshot init error:', e);
    }

    return () => {
      unsubProducts();
      unsubCategories();
      unsubBanners();
      unsubZones();
      unsubSettings();
    };
  }, [refreshTick, syncCartWithCatalog, setShippingRules]);

  // Real-time filtered notifications listeners (Global + Current User)
  useEffect(() => {
    let unsubGlobal: () => void = () => {};
    let unsubUser: () => void = () => {};

    const mapDoc = (d: any): NotificationItem => {
      const data = d.data();
      return {
        id: d.id,
        title: data.title,
        message: data.message,
        date: data.createdAt
          ? new Date(data.createdAt).toLocaleDateString('ar-EG', {
              month: 'short',
              day: 'numeric',
            })
          : 'اليوم',
        read: false,
        type: data.type || 'system',
        link: data.link,
        targetUserId: data.targetUserId,
        createdAt: data.createdAt,
      };
    };

    try {
      const qGlobal = query(
        collection(db, 'notifications'),
        where('targetUserId', '==', 'all')
      );
      unsubGlobal = onSnapshot(
        qGlobal,
        (snap) => {
          const list: NotificationItem[] = [];
          snap.forEach((d) => list.push(mapDoc(d)));
          setGlobalNotifs(list);
        },
        (err) => console.warn('Global notifications listener error:', err)
      );

      if (currentUser) {
        const qUser = query(
          collection(db, 'notifications'),
          where('targetUserId', '==', currentUser.uid)
        );
        unsubUser = onSnapshot(
          qUser,
          (snap) => {
            const list: NotificationItem[] = [];
            snap.forEach((d) => list.push(mapDoc(d)));
            setUserNotifs(list);
          },
          (err) => console.warn('User notifications listener error:', err)
        );
      } else {
        setUserNotifs([]);
      }
    } catch (err) {
      console.warn('Notifications setup error:', err);
    }

    return () => {
      unsubGlobal();
      unsubUser();
    };
  }, [currentUser?.uid]);

  // Merge notifications & push browser alert for newly arriving unread items
  const notifications = useMemo(() => {
    const mergedMap = new Map<string, NotificationItem>();
    [...userNotifs, ...globalNotifs].forEach((n) => mergedMap.set(n.id, n));

    let combined = Array.from(mergedMap.values()).sort(
      (a, b) =>
        new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );

    if (combined.length === 0) {
      combined = DEFAULT_NOTIFICATIONS;
    }

    return combined
      .filter((n) => !dismissedIds.includes(n.id))
      .map((n) => ({
        ...n,
        read: readIds.includes(n.id),
      }));
  }, [globalNotifs, userNotifs, readIds, dismissedIds]);

  useEffect(() => {
    const liveIds = [...userNotifs, ...globalNotifs].map((n) => n.id);
    if (knownNotifIdsRef.current.size === 0) {
      liveIds.forEach((id) => knownNotifIdsRef.current.add(id));
      return;
    }

    [...userNotifs, ...globalNotifs].forEach((n) => {
      if (!knownNotifIdsRef.current.has(n.id)) {
        knownNotifIdsRef.current.add(n.id);
        if (
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'granted' &&
          !readIds.includes(n.id)
        ) {
          try {
            new Notification(n.title, {
              body: n.message,
              icon: '/assets/aistudio/SAVE_________________1199c6ee.jpg',
            });
          } catch {
            // ignore on browsers blocking background Notification ctor
          }
        }
      }
    });
  }, [globalNotifs, userNotifs, readIds]);

  const handleSelectProduct = (product: Product) => {
    setSelectedProduct(product);
    navigateTab('product_detail', { product });
  };

  const handleSelectCategory = (categoryId: string | null) => {
    setSelectedCategoryId(categoryId);
    setSelectedBrand(null);
    setSearchQuery('');
    navigateTab('products', { categoryId });
  };

  const handleSelectBrand = (brand: string) => {
    setSelectedCategoryId(null);
    setSelectedBrand(brand);
    setSearchQuery('');
    navigateTab('products');
  };

  const handleOrderSuccess = (order: Order) => {
    setRecentOrder(order);
    navigateTab('order_success');
  };

  const handleMarkNotificationRead = (id: string) => {
    if (!readIds.includes(id)) {
      const nextIds = [...readIds, id];
      setReadIds(nextIds);
      saveReadNotificationIds(nextIds);
    }
  };

  const handleDeleteNotification = (id: string) => {
    if (!dismissedIds.includes(id)) {
      const next = [...dismissedIds, id];
      setDismissedIds(next);
      saveDismissedNotificationIds(next);
    }
  };

  const handleMarkAllNotificationsRead = () => {
    const nextIds = Array.from(new Set([...readIds, ...notifications.map((n) => n.id)]));
    setReadIds(nextIds);
    saveReadNotificationIds(nextIds);
  };

  const handleSelectNotification = (item: NotificationItem) => {
    handleMarkNotificationRead(item.id);
    if (item.link) {
      navigateTab(item.link);
      setNotificationsOpen(false);
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="min-h-screen flex flex-col bg-gray-50 text-gray-900 overflow-x-clip">
      {/* Animated Brand Boot Splash Screen */}
      {showSplash && (
        <div
          role="status"
          aria-label="جارٍ تشغيل متجر الوقزة"
          className="fixed inset-0 z-[100] bg-gradient-to-br from-rose-950 via-rose-900 to-gray-950 text-white flex flex-col items-center justify-center p-6 animate-in fade-in duration-300"
        >
          <div className="w-24 h-24 rounded-3xl overflow-hidden border-2 border-amber-400 shadow-2xl mb-4 animate-pulse">
            <img
              src="/assets/aistudio/SAVE_________________1199c6ee.jpg"
              alt="شعار متجر الوقزة"
              className="w-full h-full object-cover"
            />
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">متجر الوقزة</h1>
          <p className="text-xs sm:text-sm text-amber-300 font-bold mt-1">
            «اخترها… ونحن نوصلها!»
          </p>
        </div>
      )}

      {/* Offline Indicator Banner */}
      {isOffline && (
        <div className="bg-amber-500 text-gray-950 text-xs font-bold py-1.5 px-4 text-center flex items-center justify-center gap-2 z-50">
          <WifiOff className="w-3.5 h-3.5" />
          <span>أنت غير متصل بالإنترنت حالياً — يتم عرض البيانات المخزنة مؤقتاً</span>
        </div>
      )}

      {/* Toast popup */}
      {toastMessage && (
        <div className="fixed top-16 md:top-20 left-1/2 -translate-x-1/2 z-50 max-w-[92vw] text-center bg-gray-900/95 text-white text-xs font-bold py-2.5 px-5 rounded-2xl shadow-2xl backdrop-blur-md border border-gray-700 animate-in fade-in slide-in-from-top-4 duration-300 pointer-events-none">
          {toastMessage}
        </div>
      )}

      {/* Top Navbar */}
      <Navbar
        currentTab={currentTab}
        setCurrentTab={navigateTab}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        onOpenNotifications={() => setNotificationsOpen(true)}
        onOpenAuth={() => setAuthModalOpen(true)}
        unreadNotificationsCount={unreadCount}
        storeSettings={storeSettings}
        products={products}
        categories={categories}
        onSelectProduct={handleSelectProduct}
        onSelectCategory={handleSelectCategory}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-2.5 sm:px-6 pt-3 sm:pt-6 pb-24 md:pb-10">
        {currentTab === 'home' && (
          <HomePage
            products={products}
            categories={categories}
            banners={banners}
            storeSettings={storeSettings}
            onSelectProduct={handleSelectProduct}
            onSelectCategory={handleSelectCategory}
            onSelectBrand={handleSelectBrand}
            onRefreshData={() => setRefreshTick((t) => t + 1)}
            setCurrentTab={navigateTab}
          />
        )}

        {currentTab === 'categories' && (
          <CategoriesPage
            categories={categories}
            products={products}
            onSelectCategory={handleSelectCategory}
            setCurrentTab={navigateTab}
          />
        )}

        {currentTab === 'products' && (
          <ProductsPage
            products={products}
            categories={categories}
            selectedCategoryId={selectedCategoryId}
            onSelectCategory={setSelectedCategoryId}
            selectedBrand={selectedBrand}
            onSelectBrand={setSelectedBrand}
            onSelectProduct={handleSelectProduct}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            setCurrentTab={navigateTab}
          />
        )}

        {currentTab === 'product_detail' &&
          (selectedProduct ? (
            <ProductDetailPage
              product={selectedProduct}
              allProducts={products}
              onSelectProduct={handleSelectProduct}
              setCurrentTab={navigateTab}
              onOpenAuth={() => setAuthModalOpen(true)}
            />
          ) : (
            <div className="max-w-md mx-auto py-16 text-center space-y-4">
              <h2 className="text-lg font-bold text-gray-900">لم يتم تحديد منتج للعرض</h2>
              <button
                type="button"
                onClick={() => navigateTab('products')}
                className="bg-rose-800 hover:bg-rose-900 text-white text-xs font-bold px-6 py-2.5 rounded-xl cursor-pointer"
              >
                تصفح المنتجات
              </button>
            </div>
          ))}

        {currentTab === 'request_link' && (
          <RequestProductPage
            setCurrentTab={navigateTab}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        )}

        {currentTab === 'cart' && (
          <CartPage
            setCurrentTab={navigateTab}
            allProducts={products}
            onSelectProduct={handleSelectProduct}
          />
        )}

        {currentTab === 'checkout' && (
          <CheckoutPage
            setCurrentTab={navigateTab}
            onOrderSuccess={handleOrderSuccess}
            onOpenAuth={() => setAuthModalOpen(true)}
            deliveryZones={deliveryZones}
            storeSettings={storeSettings}
          />
        )}

        {currentTab === 'order_success' && (
          <OrderSuccessPage
            order={recentOrder}
            setCurrentTab={navigateTab}
            storeSettings={storeSettings}
          />
        )}

        {currentTab === 'my_orders' && (
          <MyOrdersPage
            setCurrentTab={navigateTab}
            onOpenAuth={() => setAuthModalOpen(true)}
            storeSettings={storeSettings}
          />
        )}

        {currentTab === 'my_requests' && (
          <MyRequestsPage
            setCurrentTab={navigateTab}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        )}

        {currentTab === 'favorites' && (
          <FavoritesPage
            products={products}
            onSelectProduct={handleSelectProduct}
            setCurrentTab={navigateTab}
          />
        )}

        {currentTab === 'account' && (
          <AccountPage
            setCurrentTab={navigateTab}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        )}

        {currentTab === HIDDEN_SUPER_ADMIN_ROUTE && (
          <SuperAdminGatePage
            onSuccess={() => navigateTab('admin')}
            onCancel={() => navigateTab('home')}
          />
        )}

        {currentTab === 'admin' &&
          (authLoading || superAdminLoading ? (
            <div className="py-20 text-center text-xs font-bold text-gray-500">
              جارٍ التحقق من صلاحيات الوصول...
            </div>
          ) : isAdmin ? (
            <AdminDashboard
              setCurrentTab={navigateTab}
              onRefreshData={() => setRefreshTick((t) => t + 1)}
            />
          ) : null)}

        {currentTab === 'exchange_policy' && (
          <ExchangePolicyPage setCurrentTab={navigateTab} storeSettings={storeSettings} />
        )}

        {currentTab === 'privacy_policy' && (
          <PrivacyPolicyPage setCurrentTab={navigateTab} storeSettings={storeSettings} />
        )}

        {currentTab === 'terms' && (
          <TermsPage setCurrentTab={navigateTab} storeSettings={storeSettings} />
        )}

        {currentTab === 'contact' && (
          <ContactPage setCurrentTab={navigateTab} storeSettings={storeSettings} />
        )}

        {currentTab === 'about' && (
          <AboutPage setCurrentTab={navigateTab} storeSettings={storeSettings} />
        )}

        {currentTab === 'faq' && (
          <FaqPage setCurrentTab={navigateTab} storeSettings={storeSettings} />
        )}

        {currentTab === 'settings' && (
          <UserSettingsPage setCurrentTab={navigateTab} storeSettings={storeSettings} />
        )}

        {currentTab === 'notifications' && (
          <NotificationsPage
            notifications={notifications}
            onMarkAllRead={handleMarkAllNotificationsRead}
            onMarkRead={handleMarkNotificationRead}
            onDeleteNotification={handleDeleteNotification}
            onSelectNotification={handleSelectNotification}
          />
        )}
      </main>

      {/* Footer */}
      <Footer
        setCurrentTab={navigateTab}
        storeSettings={storeSettings}
        onSecretPortalTrigger={() => navigateTab(HIDDEN_SUPER_ADMIN_ROUTE)}
      />

      {/* Mobile Bottom Navigation Dock */}
      <BottomNav currentTab={currentTab} setCurrentTab={navigateTab} />

      {/* Auth Modal */}
      <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />

      {/* Notifications Drawer */}
      <NotificationDrawer
        isOpen={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        notifications={notifications}
        onMarkAllRead={handleMarkAllNotificationsRead}
        onMarkRead={handleMarkNotificationRead}
        onDeleteNotification={handleDeleteNotification}
        onOpenAllNotificationsPage={() => {
          setNotificationsOpen(false);
          navigateTab('notifications');
        }}
        onSelectNotification={handleSelectNotification}
      />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <CartProvider>
          <StoreContent />
        </CartProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
