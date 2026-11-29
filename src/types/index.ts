export type UserRole = 'customer' | 'staff' | 'admin' | 'super_admin';

export interface AdminMember {
  id: string;
  userId: string;
  email: string;
  displayName: string;
  role: 'admin' | 'super_admin';
  isPrimary?: boolean;
  active?: boolean;
  addedBy?: string;
  createdAt: string;
  updatedAt?: string;
}

export type StaffPermission =
  | 'manage_products'
  | 'manage_categories'
  | 'manage_orders'
  | 'manage_requests'
  | 'manage_customers'
  | 'manage_zones'
  | 'manage_coupons'
  | 'manage_notifications'
  | 'manage_banners'
  | 'view_reports'
  | 'manage_settings';

export interface StaffMember {
  id: string;
  userId: string;
  email: string;
  displayName: string;
  role: 'staff' | 'admin';
  permissions: StaffPermission[];
  active: boolean;
  addedBy?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface SavedAddress {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  governorate: string;
  city: string;
  area?: string;
  address: string;
  isDefault: boolean;
  createdAt: string;
}

export interface CartSyncItem {
  productId: string;
  quantity: number;
  selectedColor?: string;
  selectedSize?: string;
}

export interface UserProfile {
  userId: string;
  email: string;
  displayName: string;
  phoneNumber?: string;
  role: UserRole;
  governorate?: string;
  city?: string;
  address?: string;
  photoURL?: string;
  favoriteIds?: string[];
  cartItems?: CartSyncItem[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ProductSpecification {
  label: string;
  value: string;
}

export interface ProductReview {
  id: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  imageUrl?: string;
  verifiedPurchase?: boolean;
  createdAt: string;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  originalPrice?: number;
  costPrice?: number;
  discountPercentage?: number;
  categoryId: string;
  categoryName: string;
  brand?: string;
  sellerName?: string;
  sku?: string;
  images: string[];
  featured?: boolean;
  bestSeller?: boolean;
  latest?: boolean;
  inStock: boolean;
  stockCount: number;
  salesCount?: number;
  colors?: string[];
  sizes?: string[];
  specifications?: ProductSpecification[];
  rating?: number;
  reviewsCount?: number;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  description?: string;
  image: string;
  icon?: string;
  order: number;
  active: boolean;
}

export interface CartItem {
  product: Product;
  quantity: number;
  selectedColor?: string;
  selectedSize?: string;
}

export type OrderStatus =
  | 'new'
  | 'under_review'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export interface OrderItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  image: string;
  selectedColor?: string;
  selectedSize?: string;
}

export type PaymentMethod = 'cod' | 'bank_transfer' | 'online_payment';

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerPhone: string;
  governorate: string;
  city: string;
  area: string;
  address: string;
  notes?: string;
  items: OrderItem[];
  subtotal: number;
  discountAmount?: number;
  couponCode?: string;
  shippingCost: number;
  deliveryZoneId?: string;
  deliveryZoneName?: string;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus?: 'pending' | 'paid' | 'cod';
  paymentReference?: string;
  stockDeducted?: boolean;
  status: OrderStatus;
  adminNotes?: string;
  trackingNumber?: string;
  shippingCompany?: string;
  estimatedDeliveryDate?: string;
  returnStatus?: 'none' | 'requested' | 'approved' | 'rejected' | 'refunded';
  returnReason?: string;
  returnRequestedAt?: string;
  refundNotes?: string;
  createdAt: string;
  updatedAt?: string;
}

export type ProductRequestStatus =
  | 'new'
  | 'under_review'
  | 'price_quoted'
  | 'waiting_approval'
  | 'customer_approved'
  | 'sourcing'
  | 'completed'
  | 'unavailable'
  | 'cancelled';

export interface ProductRequest {
  id: string;
  userId: string;
  customerName: string;
  customerPhone: string;
  productUrl: string;
  productName?: string;
  quantity: number;
  colorOrSize?: string;
  imageUrl?: string;
  notes?: string;
  status: ProductRequestStatus;
  quotedPrice?: number;
  quotedShipping?: number;
  estimatedDays?: string;
  adminNotes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Banner {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  linkType: 'category' | 'product' | 'request_link' | 'external';
  targetId?: string;
  badge?: string;
  active: boolean;
  order: number;
}

export interface DeliveryZone {
  id: string;
  name: string;
  shippingFee: number;
  estimatedDays: string;
  active: boolean;
  order: number;
}

export type CouponType = 'percentage' | 'fixed' | 'free_shipping';

export interface Coupon {
  id: string;
  code: string;
  type: CouponType;
  value: number;
  minOrderAmount: number;
  maxUses?: number;
  usedCount?: number;
  expiresAt?: string;
  description?: string;
  active: boolean;
  createdAt: string;
}

export interface StoreSettings {
  storeName: string;
  storeSlogan: string;
  phone: string;
  whatsapp: string;
  email: string;
  defaultShippingCost: number;
  freeShippingThreshold: number;
  exchangePolicy: string;
  privacyPolicy: string;
  terms: string;
  aboutUs?: string;
  bankAccountDetails: string;
  enableCod?: boolean;
  enableBankTransfer?: boolean;
  enableOnlinePayment?: boolean;
  onlinePaymentInstructions?: string;
  announcementText?: string;
  showAnnouncementBar?: boolean;
  showDealsSection?: boolean;
  showBestSellersSection?: boolean;
  showLatestSection?: boolean;
  showFeaturedSection?: boolean;
  showSourcingSection?: boolean;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  date: string;
  read: boolean;
  type: 'order' | 'request' | 'promo' | 'system';
  link?: string;
  targetUserId?: string;
  createdAt?: string;
  createdBy?: string;
}

export interface ContactMessage {
  id: string;
  userId?: string;
  name: string;
  phone: string;
  message: string;
  status: 'new' | 'resolved';
  createdAt: string;
}
