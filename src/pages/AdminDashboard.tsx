import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  ShieldCheck,
  Package,
  Layers,
  ShoppingBag,
  Link2,
  Image as ImageIcon,
  Settings,
  TrendingUp,
  Plus,
  Trash2,
  Edit2,
  ExternalLink,
  Search,
  RefreshCw,
  Save,
  DollarSign,
  Sparkles,
  Database,
  MessageCircle,
  Phone,
  Menu,
  X,
  Eye,
  Sliders,
  ChevronRight,
  Users,
  MapPin,
  Ticket,
  Bell,
  Shield,
  Printer,
  CheckCircle2,
  XCircle,
  LayoutTemplate,
  CreditCard,
  KeyRound,
  Clock,
  LogOut,
  AlertTriangle,
  Star,
  Truck,
  RotateCcw,
  Download,
  Upload,
} from 'lucide-react';
import {
  collection,
  getDocs,
  doc,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  setDoc,
} from 'firebase/firestore';
import {
  db,
  logFirestoreError,
  getFriendlyFirestoreErrorMessage,
  OperationType,
  ADMIN_EMAIL,
  PRIMARY_SUPER_ADMIN_EMAIL,
} from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import {
  Product,
  Category,
  Order,
  ProductRequest,
  Banner,
  StoreSettings,
  OrderStatus,
  ProductRequestStatus,
  UserProfile,
  DeliveryZone,
  Coupon,
  NotificationItem,
  ContactMessage,
  StaffMember,
  AdminMember,
  StaffPermission,
  ProductSpecification,
  ProductReview,
} from '../types';
import { checkAndSeedInitialData, INITIAL_SETTINGS } from '../lib/seedData';
import { SmartImage } from '../components/common/SmartImage';
import { ImageUploader } from '../components/common/ImageUploader';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { OrderInvoiceModal } from '../components/common/OrderInvoiceModal';
import { AdminReportsView } from '../components/admin/AdminReportsView';
import {
  AdminCustomersTab,
  AdminZonesTab,
  AdminCouponsTab,
  AdminNotificationsTab,
  AdminStaffTab,
} from '../components/admin/AdminOperationsTabs';
import { AdminSecurityTab } from '../components/admin/AdminSecurityTab';

interface AdminDashboardProps {
  setCurrentTab: (tab: string) => void;
  onRefreshData: () => void;
}

type AdminSubTab =
  | 'overview'
  | 'orders'
  | 'requests'
  | 'products'
  | 'categories'
  | 'reviews'
  | 'customers'
  | 'zones'
  | 'coupons'
  | 'notifications'
  | 'banners'
  | 'staff'
  | 'settings'
  | 'security'
  | 'seed';

const ORDER_STATUS_AR: Record<string, string> = {
  new: 'جديد',
  under_review: 'قيد المراجعة',
  confirmed: 'تم تأكيد طلبك',
  processing: 'قيد التجهيز والتغليف',
  shipped: 'خرج طلبك للتوصيل',
  delivered: 'تم تسليم الطلب بنجاح',
  cancelled: 'تم إلغاء الطلب',
};

