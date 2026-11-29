import React, { useState } from 'react';
import {
  Trash2,
  Plus,
  Minus,
  ShoppingBag,
  ArrowLeft,
  ShieldCheck,
  Truck,
  CheckCircle2,
  X,
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { Product } from '../types';
import { SmartImage } from '../components/common/SmartImage';
import { ProductCard } from '../components/common/ProductCard';

interface CartPageProps {
  setCurrentTab: (tab: string) => void;
  allProducts?: Product[];
  onSelectProduct?: (p: Product) => void;
}

export const CartPage: React.FC<CartPageProps> = ({
  setCurrentTab,
  allProducts = [],
  onSelectProduct,
}) => {
  const {
    cart,
    updateQuantity,
    removeFromCart,
    clearCart,
    subtotal,
    shippingCost,
    freeShippingThreshold,
    discount,
    applyCoupon,
    removeCoupon,
    couponCode,
    total,
  } = useCart();

  const [couponInput, setCouponInput] = useState('');
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim() || applyingCoupon) return;
    setApplyingCoupon(true);
    try {
      const ok = await applyCoupon(couponInput);
      if (ok) {
        setCouponInput('');
      }
    } finally {
      setApplyingCoupon(false);
    }
  };

  const progressToFreeShipping =
    freeShippingThreshold > 0
      ? Math.min(100, Math.round((subtotal / freeShippingThreshold) * 100))
      : 100;
  const remainingForFree =
    freeShippingThreshold > 0 ? Math.max(0, Number((freeShippingThreshold - subtotal).toFixed(2))) : 0;

  const cartIds = new Set(cart.map((i) => i.product.id));
  const suggestedProducts = allProducts
    .filter((p) => !cartIds.has(p.id) && p.inStock && (p.featured || p.bestSeller))
    .slice(0, 4);

  if (cart.length === 0) {
    return (
      <div className="space-y-12 pb-12">
        <div className="max-w-md mx-auto py-16 text-center space-y-4">
          <div className="w-20 h-20 rounded-full bg-rose-50 text-rose-800 flex items-center justify-center mx-auto">
            <ShoppingBag className="w-10 h-10" />
          </div>
          <h2 className="text-xl font-black text-gray-900">سلة مشترياتك فارغة حالياً</h2>
          <p className="text-xs text-gray-500">
            لم تقم بإضافة أي منتجات إلى سلتك بعد. تصفح أحدث المنتجات والعروض بمتجر الوقزة!
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => setCurrentTab('products')}
              className="bg-rose-800 hover:bg-rose-900 text-white font-bold text-xs px-6 py-3 rounded-xl shadow-md transition-all cursor-pointer"
            >
              تصفح المنتجات الآن
            </button>
          </div>
        </div>

        {suggestedProducts.length > 0 && onSelectProduct && (
          <div className="space-y-4">
            <h3 className="text-lg font-black text-gray-900">منتجات مقترحة قد تعجبك</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
              {suggestedProducts.map((p) => (
                <ProductCard key={p.id} product={p} onSelect={onSelectProduct} />
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-black text-gray-900">سلة المشتريات</h2>
          <p className="text-xs text-gray-500">لديك ({cart.length}) منتجات مختلفة في السلة</p>
        </div>
        <button
          type="button"
          onClick={clearCart}
          className="text-xs font-bold text-rose-700 hover:text-rose-900 flex items-center gap-1 cursor-pointer bg-rose-50 px-3 py-1.5 rounded-xl border border-rose-200"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>تفريغ السلة</span>
        </button>
      </div>

      {/* Free Shipping Alert Bar */}
      {freeShippingThreshold > 0 && (
        <div className="bg-white rounded-2xl p-4 border border-gray-200/90 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5 font-bold text-gray-800">
              <Truck className="w-4 h-4 text-rose-800" />
              {remainingForFree === 0 ? (
                <span className="text-emerald-700">تهانينا! لقد حصلت على شحن مجاني لطلبك 🚚✨</span>
              ) : (
                <span>
                  أضف منتجات بقيمة <strong className="text-rose-800">${remainingForFree}</strong> للحصول على شحن مجاني!
                </span>
              )}
            </div>
            <span className="font-bold text-gray-500">{progressToFreeShipping}%</span>
          </div>
          <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${
                progressToFreeShipping >= 100 ? 'bg-emerald-500' : 'bg-rose-800'
              }`}
              style={{ width: `${progressToFreeShipping}%` }}
            />
          </div>
        </div>
      )}

      {/* Grid: Cart Items + Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Items List */}
        <div className="lg:col-span-2 space-y-3">
          {cart.map((item, index) => {
            const maxStock = item.product.inStock ? Math.max(1, item.product.stockCount || 1) : 1;
            return (
              <div
                key={`${item.product.id}-${item.selectedColor}-${item.selectedSize}-${index}`}
                className="bg-white rounded-2xl p-3 sm:p-4 border border-gray-200/90 shadow-xs flex items-center gap-3 sm:gap-4 hover:border-gray-300 transition-colors"
              >
                <div className="w-16 h-16 sm:w-24 sm:h-24 rounded-xl overflow-hidden bg-gray-50 shrink-0 border border-gray-100 p-0.5 sm:p-1">
                  <SmartImage
                    src={item.product.images?.[0]}
                    alt={item.product.name}
                    className="w-full h-full object-cover rounded-lg"
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold text-xs sm:text-sm text-gray-900 line-clamp-2 leading-snug">
                      {item.product.name}
                    </h3>
                    <button
                      type="button"
                      onClick={() => removeFromCart(index)}
                      className="text-gray-400 hover:text-rose-800 p-1 rounded-lg transition-colors cursor-pointer"
                      title="حذف"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-gray-500">
                    {item.selectedColor && (
                      <span className="bg-gray-100 px-2 py-0.5 rounded">
                        اللون: {item.selectedColor}
                      </span>
                    )}
                    {item.selectedSize && (
                      <span className="bg-gray-100 px-2 py-0.5 rounded">
                        المقاس: {item.selectedSize}
                      </span>
                    )}
                    <span className="text-[10px] text-gray-400">المتوفر: {maxStock}</span>
                  </div>

                  <div className="flex items-center justify-between mt-3 pt-2 border-t border-gray-100">
                    <span className="text-sm sm:text-base font-black text-rose-900 tabular-nums">
                      ${(item.product.price * item.quantity).toFixed(2)}
                      {item.quantity > 1 && (
                        <span className="text-[10px] text-gray-400 font-normal mr-1">
                          (${item.product.price} للقطعة)
                        </span>
                      )}
                    </span>

                    <div className="flex items-center border border-gray-200 rounded-xl bg-gray-50">
                      <button
                        type="button"
                        onClick={() => updateQuantity(index, item.quantity - 1)}
                        className="p-1 sm:px-2 text-gray-600 hover:bg-gray-200 rounded-r-xl transition-colors cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-8 text-center text-xs font-bold text-gray-800">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(index, item.quantity + 1)}
                        disabled={item.quantity >= maxStock}
                        className="p-1 sm:px-2 text-gray-600 hover:bg-gray-200 rounded-l-xl transition-colors cursor-pointer disabled:opacity-40"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Order Summary Card */}
        <div className="bg-white rounded-3xl p-6 border border-gray-200/90 shadow-sm space-y-5">
          <h3 className="font-black text-base text-gray-900 border-b border-gray-100 pb-3">
            ملخص الطلب
          </h3>

          {/* Coupon Code Input */}
          <form onSubmit={handleApplyCoupon} className="space-y-1.5">
            <label className="block text-xs font-bold text-gray-700">كوبون الخصم</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="أدخل الكود (مثل: WAQZA10)"
                className="flex-1 px-3 py-2 text-xs border border-gray-300 rounded-xl focus:ring-2 focus:ring-rose-800 focus:outline-hidden uppercase"
              />
              <button
                type="submit"
                disabled={applyingCoupon}
                className="bg-gray-900 hover:bg-black text-white text-xs font-bold px-3 py-2 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
              >
                {applyingCoupon ? '...' : 'تطبيق'}
              </button>
            </div>
            {couponCode && (
              <div className="flex items-center justify-between text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 rounded-xl mt-1">
                <span className="flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  تم تفعيل الكوبون «{couponCode}»
                </span>
                <button
                  type="button"
                  onClick={removeCoupon}
                  className="text-rose-700 hover:text-rose-900 p-0.5 cursor-pointer"
                  title="إزالة الكوبون"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </form>

          {/* Totals Breakdown */}
          <div className="space-y-2.5 text-xs text-gray-600 border-t border-gray-100 pt-3 tabular-nums">
            <div className="flex justify-between">
              <span>المجموع الفرعي للمنتجات:</span>
              <span className="font-bold text-gray-900">${subtotal}</span>
            </div>

            {discount > 0 && (
              <div className="flex justify-between text-emerald-600 font-bold">
                <span>قيمة الخصم:</span>
                <span>-${discount}</span>
              </div>
            )}

            <div className="flex justify-between">
              <span>رسوم التوصيل (تُحدد بالمنطقة):</span>
              <span className="font-bold text-gray-900">
                {shippingCost === 0 ? (
                  <span className="text-emerald-600">مجاناً</span>
                ) : (
                  `$${shippingCost}`
                )}
              </span>
            </div>

            <div className="flex justify-between text-base font-black text-gray-900 border-t border-gray-200 pt-3">
              <span>الإجمالي النهائي:</span>
              <span className="text-rose-900">${total}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setCurrentTab('checkout')}
            className="w-full py-3.5 px-4 bg-rose-800 hover:bg-rose-900 text-white font-black text-sm rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-2"
          >
            <span>متابعة إتمام الطلب</span>
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center justify-center gap-2 text-[11px] text-gray-500 text-center">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>تسوق آمن، وتأكيد فوري للطلبية</span>
          </div>
        </div>
      </div>

      {/* Suggested Products */}
      {suggestedProducts.length > 0 && onSelectProduct && (
        <div className="space-y-4 pt-4">
          <h3 className="text-lg font-black text-gray-900">منتجات مقترحة قد تعجبك</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            {suggestedProducts.map((p) => (
              <ProductCard key={p.id} product={p} onSelect={onSelectProduct} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
