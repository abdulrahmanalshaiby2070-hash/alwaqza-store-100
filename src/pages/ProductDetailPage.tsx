import React, { useState, useEffect } from 'react';
import {
  Heart,
  ShoppingCart,
  Zap,
  Star,
  Truck,
  ShieldCheck,
  RefreshCw,
  Share2,
  ArrowLeft,
  Maximize2,
  X,
  MessageSquarePlus,
  CheckCircle2,
  Tag,
  Store,
  TrendingUp,
} from 'lucide-react';
import { collection, onSnapshot, addDoc, query, where, getDocs } from 'firebase/firestore';
import {
  db,
  logFirestoreError,
  getFriendlyFirestoreErrorMessage,
  OperationType,
} from '../lib/firebase';
import { Order, Product, ProductReview } from '../types';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { ProductCard } from '../components/common/ProductCard';
import { SmartImage } from '../components/common/SmartImage';
import { ImageUploader } from '../components/common/ImageUploader';

interface ProductDetailPageProps {
  product: Product;
  allProducts: Product[];
  onSelectProduct: (product: Product) => void;
  setCurrentTab: (tab: string) => void;
  onOpenAuth?: () => void;
}

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({
  product,
  allProducts,
  onSelectProduct,
  setCurrentTab,
  onOpenAuth,
}) => {
  const { addToCart, toggleFavorite, isFavorite, showToast } = useCart();
  const { currentUser, userProfile } = useAuth();

  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [selectedColor, setSelectedColor] = useState(product.colors?.[0] || '');
  const [selectedSize, setSelectedSize] = useState(product.sizes?.[0] || '');
  const [quantity, setQuantity] = useState(1);
  const [zoomOpen, setZoomOpen] = useState(false);

  // Reviews & Verified Purchase State
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewImageUrl, setReviewImageUrl] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [hasPurchasedProduct, setHasPurchasedProduct] = useState(false);

  useEffect(() => {
    setSelectedImageIndex(0);
    setSelectedColor(product.colors?.[0] || '');
    setSelectedSize(product.sizes?.[0] || '');
    setQuantity(1);
    setZoomOpen(false);
    setReviewComment('');
    setReviewImageUrl('');
    setReviewRating(5);
  }, [product.id]);

  // Listen to live product reviews
  useEffect(() => {
    if (!product.id || product.id.startsWith('init-prod-')) {
      setReviews([]);
      return;
    }

    const unsubscribe = onSnapshot(
      collection(db, 'products', product.id, 'reviews'),
      (snap) => {
        const list: ProductReview[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() } as ProductReview));
        list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setReviews(list);
      },
      () => {
        setReviews([]);
      }
    );

    return () => unsubscribe();
  }, [product.id]);

  // Verify if signed-in customer actually purchased this product
  useEffect(() => {
    let active = true;
    if (!currentUser || product.id.startsWith('init-prod-')) {
      setHasPurchasedProduct(false);
      return;
    }

    (async () => {
      try {
        const snap = await getDocs(
          query(collection(db, 'orders'), where('userId', '==', currentUser.uid))
        );
        let bought = false;
        snap.forEach((d) => {
          const order = d.data() as Order;
          if (
            order.status !== 'cancelled' &&
            order.items?.some((it) => it.productId === product.id)
          ) {
            bought = true;
          }
        });
        if (active) setHasPurchasedProduct(bought);
      } catch {
        if (active) setHasPurchasedProduct(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [currentUser?.uid, product.id]);

  const favorited = isFavorite(product.id);
  const available = product.inStock && (product.stockCount ?? 0) > 0;
  const maxStock = available ? Math.max(1, product.stockCount || 1) : 1;
  const hasAlreadyReviewed = Boolean(
    currentUser && reviews.some((r) => r.userId === currentUser.uid)
  );

  // Similar products (same category)
  const similarProducts = allProducts
    .filter((p) => p.categoryId === product.categoryId && p.id !== product.id)
    .slice(0, 4);

  // Recommended products (other categories, featured or bestSeller)
  const recommendedProducts = allProducts
    .filter(
      (p) =>
        p.id !== product.id &&
        p.categoryId !== product.categoryId &&
        (p.featured || p.bestSeller)
    )
    .slice(0, 4);

  const handleAddToCart = () => {
    if (!available) return;
    addToCart(product, quantity, selectedColor, selectedSize);
  };

  const handleBuyNow = () => {
    if (!available) return;
    const added = addToCart(product, quantity, selectedColor, selectedSize);
    if (added) {
      setCurrentTab('checkout');
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: product.name,
          text: `شاهد «${product.name}» على متجر الوقزة!`,
          url: window.location.href,
        });
        return;
      } catch {
        // Fallback or cancelled
      }
    }
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(window.location.href);
        showToast('تم نسخ رابط المنتج إلى الحافظة!');
      } else {
        showToast('رابط المنتج جاهز للمشاركة.');
      }
    } catch {
      showToast('تعذر نسخ الرابط تلقائياً.');
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      if (onOpenAuth) onOpenAuth();
      return;
    }
    if (hasAlreadyReviewed) {
      showToast('لقد قمت بتقييم هذا المنتج مسبقاً — شكراً لمشاركتك!');
      return;
    }
    if (!reviewComment.trim() || product.id.startsWith('init-prod-')) return;

    setSubmittingReview(true);
    try {
      const payload: Record<string, any> = {
        userId: currentUser.uid,
        userName: userProfile?.displayName || currentUser.displayName || 'عميل متجر الوقزة',
        rating: reviewRating,
        comment: reviewComment.trim(),
        verifiedPurchase: hasPurchasedProduct,
        createdAt: new Date().toISOString(),
      };
      if (reviewImageUrl.trim()) {
        payload.imageUrl = reviewImageUrl.trim();
      }
      await addDoc(collection(db, 'products', product.id, 'reviews'), payload);
      setReviewComment('');
      setReviewImageUrl('');
      setReviewRating(5);
      showToast('شكراً لك! تم نشر تقييمك بنجاح.');
    } catch (err) {
      logFirestoreError(err, OperationType.CREATE, `products/${product.id}/reviews`);
      showToast(getFriendlyFirestoreErrorMessage(err));
    } finally {
      setSubmittingReview(false);
    }
  };

  const liveRatingDisplay =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
      : product.rating || '4.9';

  const liveReviewsCount = (product.reviewsCount || 0) + reviews.length;

  return (
    <div className="space-y-8 pb-12">
      {/* Back button */}
      <button
        type="button"
        onClick={() => setCurrentTab('products')}
        className="text-xs font-bold text-gray-700 hover:text-rose-800 flex items-center gap-1.5 py-2 px-3 rounded-xl bg-white border border-gray-200 shadow-xs cursor-pointer active:scale-95 transition-transform"
      >
        <ArrowLeft className="w-4 h-4 rotate-180" />
        <span>العودة للمنتجات</span>
      </button>

      {/* Main Product Card */}
      <div className="bg-white rounded-3xl p-3.5 sm:p-8 border border-gray-200/90 shadow-sm grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8 items-start">
        {/* Image Gallery */}
        <div className="space-y-3">
          <div className="relative aspect-square w-full rounded-2xl overflow-hidden bg-gray-50 border border-gray-100 group">
            <SmartImage
              src={product.images?.[selectedImageIndex] || product.images?.[0]}
              alt={product.name}
              className="w-full h-full object-contain p-3 sm:p-4 group-hover:scale-105 transition-transform duration-300"
            />

            {/* Badges */}
            <div className="absolute top-2.5 right-2.5 flex flex-col gap-1.5">
              {product.discountPercentage && product.discountPercentage > 0 && (
                <span className="bg-rose-800 text-white text-[11px] sm:text-xs font-black px-2.5 py-1 rounded-xl shadow-md">
                  خصم {product.discountPercentage}%
                </span>
              )}
              {product.featured && (
                <span className="bg-amber-400 text-gray-950 text-[11px] sm:text-xs font-black px-2.5 py-1 rounded-xl shadow-md">
                  مميز ⭐
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              className="absolute bottom-2.5 left-2.5 p-2 bg-white/90 backdrop-blur-xs text-gray-700 hover:text-rose-800 rounded-xl shadow-md cursor-pointer transition-colors active:scale-90"
              title="تكبير الصورة"
              aria-label="تكبير الصورة"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>

          {product.images && product.images.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
              {product.images.map((img, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setSelectedImageIndex(i)}
                  className={`w-16 h-16 sm:w-18 sm:h-18 rounded-xl overflow-hidden border-2 transition-all shrink-0 bg-gray-50 p-1 cursor-pointer active:scale-95 ${
                    selectedImageIndex === i
                      ? 'border-rose-800 shadow-sm ring-2 ring-rose-200'
                      : 'border-gray-200 opacity-70 hover:opacity-100'
                  }`}
                >
                  <SmartImage src={img} alt="" className="w-full h-full object-cover rounded-lg" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Details & Actions */}
        <div className="space-y-5">
          <div>
            <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-rose-800 bg-rose-50 px-3 py-1 rounded-lg">
                  {product.categoryName}
                </span>
                {product.brand && (
                  <span className="text-xs font-bold text-gray-600 bg-gray-100 px-2.5 py-1 rounded-lg flex items-center gap-1">
                    <Tag className="w-3 h-3" />
                    {product.brand}
                  </span>
                )}
                <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg flex items-center gap-1">
                  <Store className="w-3 h-3" />
                  البائع: {product.sellerName || 'متجر الوقزة المعتمد'}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleShare}
                  className="p-2 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-xl transition-colors cursor-pointer"
                  title="مشاركة المنتج"
                >
                  <Share2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => toggleFavorite(product.id)}
                  className={`p-2 rounded-xl transition-colors cursor-pointer ${
                    favorited
                      ? 'bg-rose-50 text-rose-800'
                      : 'text-gray-500 hover:text-rose-800 hover:bg-gray-100'
                  }`}
                  title={favorited ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
                >
                  <Heart className={`w-4 h-4 ${favorited ? 'fill-current' : ''}`} />
                </button>
              </div>
            </div>

            <h1 className="text-xl sm:text-2xl font-black text-gray-900 leading-tight">
              {product.name}
            </h1>

            {/* Rating, Sales Count & Stock */}
            <div className="flex flex-wrap items-center gap-2.5 mt-2 text-xs">
              <div className="flex items-center text-amber-500 font-bold">
                <Star className="w-4 h-4 fill-current mr-1" />
                <span>{liveRatingDisplay}</span>
              </div>
              <span className="text-gray-400">•</span>
              <span className="text-gray-500">({liveReviewsCount} تقييم)</span>
              {typeof product.salesCount === 'number' && product.salesCount > 0 && (
                <>
                  <span className="text-gray-400">•</span>
                  <span className="text-amber-700 font-bold flex items-center gap-1">
                    <TrendingUp className="w-3.5 h-3.5" />
                    تم بيع {product.salesCount}+
                  </span>
                </>
              )}
              <span className="text-gray-400">•</span>
              <span className={`font-bold ${available ? 'text-emerald-700' : 'text-rose-700'}`}>
                {available
                  ? `متوفر بالمخزن (${product.stockCount} قطعة)`
                  : 'نفدت الكمية حالياً'}
              </span>
              {product.sku && (
                <>
                  <span className="text-gray-400">•</span>
                  <span className="text-[11px] font-mono text-gray-400">SKU: {product.sku}</span>
                </>
              )}
            </div>
          </div>

          {/* Pricing Box */}
          <div className="bg-rose-50/70 border border-rose-200/80 rounded-2xl p-4 flex items-baseline justify-between tabular-nums">
            <div className="space-y-0.5">
              <span className="text-[11px] text-gray-500 block">السعر الحالي المعتمد:</span>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-black text-rose-900">${product.price}</span>
                {product.originalPrice && product.originalPrice > product.price && (
                  <span className="text-sm text-gray-400 line-through">${product.originalPrice}</span>
                )}
              </div>
            </div>

            {product.originalPrice && product.originalPrice > product.price && (
              <div className="text-left">
                <span className="text-xs font-black text-rose-800 bg-white px-2.5 py-1 rounded-xl border border-rose-200 shadow-xs block">
                  وفر ${(product.originalPrice - product.price).toFixed(2)}
                </span>
              </div>
            )}
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <h4 className="text-xs font-bold text-gray-900">الوصف:</h4>
            <p className="text-xs sm:text-sm text-gray-600 leading-relaxed whitespace-pre-line">
              {product.description}
            </p>
          </div>

          {/* Technical Specifications Table */}
          {product.specifications && product.specifications.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-gray-900">المواصفات الفنية:</h4>
              <div className="rounded-2xl border border-gray-200 overflow-hidden divide-y divide-gray-100 text-xs">
                {product.specifications.map((spec, idx) => (
                  <div key={idx} className="grid grid-cols-3 bg-white">
                    <span className="col-span-1 bg-gray-50 px-3 py-2 font-bold text-gray-700">
                      {spec.label}
                    </span>
                    <span className="col-span-2 px-3 py-2 text-gray-600">{spec.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Colors */}
          {product.colors && product.colors.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-gray-800">اللون:</span>
                <span className="text-rose-800">{selectedColor}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {product.colors.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setSelectedColor(c)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      selectedColor === c
                        ? 'bg-rose-800 text-white border-rose-800 shadow-xs'
                        : 'bg-white text-gray-700 border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Sizes */}
          {product.sizes && product.sizes.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-gray-800">المقاس:</span>
                <span className="text-rose-800">{selectedSize}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {product.sizes.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSelectedSize(s)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      selectedSize === s
                        ? 'bg-rose-800 text-white border-rose-800 shadow-xs'
                        : 'bg-white text-gray-700 border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quantity Controls */}
          <div className="flex items-center gap-4 pt-1">
            <span className="text-xs font-bold text-gray-800">الكمية:</span>
            <div className="flex items-center border border-gray-300 rounded-xl bg-gray-50 overflow-hidden">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="px-3 py-1.5 text-gray-700 hover:bg-gray-200 font-bold transition-colors cursor-pointer"
              >
                -
              </button>
              <span className="w-10 text-center font-bold text-xs text-gray-900 bg-white py-1.5">
                {quantity}
              </span>
              <button
                type="button"
                disabled={!available || quantity >= maxStock}
                onClick={() => setQuantity((q) => Math.min(maxStock, q + 1))}
                className="px-3 py-1.5 text-gray-700 hover:bg-gray-200 font-bold transition-colors cursor-pointer disabled:opacity-40"
              >
                +
              </button>
            </div>
            {available && (
              <span className="text-[11px] text-gray-400">الحد الأقصى: {maxStock}</span>
            )}
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3">
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={!available}
              className={`py-3 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                available
                  ? 'bg-white border-2 border-rose-800 text-rose-900 hover:bg-rose-50 shadow-xs'
                  : 'bg-gray-100 text-gray-400 border border-gray-200 cursor-not-allowed'
              }`}
            >
              <ShoppingCart className="w-4 h-4 text-rose-800" />
              <span>أضف إلى السلة</span>
            </button>

            <button
              type="button"
              onClick={handleBuyNow}
              disabled={!available}
              className={`py-3 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                available
                  ? 'bg-rose-800 hover:bg-rose-900 text-white shadow-md active:scale-95'
                  : 'bg-gray-200 text-gray-400 cursor-not-allowed'
              }`}
            >
              <Zap className="w-4 h-4 fill-amber-300 text-amber-300" />
              <span>اطلب الآن مباشرة</span>
            </button>
          </div>

          {/* Delivery & Trust Perks */}
          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-gray-100 text-[11px] text-gray-600">
            <div className="flex flex-col items-center text-center p-2 rounded-xl bg-gray-50">
              <Truck className="w-4 h-4 text-rose-800 mb-1" />
              <span className="font-bold">توصيل سريع</span>
              <span className="text-[10px] text-gray-400">خلال 24-48 ساعة</span>
            </div>
            <div className="flex flex-col items-center text-center p-2 rounded-xl bg-gray-50">
              <ShieldCheck className="w-4 h-4 text-rose-800 mb-1" />
              <span className="font-bold">دفع عند الاستلام</span>
              <span className="text-[10px] text-gray-400">عاين وادفع بأمان</span>
            </div>
            <div className="flex flex-col items-center text-center p-2 rounded-xl bg-gray-50">
              <RefreshCw className="w-4 h-4 text-rose-800 mb-1" />
              <span className="font-bold">ضمان الاستبدال</span>
              <span className="text-[10px] text-gray-400">خلال 3 أيام</span>
            </div>
          </div>
        </div>
      </div>

      {/* Customer Reviews Section */}
      {!product.id.startsWith('init-prod-') && (
        <div className="bg-white rounded-3xl p-5 sm:p-8 border border-gray-200/90 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-100 pb-4">
            <div>
              <h3 className="text-lg font-black text-gray-900">تقييمات وآراء العملاء</h3>
              <p className="text-xs text-gray-500">
                متوسط التقييم: {liveRatingDisplay} من 5 ({reviews.length} مراجعة مكتوبة)
              </p>
            </div>
          </div>

          {/* Add Review Form or Duplicate Guard */}
          {hasAlreadyReviewed ? (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-xs text-emerald-900 font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>شكراً لك! لقد أضفت تقييمك لهذا المنتج مسبقاً (يسمح بتقييم واحد لكل عميل).</span>
            </div>
          ) : (
            <form
              onSubmit={handleSubmitReview}
              className="bg-gray-50 rounded-2xl p-4 border border-gray-200 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
                  <MessageSquarePlus className="w-4 h-4 text-rose-800" />
                  <span>أضف تقييمك لهذا المنتج:</span>
                  {hasPurchasedProduct && (
                    <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                      تم التحقق من شرائك ✓
                    </span>
                  )}
                </label>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      className="p-0.5 cursor-pointer"
                    >
                      <Star
                        className={`w-5 h-5 ${
                          star <= reviewRating ? 'text-amber-500 fill-current' : 'text-gray-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder={
                    currentUser
                      ? 'شاركنا تجربتك وجودة المنتج...'
                      : 'سجل دخولك لإضافة تقييم ومراجعة...'
                  }
                  className="flex-1 px-3 py-2 text-xs bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-rose-800 focus:outline-hidden"
                />
                <button
                  type="submit"
                  disabled={submittingReview || (!reviewComment.trim() && Boolean(currentUser))}
                  className="bg-rose-800 hover:bg-rose-900 text-white text-xs font-bold px-5 py-2 rounded-xl cursor-pointer disabled:opacity-50 shrink-0"
                >
                  {currentUser ? (submittingReview ? 'جارٍ النشر...' : 'نشر التقييم') : 'دخول للتقييم'}
                </button>
              </div>
              {currentUser && (
                <ImageUploader
                  mode="single"
                  compact
                  folder="reviews"
                  label="إرفاق صورة مع التقييم (اختياري)"
                  value={reviewImageUrl}
                  onChange={setReviewImageUrl}
                />
              )}
            </form>
          )}

          {/* Reviews List */}
          {reviews.length === 0 ? (
            <p className="text-xs text-gray-400 text-center py-4">
              لا توجد مراجعات مكتوبة بعد — كن أول من يقيم هذا المنتج!
            </p>
          ) : (
            <div className="space-y-3">
              {reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="p-4 rounded-2xl border border-gray-100 bg-gray-50/50 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-xs text-gray-900">{rev.userName}</span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-bold flex items-center gap-0.5 ${
                          rev.verifiedPurchase
                            ? 'text-emerald-800 bg-emerald-100'
                            : 'text-gray-600 bg-gray-100'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        {rev.verifiedPurchase ? 'مشتري مؤكد' : 'عميل مسجل'}
                      </span>
                    </div>
                    <span className="text-[10px] text-gray-400">
                      {new Date(rev.createdAt).toLocaleDateString('ar-YE')}
                    </span>
                  </div>
                  <div className="flex items-center gap-0.5 text-amber-500">
                    {Array.from({ length: rev.rating }).map((_, idx) => (
                      <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                    ))}
                  </div>
                  <p className="text-xs text-gray-700 leading-relaxed">{rev.comment}</p>
                  {rev.imageUrl && (
                    <SmartImage
                      src={rev.imageUrl}
                      alt={`صورة تقييم ${rev.userName}`}
                      className="w-24 h-24 rounded-xl object-cover border border-gray-200 mt-1"
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Similar Products */}
      {similarProducts.length > 0 && (
        <div className="space-y-4 pt-2">
          <h3 className="text-lg font-black text-gray-900">منتجات مشابهة قد تعجبك</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            {similarProducts.map((p) => (
              <ProductCard key={p.id} product={p} onSelect={onSelectProduct} />
            ))}
          </div>
        </div>
      )}

      {/* Recommended Products */}
      {recommendedProducts.length > 0 && (
        <div className="space-y-4 pt-2">
          <h3 className="text-lg font-black text-gray-900">منتجات مقترحة لك من متجر الوقزة</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            {recommendedProducts.map((p) => (
              <ProductCard key={p.id} product={p} onSelect={onSelectProduct} />
            ))}
          </div>
        </div>
      )}

      {/* Zoom Modal */}
      {zoomOpen && (
        <div
          onClick={() => setZoomOpen(false)}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 cursor-zoom-out"
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            className="absolute top-4 left-4 p-2 text-white bg-white/10 rounded-full hover:bg-white/20 cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-6 h-6" />
          </button>
          <SmartImage
            src={product.images?.[selectedImageIndex] || product.images?.[0]}
            alt={product.name}
            className="max-w-full max-h-[85vh] object-contain rounded-2xl"
          />
        </div>
      )}
    </div>
  );
};