const REQ_STATUS_AR: Record<string, string> = {
  new: 'جديد',
  under_review: 'قيد المراجعة',
  price_quoted: 'تم تحديد عرض السعر',
  waiting_approval: 'بانتظار موافقة العميل',
  customer_approved: 'وافق العميل',
  sourcing: 'جارٍ التوفير والشراء',
  completed: 'مكتمل',
  unavailable: 'غير متوفر حالياً',
  cancelled: 'ملغي',
};

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  setCurrentTab,
  onRefreshData,
}) => {
  const {
    currentUser,
    isAdmin,
    isSuperAdmin,
    isPrimarySuperAdmin,
    isFirebaseAdminLinked,
    isStaff,
    staffRecord,
    hasPermission,
    remainingIdleSeconds,
    linkAdminGoogleAccount,
    logoutSuperAdminSession,
    logout,
  } = useAuth();
  const { showToast } = useCart();

  const [cloudLinkLoading, setCloudLinkLoading] = useState(false);
  const [backupLoading, setBackupLoading] = useState(false);
  const [restoreLoading, setRestoreLoading] = useState(false);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  const [activeSubTab, setActiveSubTab] = useState<AdminSubTab>('overview');
  const [isAdminMenuOpen, setIsAdminMenuOpen] = useState(false);

  // Admin datasets
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [requests, setRequests] = useState<ProductRequest[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(INITIAL_SETTINGS);
  const [customers, setCustomers] = useState<UserProfile[]>([]);
  const [contactMessages, setContactMessages] = useState<ContactMessage[]>([]);
  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [adminList, setAdminList] = useState<AdminMember[]>([]);
  const [prefillStaffUser, setPrefillStaffUser] = useState<UserProfile | null>(null);
  const [rbacTargetSubTab, setRbacTargetSubTab] = useState<'admins' | 'staff'>('admins');

  const [loading, setLoading] = useState(true);

  // Filters
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [productSearch, setProductSearch] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState<string>('all');
  const [productStockFilter, setProductStockFilter] = useState<string>('all');
  const [requestStatusFilter, setRequestStatusFilter] = useState<string>('all');

  // Modals & selected details
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isAddProductOpen, setIsAddProductOpen] = useState(false);
  const [selectedOrderDetails, setSelectedOrderDetails] = useState<Order | null>(null);
  const [orderAdminNotesDraft, setOrderAdminNotesDraft] = useState('');
  const [orderTrackingDraft, setOrderTrackingDraft] = useState('');
  const [orderShippingCoDraft, setOrderShippingCoDraft] = useState('');
  const [orderEtaDraft, setOrderEtaDraft] = useState('');
  const [orderReturnStatusDraft, setOrderReturnStatusDraft] = useState<
    'none' | 'requested' | 'approved' | 'rejected' | 'refunded'
  >('none');
  const [orderRefundNotesDraft, setOrderRefundNotesDraft] = useState('');
  const [allReviews, setAllReviews] = useState<
    (ProductReview & { productId: string; productName: string })[]
  >([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [savingProduct, setSavingProduct] = useState(false);
  const [savingCategory, setSavingCategory] = useState(false);
  const [savingBanner, setSavingBanner] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  const categoryFormRef = useRef<HTMLFormElement | null>(null);
  const bannerFormRef = useRef<HTMLFormElement | null>(null);

  // Confirm modal
  const [confirmState, setConfirmState] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => Promise<void> | void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });

  const openConfirm = (
    title: string,
    message: string,
    action: () => Promise<void> | void
  ) => {
    setConfirmState({
      isOpen: true,
      title,
      message,
      onConfirm: async () => {
        setConfirmState((prev) => ({ ...prev, isOpen: false }));
        await action();
      },
    });
  };

  // Product form
  const [productForm, setProductForm] = useState({
    name: '',
    description: '',
    price: 0,
    originalPrice: 0,
    costPrice: 0,
    discountPercentage: 0,
    categoryId: '',
    categoryName: '',
    brand: '',
    sellerName: '',
    sku: '',
    images: '',
    inStock: true,
    stockCount: 10,
    featured: false,
    bestSeller: false,
    latest: true,
    colors: '',
    sizes: '',
    specifications: [] as ProductSpecification[],
  });

  // Category form (Add + Edit)
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [catName, setCatName] = useState('');
  const [catImage, setCatImage] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catOrder, setCatOrder] = useState(1);

  // Banner form (Add + Edit)
  const [editingBanner, setEditingBanner] = useState<Banner | null>(null);
  const [bannerForm, setBannerForm] = useState({
    title: '',
    subtitle: '',
    imageUrl: '',
    badge: 'عرض خاص',
    linkType: 'category' as 'category' | 'product' | 'request_link' | 'external',
    targetId: '',
    order: 1,
    active: true,
  });

  // Quote form state for external requests
  const [selectedRequestForQuote, setSelectedRequestForQuote] =
    useState<ProductRequest | null>(null);
  const [quotePrice, setQuotePrice] = useState<number>(0);
  const [quoteShipping, setQuoteShipping] = useState<number>(3);
  const [quoteDays, setQuoteDays] = useState('3 إلى 7 أيام عمل');
  const [quoteNotes, setQuoteNotes] = useState('');

  const tabPermissions: { key: AdminSubTab; label: string; allowed: boolean; icon: any; badge?: string }[] = [
    {
      key: 'overview',
      label: 'التقارير والإحصائيات',
      allowed: isSuperAdmin || hasPermission('view_reports'),
      icon: TrendingUp,
    },
    {
      key: 'orders',
      label: 'الطلبات',
      allowed: hasPermission('manage_orders'),
      icon: ShoppingBag,
      badge: orders.filter((o) => o.status === 'new').length
        ? `${orders.filter((o) => o.status === 'new').length} جديد`
        : undefined,
    },
    {
      key: 'requests',
      label: 'توفير الروابط',
      allowed: hasPermission('manage_requests'),
      icon: Link2,
      badge: requests.filter((r) => r.status === 'new' || r.status === 'under_review').length
        ? `${requests.filter((r) => r.status === 'new' || r.status === 'under_review').length}`
        : undefined,
    },
    {
      key: 'products',
      label: `المنتجات (${products.length})`,
      allowed: hasPermission('manage_products'),
      icon: Package,
    },
    {
      key: 'categories',
      label: `الأقسام (${categories.length})`,
      allowed: hasPermission('manage_categories'),
      icon: Layers,
    },
    {
      key: 'reviews',
      label: 'تقييمات العملاء',
      allowed: isSuperAdmin || hasPermission('manage_products'),
      icon: Star,
    },
    {
      key: 'customers',
      label: `العملاء والرسائل`,
      allowed: hasPermission('manage_customers'),
      icon: Users,
      badge: contactMessages.filter((m) => m.status === 'new').length
        ? `${contactMessages.filter((m) => m.status === 'new').length}`
        : undefined,
    },
    {
      key: 'zones',
      label: 'مناطق التوصيل',
      allowed: hasPermission('manage_zones'),
      icon: MapPin,
    },
    {
      key: 'coupons',
      label: 'الكوبونات',
      allowed: hasPermission('manage_coupons'),
      icon: Ticket,
    },
    {
      key: 'notifications',
      label: 'الإشعارات',
      allowed: hasPermission('manage_notifications'),
      icon: Bell,
    },
    {
      key: 'banners',
      label: 'البنرات والواجهة',
      allowed: hasPermission('manage_banners'),
      icon: ImageIcon,
    },
    {
      key: 'staff',
      label: 'المسؤولون والموظفون',
      allowed: isSuperAdmin,
      icon: Shield,
    },
    {
      key: 'settings',
      label: 'إعدادات المتجر',
      allowed: hasPermission('manage_settings'),
      icon: Settings,
    },
    {
      key: 'security',
      label: 'الأمان والرمز السري',
      allowed: isSuperAdmin,
      icon: KeyRound,
    },
    {
      key: 'seed',
      label: 'البيانات والنسخ الاحتياطي',
      allowed: isSuperAdmin,
      icon: Database,
    },
  ];

  // Auto-select first permitted tab for limited staff members
  useEffect(() => {
    if (!isAdmin) return;
    const currentTabDef = tabPermissions.find((t) => t.key === activeSubTab);
    if (!currentTabDef?.allowed) {
      const firstAllowed = tabPermissions.find((t) => t.allowed);
      if (firstAllowed) {
        setActiveSubTab(firstAllowed.key);
      }
    }
  }, [isAdmin, isSuperAdmin, staffRecord]);

  const fetchAllAdminData = useCallback(async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      // Public collections
      const [prodSnap, catSnap, bannerSnap, zoneSnap, settingsSnap] = await Promise.all([
        getDocs(collection(db, 'products')),
        getDocs(collection(db, 'categories')),
        getDocs(collection(db, 'banners')),
        getDocs(collection(db, 'delivery_zones')),
        getDoc(doc(db, 'store_settings', 'main')),
      ]);

      const prodList: Product[] = [];
      prodSnap.forEach((d) => prodList.push({ id: d.id, ...d.data() } as Product));
      setProducts(prodList);

      const catList: Category[] = [];
      catSnap.forEach((d) => catList.push({ id: d.id, ...d.data() } as Category));
      catList.sort((a, b) => (a.order || 0) - (b.order || 0));
      setCategories(catList);

      const bannerList: Banner[] = [];
      bannerSnap.forEach((d) => bannerList.push({ id: d.id, ...d.data() } as Banner));
      bannerList.sort((a, b) => (a.order || 0) - (b.order || 0));
      setBanners(bannerList);

      const zoneList: DeliveryZone[] = [];
      zoneSnap.forEach((d) => zoneList.push({ id: d.id, ...d.data() } as DeliveryZone));
      zoneList.sort((a, b) => (a.order || 0) - (b.order || 0));
      setZones(zoneList);

      if (settingsSnap.exists()) {
        const rawData = settingsSnap.data() as Partial<StoreSettings>;
        const needsLegacyEmailMigration =
          !rawData.email || rawData.email.trim().toLowerCase() === 'alwaqzastoreapp@gmail.com';
        const merged = {
          ...INITIAL_SETTINGS,
          ...rawData,
          phone: rawData.phone || INITIAL_SETTINGS.phone,
          whatsapp: rawData.whatsapp || INITIAL_SETTINGS.whatsapp,
          email: needsLegacyEmailMigration ? INITIAL_SETTINGS.email : rawData.email,
        } as StoreSettings;
        setSettings(merged);
        if (
          needsLegacyEmailMigration &&
          (isFirebaseAdminLinked || (isStaff && hasPermission('manage_settings')))
        ) {
          updateDoc(doc(db, 'store_settings', 'main'), { email: INITIAL_SETTINGS.email }).catch(
            () => {}
          );
        }
      } else {
        setSettings(INITIAL_SETTINGS);
      }

      const canReadCloudProtected = isSuperAdmin || isAdmin || isFirebaseAdminLinked || isStaff;

      // Permission-scoped collections (require linked Firebase Admin or active Staff auth)
      if (canReadCloudProtected && (isSuperAdmin || hasPermission('manage_orders') || hasPermission('view_reports'))) {
        try {
          const orderSnap = await getDocs(collection(db, 'orders'));
          const orderList: Order[] = [];
          orderSnap.forEach((d) => orderList.push({ id: d.id, ...d.data() } as Order));
          orderList.sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
          setOrders(orderList);
        } catch (err) {
          console.warn('Orders read skipped:', err);
        }
      }

      if (canReadCloudProtected && (isSuperAdmin || hasPermission('manage_requests'))) {
        try {
          const reqSnap = await getDocs(collection(db, 'product_requests'));
          const reqList: ProductRequest[] = [];
          reqSnap.forEach((d) => reqList.push({ id: d.id, ...d.data() } as ProductRequest));
          reqList.sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
          setRequests(reqList);
        } catch (err) {
          console.warn('Requests read skipped:', err);
        }
      }

      if (canReadCloudProtected && (isSuperAdmin || hasPermission('manage_customers'))) {
        try {
          const [usersSnap, msgSnap] = await Promise.all([
            getDocs(collection(db, 'users')),
            getDocs(collection(db, 'contact_messages')),
          ]);
          const uList: UserProfile[] = [];
          usersSnap.forEach((d) => uList.push(d.data() as UserProfile));
          setCustomers(uList);

          const mList: ContactMessage[] = [];
          msgSnap.forEach((d) => mList.push({ id: d.id, ...d.data() } as ContactMessage));
          mList.sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
          setContactMessages(mList);
        } catch (err) {
          console.warn('Customers/messages read skipped:', err);
        }
      }

      if (canReadCloudProtected && (isSuperAdmin || hasPermission('manage_coupons'))) {
        try {
          const couponSnap = await getDocs(collection(db, 'coupons'));
          const cList: Coupon[] = [];
          couponSnap.forEach((d) => cList.push({ id: d.id, ...d.data() } as Coupon));
          setCoupons(cList);
        } catch (err) {
          console.warn('Coupons read skipped:', err);
        }
      }

      if (canReadCloudProtected && (isSuperAdmin || hasPermission('manage_notifications'))) {
        try {
          const notifSnap = await getDocs(collection(db, 'notifications'));
          const nList: NotificationItem[] = [];
          notifSnap.forEach((d) =>
            nList.push({ id: d.id, ...d.data(), date: d.data().createdAt || '', read: true } as NotificationItem)
          );
          nList.sort(
            (a, b) =>
              new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
          );
          setNotifications(nList);
        } catch (err) {
          console.warn('Notifications read skipped:', err);
        }
      }

      if (canReadCloudProtected && isSuperAdmin) {
        try {
          const [staffSnap, adminsSnap] = await Promise.all([
            getDocs(collection(db, 'staff')),
            getDocs(collection(db, 'admins')),
          ]);
          const sList: StaffMember[] = [];
          staffSnap.forEach((d) => sList.push({ id: d.id, ...d.data() } as StaffMember));
          setStaffList(sList);

          const aList: AdminMember[] = [];
          adminsSnap.forEach((d) => aList.push({ id: d.id, ...d.data() } as AdminMember));
          setAdminList(aList);
        } catch (err) {
          console.warn('Staff/Admins read skipped:', err);
        }
      }
    } catch (err) {
      console.error('Admin data fetch error:', err);
      showToast('تعذر تحميل بعض بيانات الإدارة.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, isSuperAdmin, isFirebaseAdminLinked, isStaff]);

  useEffect(() => {
    if (isAdmin) {
      fetchAllAdminData();
    } else {
      setLoading(false);
      setCurrentTab('home');
    }
  }, [isAdmin, fetchAllAdminData, setCurrentTab]);

  const fetchAllProductReviews = useCallback(async (prodList: Product[]) => {
    if (!prodList.length) {
      setAllReviews([]);
      return;
    }
    setReviewsLoading(true);
    try {
      const collected: (ProductReview & { productId: string; productName: string })[] = [];
      await Promise.all(
        prodList.map(async (prod) => {
          try {
            const snap = await getDocs(collection(db, 'products', prod.id, 'reviews'));
            snap.forEach((d) => {
              collected.push({
                id: d.id,
                ...(d.data() as Omit<ProductReview, 'id'>),
                productId: prod.id,
                productName: prod.name,
              });
            });
          } catch {
            // skip individual product error
          }
        })
      );
      collected.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setAllReviews(collected);
    } finally {
      setReviewsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeSubTab === 'reviews' && products.length > 0) {
      fetchAllProductReviews(products);
    }
  }, [activeSubTab, products, fetchAllProductReviews]);

  // Helper: Send automatic customer notification
  const sendCustomerNotification = async (
    targetUserId: string,
    title: string,
    message: string,
    type: 'order' | 'request',
    link: string
  ) => {
    if (!targetUserId) return;
    try {
      await addDoc(collection(db, 'notifications'), {
        title,
        message,
        type,
        targetUserId,
        link,
        createdAt: new Date().toISOString(),
        createdBy: currentUser?.email || ADMIN_EMAIL,
      });
    } catch {
      // non-blocking
    }
  };

  // ==================== Products Handlers ====================
  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingProduct) return;

    const trimmedName = productForm.name.trim();
    const numericPrice = Number(productForm.price);
    const numericStock = Math.max(0, Number(productForm.stockCount) || 0);

    if (!trimmedName) {
      showToast('يرجى إدخال اسم المنتج.');
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      showToast('يرجى إدخال سعر بيع صحيح للمنتج.');
      return;
    }
    if (!productForm.categoryId) {
      showToast('يرجى اختيار قسم للمنتج أو إضافة قسم جديد أولاً.');
      return;
    }

    setSavingProduct(true);
    try {
      const imagesArr = productForm.images
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const colorsArr = productForm.colors
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const sizesArr = productForm.sizes
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const specsArr = productForm.specifications
        .map((s) => ({ label: s.label.trim(), value: s.value.trim() }))
        .filter((s) => s.label && s.value);

      const selectedCat = categories.find((c) => c.id === productForm.categoryId);

      const payload: Record<string, any> = {
        name: trimmedName,
        description: productForm.description.trim(),
        price: numericPrice,
        originalPrice: Number(productForm.originalPrice) || numericPrice,
        costPrice: Math.max(0, Number(productForm.costPrice) || 0),
        discountPercentage: Math.max(0, Math.min(100, Number(productForm.discountPercentage) || 0)),
        categoryId: productForm.categoryId,
        categoryName: selectedCat?.name || productForm.categoryName || 'عام',
        images:
          imagesArr.length > 0
            ? imagesArr
            : ['https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800'],
        inStock: productForm.inStock && numericStock > 0,
        stockCount: numericStock,
        salesCount: editingProduct?.salesCount || 0,
        featured: productForm.featured,
        bestSeller: productForm.bestSeller,
        latest: productForm.latest,
        colors: colorsArr,
        sizes: sizesArr,
        specifications: specsArr,
        createdAt: editingProduct ? editingProduct.createdAt : new Date().toISOString(),
      };

      if (productForm.brand.trim()) payload.brand = productForm.brand.trim();
      if (productForm.sellerName.trim()) payload.sellerName = productForm.sellerName.trim();
      if (productForm.sku.trim()) payload.sku = productForm.sku.trim();

      if (JSON.stringify(payload).length > 850_000) {
        showToast('حجم الصور المرفوعة كبير جداً. يرجى تقليل عدد الصور أو اختيار صور أصغر.');
        return;
      }

      if (editingProduct) {
        await updateDoc(doc(db, 'products', editingProduct.id), payload);
        showToast('تم تحديث بيانات المنتج بنجاح!');
      } else {
        await addDoc(collection(db, 'products'), payload);
        showToast('تمت إضافة المنتج الجديد بنجاح!');
      }

      setIsAddProductOpen(false);
      setEditingProduct(null);
      fetchAllAdminData();
      onRefreshData();
    } catch (err) {
      logFirestoreError(err, OperationType.WRITE, 'products');
      showToast(getFriendlyFirestoreErrorMessage(err, isFirebaseAdminLinked));
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = (productId: string, productName: string) => {
    openConfirm(
      'حذف المنتج نهائياً',
      `هل أنت متأكد من حذف «${productName}» نهائياً من متجر الوقزة؟`,
      async () => {
        try {
          await deleteDoc(doc(db, 'products', productId));
          showToast('تم حذف المنتج بنجاح.');
          fetchAllAdminData();
          onRefreshData();
        } catch (err) {
          logFirestoreError(err, OperationType.DELETE, `products/${productId}`);
          showToast(getFriendlyFirestoreErrorMessage(err, isFirebaseAdminLinked));
        }
      }
    );
  };

  const handleToggleProductStock = async (product: Product) => {
    const updatedStatus = !product.inStock;
    const nextStockCount =
      updatedStatus && (product.stockCount ?? 0) === 0 ? 1 : product.stockCount ?? 0;
    try {
      await updateDoc(doc(db, 'products', product.id), {
        inStock: updatedStatus,
        stockCount: nextStockCount,
      });
      setProducts((prev) =>
        prev.map((p) =>
          p.id === product.id ? { ...p, inStock: updatedStatus, stockCount: nextStockCount } : p
        )
      );
      showToast(`تم ${updatedStatus ? 'تفعيل توفر' : 'تعيين نفاد مخزون'} المنتج بنجاح.`);
      onRefreshData();
    } catch (err) {
      logFirestoreError(err, OperationType.UPDATE, `products/${product.id}`);
      showToast(getFriendlyFirestoreErrorMessage(err, isFirebaseAdminLinked));
    }
  };

  const handleAdjustStockCount = async (
    productId: string,
    currentCount: number,
    delta: number
  ) => {
    const newCount = Math.max(0, currentCount + delta);
    try {
      await updateDoc(doc(db, 'products', productId), {
        stockCount: newCount,
        inStock: newCount > 0,
      });
      setProducts((prev) =>
        prev.map((p) =>
          p.id === productId ? { ...p, stockCount: newCount, inStock: newCount > 0 } : p
        )
      );
      showToast(`تم تحديث رصيد المخزون إلى ${newCount} قطعة.`);
      onRefreshData();
    } catch (err) {
      logFirestoreError(err, OperationType.UPDATE, `products/${productId}`);
      showToast(getFriendlyFirestoreErrorMessage(err, isFirebaseAdminLinked));
    }
  };

  const handleToggleBadge = async (
    productId: string,
    field: 'featured' | 'bestSeller' | 'latest',
    currentValue?: boolean
  ) => {
    try {
      await updateDoc(doc(db, 'products', productId), { [field]: !currentValue });
      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, [field]: !currentValue } : p))
      );
      showToast('تم تحديث الشارة التسويقية للمنتج.');
      onRefreshData();
    } catch (err) {
      logFirestoreError(err, OperationType.UPDATE, `products/${productId}`);
      showToast(getFriendlyFirestoreErrorMessage(err, isFirebaseAdminLinked));
    }
  };

  // ==================== Categories Handlers ====================
  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingCategory) return;
    if (!catName.trim()) {
      showToast('يرجى إدخال اسم القسم.');
      return;
    }
    setSavingCategory(true);
    try {
      const payload = {
        name: catName.trim(),
        description: catDesc.trim(),
        image:
          catImage.trim() ||
          'https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=600',
        order: Number(catOrder) || categories.length + 1,
        active: editingCategory ? editingCategory.active : true,
      };
      if (editingCategory) {
        await updateDoc(doc(db, 'categories', editingCategory.id), payload);
        showToast('تم تحديث بيانات القسم بنجاح!');
      } else {
        await addDoc(collection(db, 'categories'), payload);
        showToast('تمت إضافة القسم الجديد بنجاح!');
      }
      setEditingCategory(null);
      setCatName('');
      setCatDesc('');
      setCatImage('');
      setCatOrder(categories.length + 2);
      fetchAllAdminData();
      onRefreshData();
    } catch (err) {
      logFirestoreError(err, OperationType.WRITE, 'categories');
      showToast(getFriendlyFirestoreErrorMessage(err, isFirebaseAdminLinked));
    } finally {
      setSavingCategory(false);
    }
  };

  const handleDeleteCategory = (cat: Category) => {
    openConfirm(
      'حذف القسم',
      `هل أنت متأكد من حذف قسم «${cat.name}»؟ لن يتم حذف منتجاته تلقائياً.`,
      async () => {
        try {
          await deleteDoc(doc(db, 'categories', cat.id));
          showToast('تم حذف القسم.');
          fetchAllAdminData();
          onRefreshData();
        } catch (err) {
          logFirestoreError(err, OperationType.DELETE, `categories/${cat.id}`);
          showToast(getFriendlyFirestoreErrorMessage(err, isFirebaseAdminLinked));
        }
      }
    );
  };

  // ==================== Orders Handlers (with atomic stock updates + notifications) ====================
  const adjustOrderInventory = async (order: Order, mode: 'deduct' | 'restore') => {
    for (const item of order.items || []) {
      if (!item.productId || item.productId.startsWith('init-prod-')) continue;
      try {
        const pRef = doc(db, 'products', item.productId);
        const pSnap = await getDoc(pRef);
        if (!pSnap.exists()) continue;
        const pData = pSnap.data() as Product;
        const currentStock = Number(pData.stockCount) || 0;
        const currentSales = Number(pData.salesCount) || 0;
        const qty = Number(item.quantity) || 0;

        const nextStock =
          mode === 'deduct' ? Math.max(0, currentStock - qty) : currentStock + qty;
        const nextSales =
          mode === 'deduct' ? currentSales + qty : Math.max(0, currentSales - qty);

        await updateDoc(pRef, {
          stockCount: nextStock,
          inStock: nextStock > 0,
          salesCount: nextSales,
        });
      } catch (err) {
        console.warn('Inventory adjustment skipped for item:', item.productId, err);
      }
    }
  };

  const handleUpdateOrderStatus = async (order: Order, nextStatus: OrderStatus) => {
    try {
      const needsDeduct =
        !order.stockDeducted &&
        ['confirmed', 'processing', 'shipped', 'delivered'].includes(nextStatus);
      const needsRestore = order.stockDeducted === true && nextStatus === 'cancelled';

      if (needsDeduct) {
        await adjustOrderInventory(order, 'deduct');
      } else if (needsRestore) {
        await adjustOrderInventory(order, 'restore');
      }

      const updatePayload: Record<string, any> = {
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      };
      if (needsDeduct) updatePayload.stockDeducted = true;
      if (needsRestore) updatePayload.stockDeducted = false;

      await updateDoc(doc(db, 'orders', order.id), updatePayload);
      setOrders((prev) =>
        prev.map((o) => (o.id === order.id ? { ...o, ...updatePayload } : o))
      );
      if (selectedOrderDetails?.id === order.id) {
        setSelectedOrderDetails((prev) => (prev ? { ...prev, ...updatePayload } : null));
      }

      await sendCustomerNotification(
        order.userId,
        `تحديث حالة الطلب ${order.orderNumber}`,
        `أصبحت حالة طلبك الآن: ${ORDER_STATUS_AR[nextStatus] || nextStatus}`,
        'order',
        'my_orders'
      );

      showToast(`تم تغيير حالة الطلب إلى «${ORDER_STATUS_AR[nextStatus] || nextStatus}».`);
      onRefreshData();
    } catch (err) {
      logFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
      showToast(getFriendlyFirestoreErrorMessage(err, isFirebaseAdminLinked));
    }
  };

  const handleUpdateOrderMeta = async (
    order: Order,
    updates: {
      paymentStatus?: 'pending' | 'paid' | 'cod';
      adminNotes?: string;
      trackingNumber?: string;
      shippingCompany?: string;
      estimatedDeliveryDate?: string;
      returnStatus?: 'none' | 'requested' | 'approved' | 'rejected' | 'refunded';
      refundNotes?: string;
    }
  ) => {
    try {
      const payload = { ...updates, updatedAt: new Date().toISOString() };
      await updateDoc(doc(db, 'orders', order.id), payload);
      setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, ...payload } : o)));
      setSelectedOrderDetails((prev) =>
        prev && prev.id === order.id ? { ...prev, ...payload } : prev
      );
      if (updates.trackingNumber && updates.trackingNumber !== order.trackingNumber) {
        await sendCustomerNotification(
          order.userId,
          `بيانات تتبع الطلب ${order.orderNumber}`,
          `تم تحديث رقم تتبع الشحنة (${updates.trackingNumber})${
            updates.shippingCompany ? ` عبر ${updates.shippingCompany}` : ''
          }.`,
          'order',
          'my_orders'
        );
      } else if (updates.returnStatus && updates.returnStatus !== order.returnStatus) {
        await sendCustomerNotification(
          order.userId,
          `تحديث طلب الإرجاع للطلب ${order.orderNumber}`,
          `تم تحديث حالة طلب الإرجاع الخاص بك إلى: ${
            updates.returnStatus === 'approved'
              ? 'مقبول'
              : updates.returnStatus === 'refunded'
              ? 'تم الاسترداد'
              : updates.returnStatus === 'rejected'
              ? 'مرفوض'
              : 'قيد المراجعة'
          }`,
          'order',
          'my_orders'
        );
      }
      showToast('تم حفظ تحديثات الطلب.');
    } catch (err) {
      logFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
      showToast(getFriendlyFirestoreErrorMessage(err, isFirebaseAdminLinked));
    }
  };

  // ==================== Requests Handlers ====================
  const handleSubmitQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRequestForQuote) return;
    try {
      const payload = {
        quotedPrice: Number(quotePrice),
        quotedShipping: Number(quoteShipping),
        estimatedDays: quoteDays,
        adminNotes: quoteNotes,
        status: 'price_quoted' as const,
        updatedAt: new Date().toISOString(),
      };

      await updateDoc(doc(db, 'product_requests', selectedRequestForQuote.id), payload);
      await sendCustomerNotification(
        selectedRequestForQuote.userId,
        'عرض سعر جاهز لطلب التوفير الخاص بك',
        `تم تسعير منتج "${selectedRequestForQuote.productName || 'الرابط الخارجي'}" بإجمالي $${
          Number(quotePrice) + Number(quoteShipping)
        }. يمكنك المراجعة والموافقة الآن.`,
        'request',
        'my_requests'
      );

      showToast('تم إرسال عرض السعر وإشعار العميل بنجاح!');
      setSelectedRequestForQuote(null);
      fetchAllAdminData();
    } catch (err) {
      logFirestoreError(
        err,
        OperationType.UPDATE,
        `product_requests/${selectedRequestForQuote.id}`
      );
      showToast(getFriendlyFirestoreErrorMessage(err, isFirebaseAdminLinked));
    }
  };

  const handleUpdateRequestStatus = async (
    req: ProductRequest,
    status: ProductRequestStatus
  ) => {
    try {
      await updateDoc(doc(db, 'product_requests', req.id), {
        status,
        updatedAt: new Date().toISOString(),
      });
      setRequests((prev) => prev.map((r) => (r.id === req.id ? { ...r, status } : r)));
      await sendCustomerNotification(
        req.userId,
        'تحديث طلب توفير منتج بالرابط',
        `تم تحديث حالة طلبك (${req.productName || 'منتج خارجي'}) إلى: ${
          REQ_STATUS_AR[status] || status
        }`,
        'request',
        'my_requests'
      );
      showToast(`تم تحديث حالة طلب التوفير إلى «${REQ_STATUS_AR[status] || status}».`);
    } catch (err) {
      logFirestoreError(err, OperationType.UPDATE, `product_requests/${req.id}`);
      showToast(getFriendlyFirestoreErrorMessage(err, isFirebaseAdminLinked));
    }
  };

  // ==================== Banners Handlers ====================
  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingBanner) return;
    if (!bannerForm.title.trim()) {
      showToast('يرجى إدخال عنوان الإعلان.');
      return;
    }
    if (!bannerForm.imageUrl.trim()) {
      showToast('يرجى رفع صورة البانر أو إدخال رابط الصورة.');
      return;
    }

    setSavingBanner(true);
    try {
      const payload: Record<string, any> = {
        title: bannerForm.title.trim(),
        subtitle: bannerForm.subtitle.trim(),
        imageUrl: bannerForm.imageUrl.trim(),
        linkType: bannerForm.linkType,
        badge: bannerForm.badge.trim(),
        active: bannerForm.active,
        order: Number(bannerForm.order) || banners.length + 1,
      };
      if (bannerForm.targetId.trim()) {
        payload.targetId = bannerForm.targetId.trim();
      }

      if (editingBanner) {
        await updateDoc(doc(db, 'banners', editingBanner.id), payload);
        showToast('تم تحديث البانر بنجاح!');
      } else {
        await addDoc(collection(db, 'banners'), payload);
        showToast('تمت إضافة الإعلان التسويقي بنجاح!');
      }

      setEditingBanner(null);
      setBannerForm({
        title: '',
        subtitle: '',
        imageUrl: '',
        badge: 'عرض خاص',
        linkType: 'category',
        targetId: '',
        order: banners.length + 2,
        active: true,
      });
      fetchAllAdminData();
      onRefreshData();
    } catch (err) {
      logFirestoreError(err, OperationType.WRITE, 'banners');
      showToast(getFriendlyFirestoreErrorMessage(err, isFirebaseAdminLinked));
    } finally {
      setSavingBanner(false);
    }
  };

  const handleDeleteBanner = (b: Banner) => {
    openConfirm('حذف الإعلان', `هل أنت متأكد من حذف إعلان «${b.title}»؟`, async () => {
      try {
        await deleteDoc(doc(db, 'banners', b.id));
        showToast('تم حذف الإعلان.');
        fetchAllAdminData();
        onRefreshData();
      } catch (err) {
        logFirestoreError(err, OperationType.DELETE, `banners/${b.id}`);
        showToast(getFriendlyFirestoreErrorMessage(err, isFirebaseAdminLinked));
      }
    });
  };

  // ==================== Settings Handler ====================
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingSettings) return;
    setSavingSettings(true);
    try {
      const cleanPayload: Record<string, any> = {};
      for (const [k, v] of Object.entries(settings)) {
        if (v !== undefined) cleanPayload[k] = v;
      }
      await setDoc(doc(db, 'store_settings', 'main'), cleanPayload);
      showToast('تم حفظ إعدادات متجر الوقزة في السحابة بنجاح!');
      fetchAllAdminData();
      onRefreshData();
    } catch (err) {
      logFirestoreError(err, OperationType.WRITE, 'store_settings/main');
      showToast(getFriendlyFirestoreErrorMessage(err, isFirebaseAdminLinked));
    } finally {
      setSavingSettings(false);
    }
  };

  // ==================== Seed & Backup Handlers ====================
  const handleTriggerSeed = () => {
    openConfirm(
      'تهيئة البيانات الافتراضية',
      'هل تريد تهيئة وتغذية المتجر بالأقسام، المنتجات، مناطق التوصيل، والكوبونات النموذجية في حال كانت المجموعات فارغة؟',
      async () => {
        const res = await checkAndSeedInitialData();
        showToast(res.message);
        fetchAllAdminData();
        onRefreshData();
      }
    );
  };

  const handleExportBackup = async () => {
    if (!isSuperAdmin) return;
    setBackupLoading(true);
    try {
      const collectionNames = [
        'categories',
        'products',
        'delivery_zones',
        'coupons',
        'banners',
        'store_settings',
        'orders',
        'product_requests',
        'users',
        'staff',
        'admins',
        'notifications',
        'contact_messages',
      ];
      const results = await Promise.allSettled(
        collectionNames.map(async (name) => {
          const snap = await getDocs(collection(db, name));
          const items: Record<string, any>[] = [];
          snap.forEach((d) => items.push({ id: d.id, ...d.data() }));
          return { name, items };
        })
      );

      const collectionsData: Record<string, Record<string, any>[]> = {};
      results.forEach((res) => {
        if (res.status === 'fulfilled') {
          collectionsData[res.value.name] = res.value.items;
        }
      });

      const backupPayload = {
        exportedAt: new Date().toISOString(),
        exportedBy: currentUser?.email || PRIMARY_SUPER_ADMIN_EMAIL,
        store: 'AL-WAQZA STORE',
        version: '1.0',
        collections: collectionsData,
      };

      const blob = new Blob([JSON.stringify(backupPayload, null, 2)], {
        type: 'application/json;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `alwaqza-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('تم تصدير نسخة احتياطية كاملة لقاعدة البيانات بنجاح.');
    } catch (err) {
      console.error('Backup export failed:', err);
      showToast('تعذر تصدير النسخة الاحتياطية.');
    } finally {
      setBackupLoading(false);
    }
  };

  const handleRestoreBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !isSuperAdmin) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || !parsed.collections) {
        showToast('ملف النسخة الاحتياطية غير صالح.');
        return;
      }

      const restorableCollections = [
        'categories',
        'products',
        'delivery_zones',
        'coupons',
        'banners',
        'store_settings',
      ];
      let totalRecords = 0;
      restorableCollections.forEach((c) => {
        if (Array.isArray(parsed.collections[c])) {
          totalRecords += parsed.collections[c].length;
        }
      });

      if (totalRecords === 0) {
        showToast('لا توجد سجلات متجر قابلة للاستعادة في هذا الملف.');
        return;
      }

      openConfirm(
        'استعادة نسخة احتياطية سحابية',
        `سيتم استعادة ودمج ${totalRecords} سجل في قاعدة بيانات المتجر (الأقسام، المنتجات، التوصيل، الكوبونات، البنرات، والإعدادات). هل تريد المتابعة؟`,
        async () => {
          setRestoreLoading(true);
          let restoredCount = 0;
          try {
            for (const colName of restorableCollections) {
              const items = parsed.collections[colName];
              if (!Array.isArray(items)) continue;
              for (const rawItem of items) {
                if (!rawItem || typeof rawItem !== 'object') continue;
                const { id, ...docData } = rawItem;
                const docId = typeof id === 'string' && id.trim() ? id.trim() : '';
                if (!docId) continue;
                try {
                  await setDoc(doc(db, colName, docId), docData, { merge: true });
                  restoredCount++;
                } catch (writeErr) {
                  console.warn(`Restore skipped ${colName}/${docId}:`, writeErr);
                }
              }
            }
            showToast(`تمت استعادة ${restoredCount} سجل إلى قاعدة البيانات بنجاح!`);
            fetchAllAdminData();
            onRefreshData();
          } finally {
            setRestoreLoading(false);
          }
        }
      );
    } catch {
      showToast('تعذر قراءة ملف JSON للنسخة الاحتياطية.');
    }
  };

  // ==================== Cloud Link & Safe Logout Handlers ====================
  const handleLinkCloudAdmin = async () => {
    setCloudLinkLoading(true);
    try {
      await linkAdminGoogleAccount();
      showToast('تم ربط الحساب السحابي لقاعدة البيانات بنجاح.');
      fetchAllAdminData();
    } catch (err: any) {
      showToast(err?.message || 'تعذر ربط حساب Google الإداري.');
    } finally {
      setCloudLinkLoading(false);
    }
  };

  const handleSafeLogout = async () => {
    await logoutSuperAdminSession();
    if (isStaff) {
      await logout();
    }
    showToast('تم تسجيل الخروج الآمن من لوحة المسؤول.');
    setCurrentTab('home');
  };

  const formatIdleCountdown = (sec: number | null) => {
    if (sec === null) return null;
    const mins = Math.floor(sec / 60);
    const secs = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  // ==================== Strict Security Gate ====================
  if (!isAdmin) {
    return null;
  }

  const idleCountdownLabel = formatIdleCountdown(remainingIdleSeconds);

  return (
    <div className="space-y-6 pb-20">
      <ConfirmModal
        isOpen={confirmState.isOpen}
        title={confirmState.title}
        message={confirmState.message}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState((prev) => ({ ...prev, isOpen: false }))}
      />

      <OrderInvoiceModal
        order={invoiceOrder}
        storeSettings={settings}
        onClose={() => setInvoiceOrder(null)}
      />

      {/* Firebase Cloud Link Prompt (only shown to Super Admin if Google Admin isn't linked yet for Firestore writes) */}
      {isSuperAdmin && !isFirebaseAdminLinked && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-950">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <strong className="block">تم تفعيل جلسة المسؤول الرئيسي بنجاح</strong>
              <span className="text-[11px] text-amber-900">
                لمزامنة الطلبات والمنتجات والإعدادات مباشرة مع قاعدة بيانات Firebase السحابية، اربط جلسة المدير بحساب Google المعتمد ({ADMIN_EMAIL}).
              </span>
            </div>
          </div>
          <button
            onClick={handleLinkCloudAdmin}
            disabled={cloudLinkLoading}
            className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-gray-950 font-black rounded-xl shrink-0 cursor-pointer disabled:opacity-50"
          >
            {cloudLinkLoading ? 'جارٍ الربط...' : 'ربط قاعدة البيانات السحابية'}
          </button>
        </div>
      )}

      {/* 1. TOP ADMIN HEADER BAR */}
      <div className="bg-gradient-to-r from-gray-950 via-rose-950 to-gray-950 rounded-3xl p-5 sm:p-6 text-white border border-amber-400/30 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-amber-400 text-rose-950 flex items-center justify-center font-black shadow-md shrink-0">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black">قائمة المسؤول ولوحة التحكم</h1>
              <span className="bg-amber-400 text-rose-950 text-[10px] font-black px-2.5 py-0.5 rounded-full">
                {isPrimarySuperAdmin
                  ? 'المسؤول الرئيسي والأساسي 👑'
                  : isSuperAdmin
                  ? 'المدير الرئيسي'
                  : isStaff
                  ? 'موظف بصلاحيات محددة'
                  : 'مسؤول إداري'}
              </span>
              {isSuperAdmin && idleCountdownLabel && (
                <span
                  className={`text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 ${
                    remainingIdleSeconds !== null && remainingIdleSeconds <= 60
                      ? 'bg-rose-600 text-white animate-pulse'
                      : 'bg-white/10 text-amber-200'
                  }`}
                  title="المهلة المتبقية قبل إنهاء الجلسة تلقائياً عند عدم النشاط"
                >
                  <Clock className="w-3 h-3" />
                  <span>خمول: {idleCountdownLabel}</span>
                </span>
              )}
            </div>
            <p className="text-xs text-gray-300 mt-0.5 truncate">
              {currentUser?.email || 'جلسة مسؤول رئيسي محمية عبر الخادم'} — «اخترها… ونحن نوصلها!»
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setIsAdminMenuOpen(true)}
            className="flex items-center gap-1.5 bg-gradient-to-r from-amber-400 to-amber-500 text-rose-950 text-xs font-black px-3.5 py-2.5 rounded-xl shadow-md hover:brightness-105 transition-all cursor-pointer"
          >
            <Menu className="w-4 h-4" />
            <span>قائمة الإدارة السريعة</span>
          </button>

          <button
            onClick={fetchAllAdminData}
            className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            title="تحديث البيانات"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={() => setCurrentTab('home')}
            className="text-xs font-bold bg-white text-gray-900 hover:bg-gray-100 px-3.5 py-2.5 rounded-xl transition-colors cursor-pointer"
          >
            واجهة العميل
          </button>

          <button
            onClick={handleSafeLogout}
            className="flex items-center gap-1.5 text-xs font-bold bg-rose-700 hover:bg-rose-800 text-white px-3.5 py-2.5 rounded-xl transition-colors cursor-pointer"
            title="تسجيل خروج آمن من لوحة المسؤول"
          >
            <LogOut className="w-4 h-4" />
            <span>خروج آمن</span>
          </button>
        </div>
      </div>

      {/* 2. ADMIN SUBTABS NAVIGATION BAR */}
      <div className="bg-white rounded-2xl p-1.5 border border-gray-200/90 shadow-xs flex items-center gap-1 overflow-x-auto text-xs font-bold scrollbar-none">
        {tabPermissions
          .filter((t) => t.allowed)
          .map((t) => {
            const IconComp = t.icon;
            return (
              <button
                key={t.key}
                onClick={() => setActiveSubTab(t.key)}
                className={`px-3 py-2.5 rounded-xl shrink-0 transition-colors cursor-pointer flex items-center gap-1.5 ${
                  activeSubTab === t.key
                    ? 'bg-rose-800 text-white shadow-xs'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                <IconComp className="w-4 h-4" />
                <span>{t.label}</span>
                {t.badge && (
                  <span className="bg-amber-400 text-gray-950 text-[10px] px-1.5 py-0.2 rounded-full font-black">
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
      </div>

      {/* 3. SLIDE-OUT ADMIN DRAWER */}
      {isAdminMenuOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex justify-end">
          <div className="bg-white w-full max-w-sm h-full shadow-2xl flex flex-col justify-between overflow-y-auto safe-top safe-bottom">
            <div className="p-5 border-b border-gray-100 bg-gradient-to-l from-rose-900 via-rose-950 to-gray-900 text-white">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-xl bg-amber-400 text-rose-950 flex items-center justify-center font-bold">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-black text-sm">قائمة المسؤول</h3>
                    <span className="text-[10px] text-amber-300">متجر الوقزة | AL-WAQZA</span>
                  </div>
                </div>
                <button
                  onClick={() => setIsAdminMenuOpen(false)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="text-[11px] bg-white/10 p-2.5 rounded-xl space-y-0.5">
                <div className="font-mono text-amber-300 font-bold truncate">
                  {currentUser?.email}
                </div>
                <div className="text-rose-200 text-[10px]">
                  الصلاحية:{' '}
                  {isPrimarySuperAdmin
                    ? 'المسؤول الرئيسي والأساسي (كامل الصلاحيات)'
                    : isSuperAdmin
                    ? 'المدير الرئيسي (كامل الصلاحيات)'
                    : isStaff
                    ? 'موظف بصلاحيات محددة'
                    : 'مسؤول إداري'}
                </div>
              </div>
            </div>

            <div className="p-4 space-y-1 flex-1 overflow-y-auto text-xs font-bold">
              {tabPermissions
                .filter((t) => t.allowed)
                .map((t) => {
                  const IconComp = t.icon;
                  return (
                    <button
                      key={t.key}
                      onClick={() => {
                        setActiveSubTab(t.key);
                        setIsAdminMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between p-3 rounded-xl transition-colors cursor-pointer ${
                        activeSubTab === t.key
                          ? 'bg-rose-50 text-rose-900 font-black'
                          : 'text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <IconComp className="w-4 h-4 text-rose-700" />
                        <span>{t.label}</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-gray-400" />
                    </button>
                  );
                })}
            </div>

            <div className="p-4 border-t border-gray-100 bg-gray-50">
              <button
                onClick={() => {
                  setIsAdminMenuOpen(false);
                  setCurrentTab('home');
                }}
                className="w-full py-2.5 px-4 bg-gray-900 hover:bg-black text-white rounded-xl text-xs font-bold cursor-pointer flex items-center justify-center gap-2"
              >
                <Eye className="w-4 h-4" />
                <span>العودة لواجهة المتجر للعملاء</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 1: Overview & Reports ==================== */}
      {activeSubTab === 'overview' && (isSuperAdmin || hasPermission('view_reports')) && (
        <AdminReportsView
          products={products}
          categories={categories}
          orders={orders}
          requests={requests}
          hasPermission={(perm: StaffPermission) => isSuperAdmin || hasPermission(perm)}
          onNavigateTab={setActiveSubTab}
          onQuickAddProduct={() => {
            setEditingProduct(null);
            setProductForm({
              name: '',
              description: '',
              price: 0,
              originalPrice: 0,
              costPrice: 0,
              discountPercentage: 0,
              categoryId: categories[0]?.id || '',
              categoryName: categories[0]?.name || '',
              brand: '',
              sellerName: 'متجر الوقزة المعتمد',
              sku: '',
              images: '',
              inStock: true,
              stockCount: 15,
              featured: false,
              bestSeller: false,
              latest: true,
              colors: '',
              sizes: '',
              specifications: [],
            });
            setActiveSubTab('products');
            setIsAddProductOpen(true);
          }}
          onFilterNewOrders={() => {
            setOrderStatusFilter('new');
            setActiveSubTab('orders');
          }}
          onFilterPendingRequests={() => {
            setRequestStatusFilter('new');
            setActiveSubTab('requests');
          }}
          onFilterLowStock={() => {
            setProductStockFilter('low');
            setActiveSubTab('products');
          }}
        />
      )}

      {/* ==================== TAB 2: Orders Management ==================== */}
      {activeSubTab === 'orders' && hasPermission('manage_orders') && (
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-200/90 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-4">
            <div>
              <h2 className="text-lg font-black text-gray-900">إدارة ومتابعة طلبيات الشراء</h2>
              <p className="text-xs text-gray-500">
                تأكيد الطلب يخصم الكمية من المخزون تلقائياً ويرسل إشعاراً فورياً للعميل، والإلغاء
                يسترجع الكمية.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value)}
                className="bg-gray-50 border border-gray-300 rounded-xl px-3 py-2 text-xs font-bold"
              >
                <option value="all">جميع الحالات ({orders.length})</option>
                <option value="new">جديد ({orders.filter((o) => o.status === 'new').length})</option>
                <option value="under_review">قيد المراجعة</option>
                <option value="confirmed">مؤكد</option>
                <option value="processing">قيد التجهيز</option>
                <option value="shipped">خرج للتوصيل</option>
                <option value="delivered">تم التسليم</option>
                <option value="cancelled">ملغي</option>
              </select>

              <div className="relative">
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="بحث برقم الطلب، الاسم، أو الهاتف..."
                  className="bg-gray-50 border border-gray-300 rounded-xl pr-8 pl-3 py-2 text-xs w-48 sm:w-64"
                />
                <Search className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-2.5" />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-gray-50 text-gray-600 font-bold border-b border-gray-200">
                <tr>
                  <th className="p-3">رقم الطلب</th>
                  <th className="p-3">العميل والهاتف</th>
                  <th className="p-3">العنوان</th>
                  <th className="p-3">المنتجات</th>
                  <th className="p-3">الإجمالي</th>
                  <th className="p-3">الدفع</th>
                  <th className="p-3">الحالة</th>
                  <th className="p-3">تحديث سريع</th>
                  <th className="p-3">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {orders
                  .filter((o) =>
                    orderStatusFilter === 'all' ? true : o.status === orderStatusFilter
                  )
                  .filter((o) =>
                    orderSearch
                      ? o.orderNumber.toLowerCase().includes(orderSearch.toLowerCase()) ||
                        o.customerName.toLowerCase().includes(orderSearch.toLowerCase()) ||
                        o.customerPhone.includes(orderSearch) ||
                        o.city.toLowerCase().includes(orderSearch.toLowerCase())
                      : true
                  )
                  .map((order) => {
                    const cleanPhone = order.customerPhone
                      .replace(/[^0-9]/g, '')
                      .replace(/^967/, '');
                    const waText = encodeURIComponent(
                      `مرحباً أستاذ ${order.customerName}، معكم إدارة متجر الوقزة بخصوص طلبكم رقم (${order.orderNumber}).`
                    );

                    return (
                      <tr key={order.id} className="hover:bg-gray-50/70 transition-colors">
                        <td className="p-3 font-mono font-bold text-rose-900 whitespace-nowrap">
                          {order.orderNumber}
                          {order.stockDeducted && (
                            <span className="block text-[10px] text-emerald-700 font-sans">
                              مخصوم من المخزون
                            </span>
                          )}
                        </td>
                        <td className="p-3">
                          <span className="font-bold text-gray-900 block">{order.customerName}</span>
                          <span className="text-gray-400 font-mono text-[11px] block dir-ltr text-right">
                            {order.customerPhone}
                          </span>
                        </td>
                        <td className="p-3 text-gray-600 max-w-[180px]">
                          <span className="font-bold text-gray-800 block">
                            {order.governorate} - {order.city}
                          </span>
                          <span className="text-[10px] text-gray-400 truncate block">
                            {order.address}
                          </span>
                        </td>
                        <td className="p-3">
                          <button
                            onClick={() => {
                              setSelectedOrderDetails(order);
                              setOrderAdminNotesDraft(order.adminNotes || '');
                              setOrderTrackingDraft(order.trackingNumber || '');
                              setOrderShippingCoDraft(order.shippingCompany || '');
                              setOrderEtaDraft(order.estimatedDeliveryDate || '');
                              setOrderReturnStatusDraft(order.returnStatus || 'none');
                              setOrderRefundNotesDraft(order.refundNotes || '');
                            }}
                            className="bg-gray-100 hover:bg-gray-200 px-2 py-1 rounded text-[11px] font-bold text-gray-800 cursor-pointer"
                          >
                            {order.items?.length || 0} منتجات
                          </button>
                        </td>
                        <td className="p-3 font-black text-rose-950 font-mono tabular-nums">
                          ${order.total}
                        </td>
                        <td className="p-3">
                          <span className="text-[11px] bg-gray-50 px-2 py-0.5 rounded border border-gray-200 block text-center">
                            {order.paymentMethod === 'cod'
                              ? 'عند الاستلام'
                              : order.paymentMethod === 'online_payment'
                              ? 'دفع إلكتروني'
                              : 'حوالة مصرفية'}
                          </span>
                        </td>
                        <td className="p-3">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold block text-center whitespace-nowrap ${
                              order.status === 'delivered'
                                ? 'bg-emerald-100 text-emerald-800'
                                : order.status === 'cancelled'
                                ? 'bg-rose-100 text-rose-800'
                                : order.status === 'shipped'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {ORDER_STATUS_AR[order.status] || order.status}
                          </span>
                        </td>
                        <td className="p-3">
                          <div className="flex items-center gap-1.5">
                            {(order.status === 'new' || order.status === 'under_review') && (
                              <>
                                <button
                                  onClick={() => handleUpdateOrderStatus(order, 'confirmed')}
                                  className="p-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-lg cursor-pointer"
                                  title="قبول وتأكيد الطلب"
                                >
                                  <CheckCircle2 className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() =>
                                    openConfirm(
                                      'رفض / إلغاء الطلب',
                                      `هل تريد إلغاء الطلب رقم ${order.orderNumber}؟`,
                                      () => handleUpdateOrderStatus(order, 'cancelled')
                                    )
                                  }
                                  className="p-1.5 bg-rose-50 text-rose-700 hover:bg-rose-100 rounded-lg cursor-pointer"
                                  title="رفض وإلغاء"
                                >
                                  <XCircle className="w-4 h-4" />
                                </button>
                              </>
                            )}
                            <select
                              value={order.status}
                              onChange={(e) =>
                                handleUpdateOrderStatus(order, e.target.value as OrderStatus)
                              }
                              className="bg-white border border-gray-300 rounded-lg px-2 py-1 text-xs font-bold text-gray-700 cursor-pointer"
                            >
                              <option value="new">جديد</option>
                              <option value="under_review">قيد المراجعة</option>
                              <option value="confirmed">مؤكد</option>
                              <option value="processing">قيد التجهيز</option>
                              <option value="shipped">خرج للتوصيل</option>
                              <option value="delivered">تم التسليم</option>
                              <option value="cancelled">ملغي</option>
                            </select>
                          </div>
                        </td>
                        <td className="p-3">
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => setInvoiceOrder(order)}
                              className="p-1.5 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-lg cursor-pointer"
                              title="عرض وطباعة الفاتورة"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                            <a
                              href={`https://wa.me/967${cleanPhone}?text=${waText}`}
                              target="_blank"
                              rel="noreferrer"
                              className="p-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-lg"
                              title="تواصل واتساب"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </a>
                            <button
                              onClick={() => {
                                setSelectedOrderDetails(order);
                                setOrderAdminNotesDraft(order.adminNotes || '');
                                setOrderTrackingDraft(order.trackingNumber || '');
                                setOrderShippingCoDraft(order.shippingCompany || '');
                                setOrderEtaDraft(order.estimatedDeliveryDate || '');
                                setOrderReturnStatusDraft(order.returnStatus || 'none');
                                setOrderRefundNotesDraft(order.refundNotes || '');
                              }}
                              className="p-1.5 text-gray-600 hover:text-rose-800 hover:bg-gray-100 rounded-lg cursor-pointer"
                              title="التفاصيل"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>

          {/* Order Details Modal */}
          {selectedOrderDetails && (
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto safe-top safe-bottom">
              <div className="bg-white rounded-3xl p-5 sm:p-6 max-w-lg w-full max-h-[92dvh] overflow-y-auto shadow-2xl space-y-4 my-auto">
                <div className="flex items-center justify-between border-b pb-3">
                  <div>
                    <h3 className="font-black text-sm text-gray-900">
                      تفاصيل الطلب: {selectedOrderDetails.orderNumber}
                    </h3>
                    <span className="text-[11px] text-gray-400">
                      {new Date(selectedOrderDetails.createdAt).toLocaleString('ar-EG')}
                    </span>
                  </div>
                  <button
                    onClick={() => setSelectedOrderDetails(null)}
                    className="p-1 rounded-lg hover:bg-gray-100 text-gray-500 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-3 text-xs">
                  <div className="bg-gray-50 p-3 rounded-xl space-y-1">
                    <div className="font-bold text-gray-900">
                      العميل: {selectedOrderDetails.customerName}
                    </div>
                    <div className="text-gray-600 font-mono dir-ltr text-right">
                      {selectedOrderDetails.customerPhone}
                    </div>
                    <div className="text-gray-600">
                      العنوان: {selectedOrderDetails.governorate} - {selectedOrderDetails.city} -{' '}
                      {selectedOrderDetails.address}
                    </div>
                    {selectedOrderDetails.paymentReference && (
                      <div className="text-emerald-800 font-bold">
                        مرجع الدفع / الحوالة: {selectedOrderDetails.paymentReference}
                      </div>
                    )}
                    {selectedOrderDetails.notes && (
                      <div className="text-rose-900 pt-1 border-t border-gray-200 mt-1">
                        ملاحظات العميل: {selectedOrderDetails.notes}
                      </div>
                    )}
                  </div>

                  {/* Payment Status, Shipping Tracking, Returns & Admin Notes */}
                  <div className="p-3 rounded-xl border border-gray-200 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-gray-700">حالة السداد:</span>
                      <select
                        value={selectedOrderDetails.paymentStatus || 'pending'}
                        onChange={(e) =>
                          handleUpdateOrderMeta(selectedOrderDetails, {
                            paymentStatus: e.target.value as any,
                          })
                        }
                        className="bg-gray-50 border border-gray-300 rounded-lg px-2 py-1 font-bold"
                      >
                        <option value="cod">دفع عند الاستلام</option>
                        <option value="pending">بانتظار التأكيد</option>
                        <option value="paid">مدفوع / مؤكد</option>
                      </select>
                    </div>

                    <div className="pt-2 border-t border-gray-100 space-y-2">
                      <span className="font-bold text-gray-800 flex items-center gap-1">
                        <Truck className="w-3.5 h-3.5 text-rose-800" />
                        بيانات الشحن والتتبع:
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={orderShippingCoDraft}
                          onChange={(e) => setOrderShippingCoDraft(e.target.value)}
                          placeholder="شركة الشحن / المندوب"
                          className="px-2.5 py-1.5 border border-gray-300 rounded-lg"
                        />
                        <input
                          type="text"
                          value={orderTrackingDraft}
                          onChange={(e) => setOrderTrackingDraft(e.target.value)}
                          placeholder="رقم التتبع"
                          className="px-2.5 py-1.5 border border-gray-300 rounded-lg font-mono"
                        />
                        <input
                          type="text"
                          value={orderEtaDraft}
                          onChange={(e) => setOrderEtaDraft(e.target.value)}
                          placeholder="التسليم المتوقع"
                          className="px-2.5 py-1.5 border border-gray-300 rounded-lg"
                        />
                      </div>
                    </div>

                    {(selectedOrderDetails.returnStatus && selectedOrderDetails.returnStatus !== 'none') ||
                    selectedOrderDetails.status === 'delivered' ? (
                      <div className="pt-2 border-t border-gray-100 space-y-2">
                        <span className="font-bold text-gray-800 flex items-center gap-1">
                          <RotateCcw className="w-3.5 h-3.5 text-amber-700" />
                          إدارة الإرجاع والاسترداد:
                        </span>
                        {selectedOrderDetails.returnReason && (
                          <p className="text-rose-800 bg-rose-50 p-2 rounded-lg">
                            سبب طلب العميل: {selectedOrderDetails.returnReason}
                          </p>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <select
                            value={orderReturnStatusDraft}
                            onChange={(e) => setOrderReturnStatusDraft(e.target.value as any)}
                            className="px-2.5 py-1.5 border border-gray-300 rounded-lg bg-gray-50 font-bold"
                          >
                            <option value="none">بدون إرجاع</option>
                            <option value="requested">طلب إرجاع جديد</option>
                            <option value="approved">الموافقة على الإرجاع</option>
                            <option value="rejected">رفض الإرجاع</option>
                            <option value="refunded">تم استرداد المبلغ</option>
                          </select>
                          <input
                            type="text"
                            value={orderRefundNotesDraft}
                            onChange={(e) => setOrderRefundNotesDraft(e.target.value)}
                            placeholder="ملاحظات الاسترداد / التحويل..."
                            className="px-2.5 py-1.5 border border-gray-300 rounded-lg"
                          />
                        </div>
                      </div>
                    ) : null}

                    <div className="space-y-1 pt-2 border-t border-gray-100">
                      <label className="font-bold text-gray-700 block">ملاحظات الإدارة للطلب:</label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={orderAdminNotesDraft}
                          onChange={(e) => setOrderAdminNotesDraft(e.target.value)}
                          placeholder="أضف ملاحظة داخلية أو توجيه للمندوب..."
                          className="flex-1 px-3 py-1.5 border border-gray-300 rounded-lg"
                        />
                        <button
                          onClick={() =>
                            handleUpdateOrderMeta(selectedOrderDetails, {
                              adminNotes: orderAdminNotesDraft.trim(),
                              trackingNumber: orderTrackingDraft.trim(),
                              shippingCompany: orderShippingCoDraft.trim(),
                              estimatedDeliveryDate: orderEtaDraft.trim(),
                              returnStatus: orderReturnStatusDraft,
                              refundNotes: orderRefundNotesDraft.trim(),
                            })
                          }
                          className="px-3 py-1.5 bg-gray-900 text-white rounded-lg font-bold cursor-pointer"
                        >
                          حفظ الكل
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {selectedOrderDetails.items?.map((it, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between p-2.5 rounded-xl border border-gray-100 bg-white"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <SmartImage
                            src={it.image}
                            alt={it.name}
                            className="w-10 h-10 rounded-lg object-cover bg-gray-100 shrink-0"
                          />
                          <div className="min-w-0">
                            <span className="font-bold text-gray-900 truncate block">{it.name}</span>
                            <span className="text-[10px] text-gray-400">
                              الكمية: {it.quantity} | السعر: ${it.price}
                              {it.selectedColor && ` | ${it.selectedColor}`}
                              {it.selectedSize && ` | ${it.selectedSize}`}
                            </span>
                          </div>
                        </div>
                        <span className="font-black text-rose-950 shrink-0 font-mono">
                          ${it.price * it.quantity}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="border-t pt-2 space-y-1">
                    <div className="flex justify-between text-gray-600">
                      <span>المنتجات:</span>
                      <span>${selectedOrderDetails.subtotal}</span>
                    </div>
                    {selectedOrderDetails.discountAmount ? (
                      <div className="flex justify-between text-emerald-700 font-bold">
                        <span>الخصم:</span>
                        <span>-${selectedOrderDetails.discountAmount}</span>
                      </div>
                    ) : null}
                    <div className="flex justify-between text-gray-600">
                      <span>التوصيل:</span>
                      <span>${selectedOrderDetails.shippingCost}</span>
                    </div>
                    <div className="flex justify-between font-black text-rose-900 text-sm border-t pt-1">
                      <span>الإجمالي:</span>
                      <span>${selectedOrderDetails.total}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex gap-2">
                  <button
                    onClick={() => setInvoiceOrder(selectedOrderDetails)}
                    className="px-4 py-2.5 bg-rose-800 hover:bg-rose-900 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    <span>الفاتورة</span>
                  </button>
                  <a
                    href={`https://wa.me/967${selectedOrderDetails.customerPhone
                      .replace(/[^0-9]/g, '')
                      .replace(/^967/, '')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-center flex items-center justify-center gap-1.5 text-xs"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>واتساب العميل</span>
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 3: Product Sourcing Requests ==================== */}
      {activeSubTab === 'requests' && hasPermission('manage_requests') && (
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-200/90 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-4">
            <div>
              <h2 className="text-lg font-black text-gray-900">
                إدارة طلبات توفير المنتجات بالروابط الخارجية
              </h2>
              <p className="text-xs text-gray-500">
                فحص الروابط الخارجية، تسعير الطلب، وإشعار العميل آلياً فور إرسال العرض
              </p>
            </div>
            <select
              value={requestStatusFilter}
              onChange={(e) => setRequestStatusFilter(e.target.value)}
              className="bg-gray-50 border border-gray-300 rounded-xl px-3 py-2 text-xs font-bold"
            >
              <option value="all">كافة الطلبات ({requests.length})</option>
              <option value="new">طلبات جديدة</option>
              <option value="under_review">قيد المراجعة</option>
              <option value="price_quoted">تم التسعير</option>
              <option value="customer_approved">وافق العميل</option>
              <option value="sourcing">جارٍ التوفير</option>
              <option value="completed">مكتمل</option>
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {requests
              .filter((r) =>
                requestStatusFilter === 'all' ? true : r.status === requestStatusFilter
              )
              .map((req) => {
                const cleanPhone = req.customerPhone
                  .replace(/[^0-9]/g, '')
                  .replace(/^967/, '');
                return (
                  <div
                    key={req.id}
                    className="p-5 rounded-2xl border border-gray-200/90 bg-gray-50/50 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-rose-900 text-xs">
                          REQ-{req.id.slice(0, 8).toUpperCase()}
                        </span>
                        <span className="bg-white border border-gray-300 px-2 py-0.5 rounded text-[10px] font-bold">
                          {REQ_STATUS_AR[req.status] || req.status}
                        </span>
                      </div>
                      <span className="text-[11px] text-gray-400 font-mono">
                        {new Date(req.createdAt).toLocaleDateString('ar-EG', {
                          dateStyle: 'medium',
                        })}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                      <div className="md:col-span-2 flex gap-3">
                        {req.imageUrl && (
                          <SmartImage
                            src={req.imageUrl}
                            alt={req.productName || ''}
                            className="w-16 h-16 rounded-xl object-cover border border-gray-200 shrink-0"
                          />
                        )}
                        <div className="space-y-1.5 min-w-0">
                          <h4 className="font-bold text-gray-900 text-sm">
                            {req.productName || 'منتج خارجي بالرابط'}
                          </h4>
                          <a
                            href={req.productUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-rose-800 underline flex items-center gap-1 font-bold truncate max-w-md"
                          >
                            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                            <span>{req.productUrl}</span>
                          </a>
                          <div className="flex flex-wrap gap-3 text-gray-600">
                            <span>
                              العميل: <strong>{req.customerName}</strong>
                            </span>
                            <span>
                              الهاتف: <strong>{req.customerPhone}</strong>
                            </span>
                            <span>
                              الكمية: <strong>{req.quantity}</strong>
                            </span>
                          </div>
                          {req.notes && (
                            <p className="text-gray-700 bg-white p-2 rounded-xl border border-gray-200">
                              ملاحظات: {req.notes}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col justify-between items-end gap-2">
                        {req.quotedPrice ? (
                          <div className="bg-white p-3 rounded-xl border border-gray-200 w-full text-xs space-y-1">
                            <div className="flex justify-between">
                              <span className="text-gray-400">السعر:</span>
                              <span className="font-bold">${req.quotedPrice}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-gray-400">الشحن:</span>
                              <span className="font-bold">${req.quotedShipping || 0}</span>
                            </div>
                            <div className="flex justify-between font-black text-rose-900 border-t pt-1">
                              <span>الإجمالي:</span>
                              <span>${req.quotedPrice + (req.quotedShipping || 0)}</span>
                            </div>
                          </div>
                        ) : (
                          <span className="text-amber-800 bg-amber-50 px-3 py-1 rounded-lg font-bold text-center w-full">
                            بانتظار التسعير
                          </span>
                        )}

                        <div className="flex flex-wrap gap-2 w-full justify-end">
                          <a
                            href={`https://wa.me/967${cleanPhone}`}
                            target="_blank"
                            rel="noreferrer"
                            className="py-1.5 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-xl font-bold flex items-center gap-1"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>واتساب</span>
                          </a>

                          <button
                            onClick={() => {
                              setSelectedRequestForQuote(req);
                              setQuotePrice(req.quotedPrice || 0);
                              setQuoteShipping(req.quotedShipping || 3);
                              setQuoteDays(req.estimatedDays || '3 إلى 7 أيام عمل');
                              setQuoteNotes(req.adminNotes || '');
                            }}
                            className="py-1.5 px-3 bg-rose-800 hover:bg-rose-900 text-white rounded-xl font-bold cursor-pointer"
                          >
                            {req.quotedPrice ? 'تعديل السعر' : 'تسعير الطلب'}
                          </button>

                          <select
                            value={req.status}
                            onChange={(e) =>
                              handleUpdateRequestStatus(req, e.target.value as ProductRequestStatus)
                            }
                            className="bg-white border border-gray-300 rounded-xl px-2 py-1 font-bold text-gray-700 cursor-pointer"
                          >
                            <option value="new">جديد</option>
                            <option value="under_review">قيد المراجعة</option>
                            <option value="price_quoted">تم التسعير</option>
                            <option value="customer_approved">وافق العميل</option>
                            <option value="sourcing">جارٍ التوفير</option>
                            <option value="completed">مكتمل</option>
                            <option value="unavailable">غير متاح</option>
                            <option value="cancelled">ملغي</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>

          {/* Quote Modal */}
          {selectedRequestForQuote && (
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 safe-top safe-bottom">
              <div className="bg-white rounded-3xl p-5 sm:p-6 max-w-md w-full shadow-2xl space-y-4">
                <div className="flex items-center justify-between border-b pb-3">
                  <h3 className="font-black text-sm text-gray-900">
                    تسعير طلب: {selectedRequestForQuote.customerName}
                  </h3>
                  <button
                    onClick={() => setSelectedRequestForQuote(null)}
                    className="p-1 rounded-lg hover:bg-gray-100 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleSubmitQuote} className="space-y-3 text-xs">
                  <div>
                    <label className="block font-bold text-gray-700 mb-1">
                      سعر توفير المنتج ($)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      required
                      value={quotePrice}
                      onChange={(e) => setQuotePrice(Number(e.target.value))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-xl font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-gray-700 mb-1">
                      تكلفة الشحن ($)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      required
                      value={quoteShipping}
                      onChange={(e) => setQuoteShipping(Number(e.target.value))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-xl font-bold"
                    />
                  </div>
                  <div className="bg-rose-50 p-3 rounded-xl flex justify-between font-black text-rose-950">
                    <span>الإجمالي للعميل:</span>
                    <span>${Number(quotePrice) + Number(quoteShipping)}</span>
                  </div>
                  <div>
                    <label className="block font-bold text-gray-700 mb-1">
                      المدة التقديرية للوصول
                    </label>
                    <input
                      type="text"
                      value={quoteDays}
                      onChange={(e) => setQuoteDays(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-gray-700 mb-1">ملاحظات للعميل</label>
                    <textarea
                      rows={2}
                      value={quoteNotes}
                      onChange={(e) => setQuoteNotes(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                    />
                  </div>
                  <div className="pt-2 flex gap-2">
                    <button
                      type="submit"
                      className="flex-1 py-2.5 bg-rose-800 text-white font-bold rounded-xl cursor-pointer"
                    >
                      إرسال العرض وإشعار العميل
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedRequestForQuote(null)}
                      className="px-4 py-2.5 bg-gray-100 text-gray-700 font-bold rounded-xl cursor-pointer"
                    >
                      إلغاء
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 4: Products & Inventory ==================== */}
      {activeSubTab === 'products' && hasPermission('manage_products') && (
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-200/90 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-4">
            <div>
              <h2 className="text-lg font-black text-gray-900">
                كتالوج المنتجات والتحكم بالمخزون
              </h2>
              <p className="text-xs text-gray-500">
                إضافة منتجات، سعر التكلفة لحساب الأرباح، المواصفات، والشارات التسويقية
              </p>
            </div>

            <button
              onClick={() => {
                setEditingProduct(null);
                setProductForm({
                  name: '',
                  description: '',
                  price: 0,
                  originalPrice: 0,
                  costPrice: 0,
                  discountPercentage: 0,
                  categoryId: categories[0]?.id || '',
                  categoryName: categories[0]?.name || '',
                  brand: '',
                  sellerName: 'متجر الوقزة المعتمد',
                  sku: '',
                  images: '',
                  inStock: true,
                  stockCount: 15,
                  featured: false,
                  bestSeller: false,
                  latest: true,
                  colors: '',
                  sizes: '',
                  specifications: [],
                });
                setIsAddProductOpen(true);
              }}
              className="py-2.5 px-4 bg-rose-800 hover:bg-rose-900 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة منتج جديد</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="relative flex-1 min-w-[200px]">
              <input
                type="text"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="ابحث بالاسم، الماركة، SKU..."
                className="w-full bg-gray-50 border border-gray-300 rounded-xl pr-8 pl-3 py-2 text-xs"
              />
              <Search className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-2.5" />
            </div>

            <select
              value={productCategoryFilter}
              onChange={(e) => setProductCategoryFilter(e.target.value)}
              className="bg-gray-50 border border-gray-300 rounded-xl px-3 py-2 font-bold"
            >
              <option value="all">كافة الأقسام</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={productStockFilter}
              onChange={(e) => setProductStockFilter(e.target.value)}
              className="bg-gray-50 border border-gray-300 rounded-xl px-3 py-2 font-bold"
            >
              <option value="all">كافة حالات المخزون</option>
              <option value="in_stock">متوفر فقط</option>
              <option value="low">مخزون منخفض (≤ 5)</option>
              <option value="out">نفد المخزون</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-gray-50 text-gray-600 font-bold border-b border-gray-200">
                <tr>
                  <th className="p-3">صورة</th>
                  <th className="p-3">المنتج</th>
                  <th className="p-3">القسم</th>
                  <th className="p-3">السعر</th>
                  <th className="p-3">التوفر</th>
                  <th className="p-3">المخزون</th>
                  <th className="p-3">الشارات</th>
                  <th className="p-3">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {products
                  .filter((p) => {
                    const q = productSearch.toLowerCase();
                    const matchesSearch = q
                      ? p.name.toLowerCase().includes(q) ||
                        (p.brand || '').toLowerCase().includes(q) ||
                        (p.sku || '').toLowerCase().includes(q) ||
                        p.categoryName?.toLowerCase().includes(q)
                      : true;
                    const matchesCategory =
                      productCategoryFilter === 'all'
                        ? true
                        : p.categoryId === productCategoryFilter;
                    const matchesStock =
                      productStockFilter === 'all'
                        ? true
                        : productStockFilter === 'in_stock'
                        ? p.inStock && p.stockCount > 0
                        : productStockFilter === 'low'
                        ? p.inStock && p.stockCount <= 5
                        : !p.inStock || p.stockCount === 0;
                    return matchesSearch && matchesCategory && matchesStock;
                  })
                  .map((p) => (
                    <tr key={p.id} className="hover:bg-gray-50/70 transition-colors">
                      <td className="p-3">
                        <SmartImage
                          src={p.images?.[0]}
                          alt={p.name}
                          className="w-12 h-12 rounded-xl object-cover bg-gray-100 border border-gray-200 shrink-0"
                        />
                      </td>
                      <td className="p-3 max-w-xs">
                        <span className="font-bold text-gray-900 block truncate">{p.name}</span>
                        <span className="text-[10px] text-gray-400 block truncate">
                          {p.brand ? `${p.brand} • ` : ''}
                          {p.sku || p.description}
                        </span>
                      </td>
                      <td className="p-3 text-gray-600 font-bold">{p.categoryName}</td>
                      <td className="p-3">
                        <span className="font-black text-rose-950 font-mono block">${p.price}</span>
                        {p.costPrice ? (
                          <span className="text-[10px] text-gray-400 font-mono">
                            تكلفة: ${p.costPrice}
                          </span>
                        ) : null}
                      </td>
                      <td className="p-3">
                        <button
                          onClick={() => handleToggleProductStock(p)}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-black cursor-pointer ${
                            p.inStock
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {p.inStock ? 'متوفر' : 'نفد'}
                        </button>
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleAdjustStockCount(p.id, p.stockCount || 0, -1)}
                            className="w-6 h-6 bg-gray-100 hover:bg-gray-200 rounded-lg font-bold cursor-pointer"
                          >
                            -
                          </button>
                          <span className="font-black min-w-6 text-center font-mono">
                            {p.stockCount || 0}
                          </span>
                          <button
                            onClick={() => handleAdjustStockCount(p.id, p.stockCount || 0, 1)}
                            className="w-6 h-6 bg-gray-100 hover:bg-gray-200 rounded-lg font-bold cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="flex flex-wrap items-center gap-1">
                          <button
                            onClick={() => handleToggleBadge(p.id, 'featured', p.featured)}
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border cursor-pointer ${
                              p.featured
                                ? 'bg-amber-100 text-amber-900 border-amber-300'
                                : 'bg-gray-50 text-gray-400 border-gray-200'
                            }`}
                          >
                            مميز
                          </button>
                          <button
                            onClick={() => handleToggleBadge(p.id, 'bestSeller', p.bestSeller)}
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border cursor-pointer ${
                              p.bestSeller
                                ? 'bg-rose-100 text-rose-900 border-rose-300'
                                : 'bg-gray-50 text-gray-400 border-gray-200'
                            }`}
                          >
                            الأكثر مبيعاً
                          </button>
                          <button
                            onClick={() => handleToggleBadge(p.id, 'latest', p.latest)}
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border cursor-pointer ${
                              p.latest
                                ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                : 'bg-gray-50 text-gray-400 border-gray-200'
                            }`}
                          >
                            جديد
                          </button>
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => {
                              setEditingProduct(p);
                              setProductForm({
                                name: p.name,
                                description: p.description,
                                price: p.price,
                                originalPrice: p.originalPrice || p.price,
                                costPrice: p.costPrice || 0,
                                discountPercentage: p.discountPercentage || 0,
                                categoryId: p.categoryId,
                                categoryName: p.categoryName,
                                brand: p.brand || '',
                                sellerName: p.sellerName || '',
                                sku: p.sku || '',
                                images: p.images?.join('\n') || '',
                                inStock: p.inStock,
                                stockCount: p.stockCount || 0,
                                featured: !!p.featured,
                                bestSeller: !!p.bestSeller,
                                latest: !!p.latest,
                                colors: p.colors?.join(', ') || '',
                                sizes: p.sizes?.join(', ') || '',
                                specifications: p.specifications ? [...p.specifications] : [],
                              });
                              setIsAddProductOpen(true);
                            }}
                            className="p-1.5 text-gray-600 hover:text-rose-800 hover:bg-gray-100 rounded-lg cursor-pointer"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteProduct(p.id, p.name)}
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          {/* Add / Edit Product Modal */}
          {isAddProductOpen && (
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto safe-top safe-bottom">
              <div className="bg-white rounded-3xl p-5 sm:p-7 max-w-2xl w-full max-h-[92dvh] overflow-y-auto shadow-2xl space-y-4 my-auto">
                <div className="flex items-center justify-between border-b pb-3">
                  <h3 className="font-black text-base text-gray-900">
                    {editingProduct ? 'تعديل بيانات المنتج' : 'إضافة منتج جديد للكتالوج'}
                  </h3>
                  <button
                    onClick={() => setIsAddProductOpen(false)}
                    className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleSaveProduct} className="space-y-3.5 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block font-bold text-gray-700 mb-1">اسم المنتج</label>
                      <input
                        type="text"
                        required
                        value={productForm.name}
                        onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">العلامة التجارية</label>
                      <input
                        type="text"
                        value={productForm.brand}
                        onChange={(e) => setProductForm({ ...productForm, brand: e.target.value })}
                        placeholder="Samsung, Apple..."
                        className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-gray-700 mb-1">اسم البائع / المورد</label>
                    <input
                      type="text"
                      value={productForm.sellerName}
                      onChange={(e) =>
                        setProductForm({ ...productForm, sellerName: e.target.value })
                      }
                      placeholder="متجر الوقزة المعتمد"
                      className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-gray-700 mb-1">وصف المنتج</label>
                    <textarea
                      rows={2}
                      required
                      value={productForm.description}
                      onChange={(e) =>
                        setProductForm({ ...productForm, description: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                    />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">سعر البيع ($)</label>
                      <input
                        type="number"
                        step="0.5"
                        required
                        value={productForm.price}
                        onChange={(e) =>
                          setProductForm({ ...productForm, price: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-xl font-bold"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">السعر الأصلي ($)</label>
                      <input
                        type="number"
                        step="0.5"
                        value={productForm.originalPrice}
                        onChange={(e) =>
                          setProductForm({ ...productForm, originalPrice: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">سعر التكلفة ($)</label>
                      <input
                        type="number"
                        step="0.5"
                        value={productForm.costPrice}
                        onChange={(e) =>
                          setProductForm({ ...productForm, costPrice: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">نسبة الخصم %</label>
                      <input
                        type="number"
                        value={productForm.discountPercentage}
                        onChange={(e) =>
                          setProductForm({
                            ...productForm,
                            discountPercentage: Number(e.target.value),
                          })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                      />
                    </div>
                  </div>

                  {categories.length === 0 && (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold">لا توجد أقسام مضافة بعد. أضف قسماً أولاً لتنظيم المنتجات.</span>
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddProductOpen(false);
                          setActiveSubTab('categories');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-500 text-gray-950 font-black cursor-pointer"
                      >
                        الانتقال للأقسام
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">القسم</label>
                      <select
                        required
                        value={productForm.categoryId}
                        onChange={(e) =>
                          setProductForm({ ...productForm, categoryId: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-xl font-bold"
                      >
                        <option value="" disabled>
                          -- اختر القسم --
                        </option>
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">الكمية في المخزون</label>
                      <input
                        type="number"
                        min="0"
                        value={productForm.stockCount}
                        onChange={(e) =>
                          setProductForm({ ...productForm, stockCount: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">رمز المنتج (SKU)</label>
                      <input
                        type="text"
                        value={productForm.sku}
                        onChange={(e) => setProductForm({ ...productForm, sku: e.target.value })}
                        placeholder="WQZ-101"
                        className="w-full px-3 py-2 border border-gray-300 rounded-xl font-mono dir-ltr"
                      />
                    </div>
                  </div>

                  <ImageUploader
                    mode="multiple"
                    folder="products"
                    label="صور المنتج (الصورة الأولى هي الرئيسية)"
                    hint="يدعم الرفع من الاستوديو أو روابط الصور"
                    values={
                      productForm.images
                        ? productForm.images
                            .split('\n')
                            .map((s) => s.trim())
                            .filter(Boolean)
                        : []
                    }
                    onChange={(imgs) =>
                      setProductForm({ ...productForm, images: imgs.join('\n') })
                    }
                  />

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">
                        الألوان (مفصولة بفاصلة)
                      </label>
                      <input
                        type="text"
                        value={productForm.colors}
                        onChange={(e) => setProductForm({ ...productForm, colors: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">
                        المقاسات (مفصولة بفاصلة)
                      </label>
                      <input
                        type="text"
                        value={productForm.sizes}
                        onChange={(e) => setProductForm({ ...productForm, sizes: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                      />
                    </div>
                  </div>

                  {/* Product Specifications Editor */}
                  <div className="p-3 bg-gray-50 rounded-2xl border border-gray-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-gray-800">المواصفات الفنية (اختياري)</span>
                      <button
                        type="button"
                        onClick={() =>
                          setProductForm((prev) => ({
                            ...prev,
                            specifications: [...prev.specifications, { label: '', value: '' }],
                          }))
                        }
                        className="text-rose-800 font-bold hover:underline cursor-pointer"
                      >
                        + إضافة مواصفة
                      </button>
                    </div>
                    {productForm.specifications.map((spec, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={spec.label}
                          onChange={(e) => {
                            const next = [...productForm.specifications];
                            next[idx] = { ...next[idx], label: e.target.value };
                            setProductForm({ ...productForm, specifications: next });
                          }}
                          placeholder="الميزة (مثال: الضمان)"
                          className="flex-1 px-2.5 py-1.5 border border-gray-300 rounded-lg bg-white"
                        />
                        <input
                          type="text"
                          value={spec.value}
                          onChange={(e) => {
                            const next = [...productForm.specifications];
                            next[idx] = { ...next[idx], value: e.target.value };
                            setProductForm({ ...productForm, specifications: next });
                          }}
                          placeholder="القيمة (مثال: سنة واحدة)"
                          className="flex-1 px-2.5 py-1.5 border border-gray-300 rounded-lg bg-white"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setProductForm((prev) => ({
                              ...prev,
                              specifications: prev.specifications.filter((_, i) => i !== idx),
                            }))
                          }
                          className="p-1 text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-4 pt-1">
                    <label className="flex items-center gap-2 cursor-pointer font-bold">
                      <input
                        type="checkbox"
                        checked={productForm.inStock}
                        onChange={(e) =>
                          setProductForm({ ...productForm, inStock: e.target.checked })
                        }
                        className="rounded text-rose-800"
                      />
                      <span>متوفر في المخزن</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer font-bold">
                      <input
                        type="checkbox"
                        checked={productForm.featured}
                        onChange={(e) =>
                          setProductForm({ ...productForm, featured: e.target.checked })
                        }
                        className="rounded text-rose-800"
                      />
                      <span>منتج مميز</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer font-bold">
                      <input
                        type="checkbox"
                        checked={productForm.bestSeller}
                        onChange={(e) =>
                          setProductForm({ ...productForm, bestSeller: e.target.checked })
                        }
                        className="rounded text-rose-800"
                      />
                      <span>الأكثر مبيعاً</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer font-bold">
                      <input
                        type="checkbox"
                        checked={productForm.latest}
                        onChange={(e) =>
                          setProductForm({ ...productForm, latest: e.target.checked })
                        }
                        className="rounded text-rose-800"
                      />
                      <span>وصل حديثاً</span>
                    </label>
                  </div>

                  <div className="pt-3 flex gap-2">
                    <button
                      type="submit"
                      disabled={savingProduct}
                      className="flex-1 py-2.5 bg-rose-800 hover:bg-rose-900 disabled:opacity-60 text-white font-bold rounded-xl cursor-pointer"
                    >
                      {savingProduct
                        ? 'جارٍ الحفظ...'
                        : editingProduct
                        ? 'حفظ التعديلات'
                        : 'إضافة المنتج'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsAddProductOpen(false)}
                      className="px-4 py-2.5 bg-gray-100 text-gray-700 font-bold rounded-xl cursor-pointer"
                    >
                      إلغاء
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 5: Categories Management ==================== */}
      {activeSubTab === 'categories' && hasPermission('manage_categories') && (
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-200/90 shadow-sm space-y-6">
          <div className="border-b border-gray-100 pb-4">
            <h2 className="text-lg font-black text-gray-900">إدارة الأقسام والتصنيفات</h2>
            <p className="text-xs text-gray-500">إضافة، تعديل، ترتيب، وتفعيل أقسام المتجر</p>
          </div>

          <form
            ref={categoryFormRef}
            onSubmit={handleSaveCategory}
            className="p-4 bg-gray-50 rounded-2xl border border-gray-200 space-y-3 text-xs"
          >
            <h4 className="font-bold text-gray-900">
              {editingCategory ? `تعديل قسم: ${editingCategory.name}` : '+ إضافة قسم جديد للمتجر:'}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="اسم القسم"
                className="px-3 py-2 border border-gray-300 rounded-xl bg-white"
              />
              <input
                type="text"
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                placeholder="وصف مختصر للقسم"
                className="px-3 py-2 border border-gray-300 rounded-xl bg-white"
              />
            </div>

            <ImageUploader
              mode="single"
              folder="categories"
              label="صورة القسم"
              hint="اختياري — ارفع من الجهاز أو أضف رابطاً"
              value={catImage}
              onChange={setCatImage}
            />

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={savingCategory}
                className="flex-1 bg-rose-800 hover:bg-rose-900 disabled:opacity-60 text-white font-bold py-2.5 px-4 rounded-xl cursor-pointer"
              >
                {savingCategory
                  ? 'جارٍ الحفظ...'
                  : editingCategory
                  ? 'حفظ التعديل'
                  : 'إضافة القسم'}
              </button>
              {editingCategory && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCategory(null);
                    setCatName('');
                    setCatDesc('');
                    setCatImage('');
                  }}
                  className="px-3 py-2 bg-gray-200 text-gray-700 font-bold rounded-xl cursor-pointer"
                >
                  إلغاء
                </button>
              )}
            </div>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {categories.map((c) => {
              const catProdCount = products.filter((p) => p.categoryId === c.id).length;
              return (
                <div
                  key={c.id}
                  className="p-3.5 bg-white rounded-2xl border border-gray-200 flex items-center justify-between gap-3 shadow-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <SmartImage
                      src={c.image}
                      alt={c.name}
                      className="w-12 h-12 rounded-xl object-cover bg-gray-100 shrink-0"
                    />
                    <div className="truncate">
                      <h4 className="font-bold text-xs text-gray-900 truncate">{c.name}</h4>
                      <span className="text-[10px] text-gray-400 block">
                        {catProdCount} منتج •{' '}
                        <span className={c.active ? 'text-emerald-600' : 'text-rose-600'}>
                          {c.active ? 'مفعل' : 'مخفي'}
                        </span>
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={async () => {
                        try {
                          await updateDoc(doc(db, 'categories', c.id), { active: !c.active });
                          fetchAllAdminData();
                          onRefreshData();
                        } catch (err) {
                          logFirestoreError(err, OperationType.UPDATE, `categories/${c.id}`);
                          showToast(getFriendlyFirestoreErrorMessage(err, isFirebaseAdminLinked));
                        }
                      }}
                      className="px-2 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-[10px] font-bold cursor-pointer"
                    >
                      {c.active ? 'إخفاء' : 'إظهار'}
                    </button>
                    <button
                      onClick={() => {
                        setEditingCategory(c);
                        setCatName(c.name);
                        setCatDesc(c.description || '');
                        setCatImage(c.image || '');
                        setCatOrder(c.order || 1);
                        categoryFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      }}
                      className="p-1.5 text-gray-600 hover:text-rose-800 hover:bg-gray-100 rounded-lg cursor-pointer"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteCategory(c)}
                      className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== TAB 5B: Product Reviews Moderation ==================== */}
      {activeSubTab === 'reviews' && (isSuperAdmin || hasPermission('manage_products')) && (
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-200/90 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4">
            <div>
              <h2 className="text-lg font-black text-gray-900">إدارة ومراجعة تقييمات العملاء</h2>
              <p className="text-xs text-gray-500">
                متابعة آراء العملاء على المنتجات وحذف المراجعات غير اللائقة ({allReviews.length} تقييم)
              </p>
            </div>
            <button
              type="button"
              onClick={() => fetchAllProductReviews(products)}
              className="px-3.5 py-2 bg-gray-100 hover:bg-gray-200 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${reviewsLoading ? 'animate-spin' : ''}`} />
              <span>تحديث التقييمات</span>
            </button>
          </div>

          {reviewsLoading ? (
            <div className="text-center py-10 text-xs text-gray-500">جارٍ تحميل التقييمات...</div>
          ) : allReviews.length === 0 ? (
            <div className="text-center py-10 text-xs text-gray-400">
              لا توجد تقييمات مكتوبة على المنتجات بعد.
            </div>
          ) : (
            <div className="space-y-3">
              {allReviews.map((rev) => (
                <div
                  key={`${rev.productId}-${rev.id}`}
                  className="p-4 rounded-2xl border border-gray-200 bg-gray-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-black text-gray-900">{rev.userName}</span>
                      <span className="text-rose-800 font-bold bg-rose-50 px-2 py-0.5 rounded-lg">
                        {rev.productName}
                      </span>
                      <span className="text-amber-600 font-bold">★ {rev.rating}/5</span>
                      {rev.verifiedPurchase && (
                        <span className="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full text-[10px] font-bold">
                          مشتري مؤكد
                        </span>
                      )}
                    </div>
                    <p className="text-gray-700">{rev.comment}</p>
                    <span className="text-[10px] text-gray-400 block">
                      {new Date(rev.createdAt).toLocaleString('ar-YE')}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      openConfirm(
                        'حذف التقييم',
                        `هل تريد حذف تقييم «${rev.userName}» على منتج «${rev.productName}»؟`,
                        async () => {
                          try {
                            await deleteDoc(doc(db, 'products', rev.productId, 'reviews', rev.id));
                            setAllReviews((prev) =>
                              prev.filter(
                                (item) => !(item.id === rev.id && item.productId === rev.productId)
                              )
                            );
                            showToast('تم حذف التقييم بنجاح.');
                          } catch (err) {
                            logFirestoreError(
                              err,
                              OperationType.DELETE,
                              `products/${rev.productId}/reviews/${rev.id}`
                            );
                            showToast(
                              getFriendlyFirestoreErrorMessage(err, isFirebaseAdminLinked)
                            );
                          }
                        }
                      )
                    }
                    className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold rounded-xl flex items-center gap-1 cursor-pointer self-end sm:self-center shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>حذف</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 6: Customers & Contact Messages ==================== */}
      {activeSubTab === 'customers' && hasPermission('manage_customers') && (
        <AdminCustomersTab
          customers={customers}
          orders={orders}
          contactMessages={contactMessages}
          isSuperAdmin={isSuperAdmin}
          onAssignStaff={(u) => {
            setPrefillStaffUser(u);
            setRbacTargetSubTab('staff');
            setActiveSubTab('staff');
          }}
          onAssignAdmin={(u) => {
            setPrefillStaffUser(u);
            setRbacTargetSubTab('admins');
            setActiveSubTab('staff');
          }}
          onRefresh={fetchAllAdminData}
          showToast={showToast}
          onConfirmAction={openConfirm}
        />
      )}

      {/* ==================== TAB 7: Delivery Zones ==================== */}
      {activeSubTab === 'zones' && hasPermission('manage_zones') && (
        <AdminZonesTab
          zones={zones}
          onRefresh={() => {
            fetchAllAdminData();
            onRefreshData();
          }}
          showToast={showToast}
          onConfirmAction={openConfirm}
        />
      )}

      {/* ==================== TAB 8: Coupons ==================== */}
      {activeSubTab === 'coupons' && hasPermission('manage_coupons') && (
        <AdminCouponsTab
          coupons={coupons}
          onRefresh={fetchAllAdminData}
          showToast={showToast}
          onConfirmAction={openConfirm}
        />
      )}

      {/* ==================== TAB 9: Notifications Broadcaster ==================== */}
      {activeSubTab === 'notifications' && hasPermission('manage_notifications') && (
        <AdminNotificationsTab
          notifications={notifications}
          customers={customers}
          currentUserEmail={currentUser?.email || ADMIN_EMAIL}
          onRefresh={fetchAllAdminData}
          showToast={showToast}
        />
      )}

      {/* ==================== TAB 10: Banners & Homepage ==================== */}
      {activeSubTab === 'banners' && hasPermission('manage_banners') && (
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-200/90 shadow-sm space-y-5">
          <div className="border-b border-gray-100 pb-4">
            <h2 className="text-lg font-black text-gray-900">
              إدارة الإعلانات التسويقية وبنرات الصفحة الرئيسية
            </h2>
            <p className="text-xs text-gray-500">
              إضافة، تعديل، وتوجيه البنرات إلى قسم، منتج، صفحة توفير الروابط، أو رابط خارجي
            </p>
          </div>

          <form
            ref={bannerFormRef}
            onSubmit={handleSaveBanner}
            className="p-4 bg-gray-50 rounded-2xl border border-gray-200 space-y-3 text-xs"
          >
            <h4 className="font-bold text-gray-900">
              {editingBanner ? `تعديل البانر: ${editingBanner.title}` : '+ إضافة إعلان تسويقي جديد:'}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={bannerForm.title}
                onChange={(e) => setBannerForm({ ...bannerForm, title: e.target.value })}
                placeholder="عنوان الإعلان الرئيسي"
                className="px-3 py-2 border border-gray-300 rounded-xl bg-white"
              />
              <input
                type="text"
                value={bannerForm.subtitle}
                onChange={(e) => setBannerForm({ ...bannerForm, subtitle: e.target.value })}
                placeholder="العنوان الفرعي"
                className="px-3 py-2 border border-gray-300 rounded-xl bg-white"
              />
              <input
                type="text"
                value={bannerForm.badge}
                onChange={(e) => setBannerForm({ ...bannerForm, badge: e.target.value })}
                placeholder="شارة العرض (مثال: عرض الأسبوع)"
                className="px-3 py-2 border border-gray-300 rounded-xl bg-white"
              />
            </div>

            <ImageUploader
              mode="single"
              folder="banners"
              label="صورة البانر التسويقي"
              required
              hint="يفضل صورة أفقية عريضة"
              value={bannerForm.imageUrl}
              onChange={(url) => setBannerForm({ ...bannerForm, imageUrl: url })}
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={bannerForm.linkType}
                onChange={(e) =>
                  setBannerForm({
                    ...bannerForm,
                    linkType: e.target.value as any,
                    targetId: '',
                  })
                }
                className="px-3 py-2 border border-gray-300 rounded-xl bg-white font-bold"
              >
                <option value="category">توجيه إلى قسم</option>
                <option value="product">توجيه إلى منتج محدد</option>
                <option value="request_link">توجيه إلى صفحة اطلب بالرابط</option>
                <option value="external">رابط خارجي (URL)</option>
              </select>

              {bannerForm.linkType === 'category' && (
                <select
                  value={bannerForm.targetId}
                  onChange={(e) => setBannerForm({ ...bannerForm, targetId: e.target.value })}
                  className="px-3 py-2 border border-gray-300 rounded-xl bg-white font-bold"
                >
                  <option value="">كافة المنتجات</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}

              {bannerForm.linkType === 'product' && (
                <select
                  value={bannerForm.targetId}
                  onChange={(e) => setBannerForm({ ...bannerForm, targetId: e.target.value })}
                  className="px-3 py-2 border border-gray-300 rounded-xl bg-white font-bold"
                >
                  <option value="">اختر المنتج المستهدف</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              )}

              {bannerForm.linkType === 'external' && (
                <input
                  type="url"
                  value={bannerForm.targetId}
                  onChange={(e) => setBannerForm({ ...bannerForm, targetId: e.target.value })}
                  placeholder="https://..."
                  className="px-3 py-2 border border-gray-300 rounded-xl bg-white dir-ltr text-left"
                />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={savingBanner}
                  className="flex-1 bg-rose-800 hover:bg-rose-900 disabled:opacity-60 text-white font-bold py-2 px-4 rounded-xl cursor-pointer"
                >
                  {savingBanner
                    ? 'جارٍ النشر...'
                    : editingBanner
                    ? 'حفظ التعديل'
                    : 'نشر الإعلان'}
                </button>
                {editingBanner && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingBanner(null);
                      setBannerForm({
                        title: '',
                        subtitle: '',
                        imageUrl: '',
                        badge: 'عرض خاص',
                        linkType: 'category',
                        targetId: '',
                        order: banners.length + 1,
                        active: true,
                      });
                    }}
                    className="px-3 py-2 bg-gray-200 text-gray-700 font-bold rounded-xl cursor-pointer"
                  >
                    إلغاء
                  </button>
                )}
              </div>
            </div>
          </form>

          <div className="space-y-4">
            {banners.map((b) => (
              <div
                key={b.id}
                className="p-4 rounded-2xl border border-gray-200 flex flex-col sm:flex-row items-center justify-between gap-4 bg-gray-50/50"
              >
                <SmartImage
                  src={b.imageUrl}
                  alt={b.title}
                  className="w-full sm:w-44 h-24 rounded-xl object-cover"
                />
                <div className="flex-1 space-y-1 text-xs">
                  <div className="flex items-center gap-2">
                    <h4 className="font-bold text-gray-900 text-sm">{b.title}</h4>
                    {b.badge && (
                      <span className="bg-amber-400 text-gray-950 font-bold px-2 py-0.5 rounded text-[10px]">
                        {b.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-gray-500">{b.subtitle}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={async () => {
                      try {
                        await updateDoc(doc(db, 'banners', b.id), { active: !b.active });
                        fetchAllAdminData();
                        onRefreshData();
                      } catch (err) {
                        logFirestoreError(err, OperationType.UPDATE, `banners/${b.id}`);
                        showToast(getFriendlyFirestoreErrorMessage(err, isFirebaseAdminLinked));
                      }
                    }}
                    className={`text-xs font-bold px-2.5 py-1 rounded-lg cursor-pointer ${
                      b.active
                        ? 'text-emerald-700 bg-emerald-50'
                        : 'text-gray-500 bg-gray-200'
                    }`}
                  >
                    {b.active ? 'نشط' : 'مخفي'}
                  </button>
                  <button
                    onClick={() => {
                      setEditingBanner(b);
                      setBannerForm({
                        title: b.title,
                        subtitle: b.subtitle || '',
                        imageUrl: b.imageUrl,
                        badge: b.badge || '',
                        linkType: b.linkType || 'category',
                        targetId: b.targetId || '',
                        order: b.order || 1,
                        active: b.active,
                      });
                      bannerFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }}
                    className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg cursor-pointer"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDeleteBanner(b)}
                    className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== TAB 11: Admins & Staff RBAC (Super Admin Only) ==================== */}
      {activeSubTab === 'staff' && isSuperAdmin && (
        <AdminStaffTab
          adminList={adminList}
          staffList={staffList}
          customers={customers}
          prefillUser={prefillStaffUser}
          initialSubTab={rbacTargetSubTab}
          currentAdminEmail={currentUser?.email || PRIMARY_SUPER_ADMIN_EMAIL}
          isPrimarySuperAdmin={isPrimarySuperAdmin}
          onRefresh={() => {
            setPrefillStaffUser(null);
            fetchAllAdminData();
          }}
          showToast={showToast}
          onConfirmAction={openConfirm}
        />
      )}

      {/* ==================== TAB 12: Store Settings & Homepage Control ==================== */}
      {activeSubTab === 'settings' && hasPermission('manage_settings') && (
        <div className="bg-white rounded-3xl p-5 sm:p-7 border border-gray-200/90 shadow-sm space-y-6">
          <div className="border-b border-gray-100 pb-4">
            <h2 className="text-lg font-black text-gray-900">
              إعدادات متجر الوقزة، الدفع، والتحكم بالصفحة الرئيسية
            </h2>
            <p className="text-xs text-gray-500">
              تحديث رقم الهاتف والواتساب، وسائل الدفع، السياسات، ومحتوى الواجهة الرئيسية مباشرة
            </p>
          </div>

          <form onSubmit={handleSaveSettings} className="space-y-6 text-xs">
            {/* Store Info */}
            <div className="space-y-3">
              <h3 className="font-bold text-sm text-gray-900 flex items-center gap-2">
                <Sliders className="w-4 h-4 text-rose-800" />
                <span>هوية المتجر:</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">اسم المتجر</label>
                  <input
                    type="text"
                    required
                    value={settings.storeName}
                    onChange={(e) => setSettings({ ...settings, storeName: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">الشعار اللفظي</label>
                  <input
                    type="text"
                    required
                    value={settings.storeSlogan}
                    onChange={(e) => setSettings({ ...settings, storeSlogan: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                  />
                </div>
              </div>
            </div>

            {/* Contacts */}
            <div className="space-y-3 border-t pt-4">
              <h3 className="font-bold text-sm text-gray-900 flex items-center gap-2">
                <Phone className="w-4 h-4 text-emerald-700" />
                <span>أرقام التواصل:</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">رقم الهاتف</label>
                  <input
                    type="text"
                    required
                    value={settings.phone}
                    onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl font-mono text-left dir-ltr font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">رقم الواتساب</label>
                  <input
                    type="text"
                    required
                    value={settings.whatsapp}
                    onChange={(e) => setSettings({ ...settings, whatsapp: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl font-mono text-left dir-ltr font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">البريد الإلكتروني</label>
                  <input
                    type="email"
                    required
                    value={settings.email}
                    onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl font-mono text-left dir-ltr"
                  />
                </div>
              </div>
            </div>

            {/* Homepage Content Control */}
            <div className="space-y-3 border-t pt-4">
              <h3 className="font-bold text-sm text-gray-900 flex items-center gap-2">
                <LayoutTemplate className="w-4 h-4 text-rose-800" />
                <span>التحكم الكامل في محتوى الصفحة الرئيسية والشريط العلوي:</span>
              </h3>
              <div>
                <label className="block font-bold text-gray-700 mb-1">
                  نص شريط الإعلان العلوي
                </label>
                <input
                  type="text"
                  value={settings.announcementText || ''}
                  onChange={(e) =>
                    setSettings({ ...settings, announcementText: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {[
                  { key: 'showAnnouncementBar', label: 'إظهار الشريط الإعلاني العلوي' },
                  { key: 'showDealsSection', label: 'إظهار قسم العروض والتخفيضات' },
                  { key: 'showFeaturedSection', label: 'إظهار قسم المنتجات المميزة' },
                  { key: 'showBestSellersSection', label: 'إظهار قسم الأكثر مبيعاً' },
                  { key: 'showLatestSection', label: 'إظهار قسم وصل حديثاً' },
                  { key: 'showSourcingSection', label: 'إظهار قسم اطلب بالرابط' },
                ].map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center gap-2 p-2.5 rounded-xl bg-gray-50 border border-gray-200 cursor-pointer font-bold"
                  >
                    <input
                      type="checkbox"
                      checked={(settings as any)[item.key] !== false}
                      onChange={(e) =>
                        setSettings({ ...settings, [item.key]: e.target.checked })
                      }
                      className="rounded text-rose-800"
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Shipping & Payment Methods */}
            <div className="space-y-3 border-t pt-4">
              <h3 className="font-bold text-sm text-gray-900 flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-amber-700" />
                <span>الشحن ووسائل الدفع المتاحة:</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    الشحن الافتراضي ($)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={settings.defaultShippingCost}
                    onChange={(e) =>
                      setSettings({ ...settings, defaultShippingCost: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    حد الشحن المجاني ($)
                  </label>
                  <input
                    type="number"
                    value={settings.freeShippingThreshold}
                    onChange={(e) =>
                      setSettings({ ...settings, freeShippingThreshold: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl font-bold"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-1">
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.enableCod !== false}
                    onChange={(e) => setSettings({ ...settings, enableCod: e.target.checked })}
                    className="rounded text-rose-800"
                  />
                  <span>تفعيل الدفع عند الاستلام</span>
                </label>
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.enableBankTransfer !== false}
                    onChange={(e) =>
                      setSettings({ ...settings, enableBankTransfer: e.target.checked })
                    }
                    className="rounded text-rose-800"
                  />
                  <span>تفعيل التحويل البنكي / المحافظ</span>
                </label>
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(settings.enableOnlinePayment)}
                    onChange={(e) =>
                      setSettings({ ...settings, enableOnlinePayment: e.target.checked })
                    }
                    className="rounded text-rose-800"
                  />
                  <span>تفعيل الدفع الإلكتروني</span>
                </label>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">
                  بيانات الحسابات المصرفية والمحافظ
                </label>
                <textarea
                  rows={2}
                  value={settings.bankAccountDetails}
                  onChange={(e) =>
                    setSettings({ ...settings, bankAccountDetails: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                />
              </div>

              {settings.enableOnlinePayment && (
                <div className="space-y-2">
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-[11px] font-bold">
                    ملاحظة شفافة: خيار الدفع الإلكتروني الحالي يتيح للعميل إدخال رقم مرجع السداد للتحقق اليدوي فقط حتى يتم ربط مفاتيح بوابة دفع خارجية حقيقية (API).
                  </div>
                  <label className="block font-bold text-gray-700 mb-1">
                    تعليمات الدفع الإلكتروني
                  </label>
                  <textarea
                    rows={2}
                    value={settings.onlinePaymentInstructions || ''}
                    onChange={(e) =>
                      setSettings({ ...settings, onlinePaymentInstructions: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                  />
                </div>
              )}
            </div>

            {/* Policies */}
            <div className="space-y-3 border-t pt-4">
              <h3 className="font-bold text-sm text-gray-900 flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-rose-800" />
                <span>السياسات والشروط القانونية:</span>
              </h3>
              <div className="space-y-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    سياسة الاستبدال والاسترجاع
                  </label>
                  <textarea
                    rows={2}
                    value={settings.exchangePolicy}
                    onChange={(e) =>
                      setSettings({ ...settings, exchangePolicy: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">سياسة الخصوصية</label>
                  <textarea
                    rows={2}
                    value={settings.privacyPolicy}
                    onChange={(e) =>
                      setSettings({ ...settings, privacyPolicy: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    نبذة عن المتجر (صفحة «من نحن»)
                  </label>
                  <textarea
                    rows={2}
                    value={settings.aboutUs || ''}
                    onChange={(e) => setSettings({ ...settings, aboutUs: e.target.value })}
                    placeholder="اكتب نبذة تعريفية عن متجر الوقزة ورؤيته..."
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    شروط الاستخدام وخدمة توفير الروابط
                  </label>
                  <textarea
                    rows={2}
                    value={settings.terms}
                    onChange={(e) => setSettings({ ...settings, terms: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                  />
                </div>
              </div>
            </div>

            <div className="pt-4 border-t flex justify-end">
              <button
                type="submit"
                disabled={savingSettings}
                className="py-3 px-6 bg-rose-800 hover:bg-rose-900 disabled:opacity-60 text-white font-black rounded-xl text-xs flex items-center gap-2 cursor-pointer shadow-md"
              >
                <Save className="w-4 h-4" />
                <span>{savingSettings ? 'جارٍ الحفظ...' : 'حفظ إعدادات المتجر في السحابة'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== TAB 13: Security & Passcode (Super Admin Only) ==================== */}
      {activeSubTab === 'security' && isSuperAdmin && (
        <AdminSecurityTab
          showToast={showToast}
          onSessionTerminated={() => setCurrentTab('home')}
        />
      )}

      {/* ==================== TAB 14: Seed Data & Full Backup (Super Admin Only) ==================== */}
      {activeSubTab === 'seed' && isSuperAdmin && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
          <div className="bg-white rounded-3xl p-7 border border-gray-200/90 shadow-sm space-y-5 text-center flex flex-col justify-between">
            <div className="space-y-3">
              <div className="w-16 h-16 rounded-full bg-rose-50 text-rose-800 flex items-center justify-center mx-auto">
                <Database className="w-8 h-8" />
              </div>
              <div>
                <h2 className="text-lg font-black text-gray-900">تهيئة وتغذية البيانات السحابية</h2>
                <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                  إذا كانت مجموعات Firestore فارغة، يمكنك تهيئة الأقسام، المنتجات، مناطق التوصيل،
                  الكوبونات، والإعدادات بنقرة واحدة.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleTriggerSeed}
              className="py-3 px-6 bg-rose-800 hover:bg-rose-900 text-white font-bold text-xs rounded-xl shadow-md cursor-pointer"
            >
              تهيئة وتغذية المتجر الآن
            </button>
          </div>

          <div className="bg-white rounded-3xl p-7 border border-gray-200/90 shadow-sm space-y-5 text-center flex flex-col justify-between">
            <div className="space-y-3">
              <div className="w-16 h-16 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center mx-auto border border-amber-200">
                <Download className="w-8 h-8" />
              </div>
              <div>
                <h2 className="text-lg font-black text-gray-900">النسخ الاحتياطي والاستعادة (Backup)</h2>
                <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                  تصدير نسخة احتياطية كاملة بصيغة JSON لجميع بيانات المتجر، الطلبات، العملاء،
                  المسؤولين، والإعدادات، أو استعادة نسخة سابقة بأمان.
                </p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={handleExportBackup}
                disabled={backupLoading}
                className="flex-1 py-3 px-4 bg-gray-900 hover:bg-black text-white font-bold text-xs rounded-xl shadow-md cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4 text-amber-400" />
                <span>{backupLoading ? 'جارٍ التصدير...' : 'تصدير نسخة احتياطية كاملة'}</span>
              </button>

              <input
                ref={backupInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleRestoreBackupFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                disabled={restoreLoading}
                className="flex-1 py-3 px-4 bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 font-bold text-xs rounded-xl cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <Upload className="w-4 h-4 text-amber-800" />
                <span>{restoreLoading ? 'جارٍ الاستعادة...' : 'استعادة نسخة (JSON)'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
