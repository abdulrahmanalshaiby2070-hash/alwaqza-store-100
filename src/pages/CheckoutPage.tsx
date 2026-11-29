import React, { useState, useEffect } from 'react';
import {
  CreditCard,
  Banknote,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  MapPin,
  User,
  Globe,
  BookmarkCheck,
  Clock,
} from 'lucide-react';
import {
  collection,
  addDoc,
  doc,
  getDoc,
  updateDoc,
  onSnapshot,
} from 'firebase/firestore';
import {
  db,
  logFirestoreError,
  getFriendlyFirestoreErrorMessage,
  OperationType,
} from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import {
  OrderItem,
  Order,
  DeliveryZone,
  StoreSettings,
  SavedAddress,
  PaymentMethod,
  Coupon,
} from '../types';
import { SmartImage } from '../components/common/SmartImage';
import confetti from 'canvas-confetti';

interface CheckoutPageProps {
  setCurrentTab: (tab: string) => void;
  onOrderSuccess: (order: Order) => void;
  onOpenAuth: () => void;
  deliveryZones: DeliveryZone[];
  storeSettings: StoreSettings;
}

export const CheckoutPage: React.FC<CheckoutPageProps> = ({
  setCurrentTab,
  onOrderSuccess,
  onOpenAuth,
  deliveryZones,
  storeSettings,
}) => {
  const { currentUser, userProfile } = useAuth();
  const {
    cart,
    subtotal,
    shippingCost,
    setBaseShippingFee,
    freeShippingThreshold,
    total,
    discount,
    appliedCoupon,
    clearCart,
    showToast,
  } = useCart();

  const activeZones = deliveryZones.filter((z) => z.active);

  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [customerName, setCustomerName] = useState(userProfile?.displayName || '');
  const [customerPhone, setCustomerPhone] = useState(userProfile?.phoneNumber || '');
  const [selectedZoneId, setSelectedZoneId] = useState<string>('');
  const [governorate, setGovernorate] = useState(userProfile?.governorate || 'صنعاء');
  const [city, setCity] = useState(userProfile?.city || '');
  const [area, setArea] = useState('');
  const [address, setAddress] = useState(userProfile?.address || '');
  const [saveAddressToAccount, setSaveAddressToAccount] = useState(false);
  const [notes, setNotes] = useState('');

  const codEnabled = storeSettings.enableCod !== false;
  const bankEnabled = storeSettings.enableBankTransfer !== false;
  const onlineEnabled = Boolean(storeSettings.enableOnlinePayment);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    codEnabled ? 'cod' : bankEnabled ? 'bank_transfer' : 'online_payment'
  );
  const [paymentReference, setPaymentReference] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Hydrate contact defaults when userProfile loads
  useEffect(() => {
    if (userProfile) {
      if (!customerName) setCustomerName(userProfile.displayName || '');
      if (!customerPhone) setCustomerPhone(userProfile.phoneNumber || '');
      if (!city && userProfile.city) setCity(userProfile.city);
      if (!address && userProfile.address) setAddress(userProfile.address);
      if (userProfile.governorate) setGovernorate(userProfile.governorate);
    }
  }, [userProfile]);

  // Load saved addresses for logged-in user
  useEffect(() => {
    if (!currentUser || currentUser.isAnonymous) {
      setSavedAddresses([]);
      return;
    }

    const unsub = onSnapshot(
      collection(db, 'users', currentUser.uid, 'addresses'),
      (snap) => {
        const list: SavedAddress[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() } as SavedAddress));
        setSavedAddresses(list);
        const def = list.find((a) => a.isDefault) || list[0];
        if (def && !address) {
          applySavedAddress(def);
        }
      },
      () => {}
    );

    return () => unsub();
  }, [currentUser?.uid]);

  // Sync delivery zone selection & shipping cost
  useEffect(() => {
    if (activeZones.length === 0) return;
    const match =
      activeZones.find((z) => z.id === selectedZoneId) ||
      activeZones.find((z) => z.name === governorate) ||
      activeZones[0];
    if (match) {
      setSelectedZoneId(match.id);
      setGovernorate(match.name);
      setBaseShippingFee(match.shippingFee);
    }
  }, [activeZones.length, governorate]);

  const applySavedAddress = (addr: SavedAddress) => {
    setCustomerName(addr.recipientName);
    setCustomerPhone(addr.phone);
    setGovernorate(addr.governorate);
    setCity(addr.city);
    setArea(addr.area || '');
    setAddress(addr.address);
    const matchingZone = activeZones.find((z) => z.name === addr.governorate);
    if (matchingZone) {
      setSelectedZoneId(matchingZone.id);
      setBaseShippingFee(matchingZone.shippingFee);
    }
    showToast(`تم اختيار عنوان «${addr.label}»`);
  };

  const handleZoneChange = (zoneId: string) => {
    setSelectedZoneId(zoneId);
    const z = activeZones.find((item) => item.id === zoneId);
    if (z) {
      setGovernorate(z.name);
      setBaseShippingFee(z.shippingFee);
    }
  };

  if (cart.length === 0) {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-4">
        <h2 className="text-xl font-bold text-gray-900">لا توجد منتجات لإتمام الطلب</h2>
        <button
          type="button"
          onClick={() => setCurrentTab('products')}
          className="bg-rose-800 text-white text-xs font-bold px-6 py-2.5 rounded-xl cursor-pointer"
        >
          العودة للمنتجات
        </button>
      </div>
    );
  }

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!customerName.trim() || !customerPhone.trim() || !city.trim() || !address.trim()) {
      setErrorMessage('يرجى تعبئة كافة الحقول الإلزامية الخاصة بالعنوان ورقم الهاتف.');
      return;
    }

    if ((paymentMethod === 'bank_transfer' || paymentMethod === 'online_payment') && !paymentReference.trim()) {
      setErrorMessage('يرجى إدخال رقم إشعار الحوالة أو رقم العملية الإلكترونية.');
      return;
    }

    if (!currentUser) {
      onOpenAuth();
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      // 1. Authoritative Server-DB Price & Stock Check (anti-tampering)
      const verifiedItems: OrderItem[] = [];
      for (const item of cart) {
        let authoritativePrice = item.product.price;
        let authoritativeName = item.product.name;
        let authoritativeImage = item.product.images?.[0] || '';

        if (!item.product.id.startsWith('init-prod-')) {
          const prodSnap = await getDoc(doc(db, 'products', item.product.id));
          if (prodSnap.exists()) {
            const prodData = prodSnap.data();
            if (!prodData.inStock || (prodData.stockCount ?? 0) < item.quantity) {
              throw new Error(
                `عذراً، الكمية المطلوبة من «${prodData.name}» غير متوفرة حالياً (المتاح: ${prodData.stockCount ?? 0}).`
              );
            }
            authoritativePrice = Number(prodData.price);
            authoritativeName = String(prodData.name);
            authoritativeImage = prodData.images?.[0] || authoritativeImage;
          }
        }

        const orderItem: OrderItem = {
          productId: item.product.id,
          name: authoritativeName,
          price: authoritativePrice,
          quantity: item.quantity,
          image: authoritativeImage,
        };
        if (item.selectedColor) orderItem.selectedColor = item.selectedColor;
        if (item.selectedSize) orderItem.selectedSize = item.selectedSize;
        verifiedItems.push(orderItem);
      }

      const authSubtotal = Number(
        verifiedItems.reduce((sum, i) => sum + i.price * i.quantity, 0).toFixed(2)
      );

      // 2. Authoritative Coupon Verification
      let authDiscount = 0;
      let validCoupon: Coupon | null = null;
      if (appliedCoupon) {
        const couponSnap = await getDoc(doc(db, 'coupons', appliedCoupon.code.toUpperCase()));
        if (couponSnap.exists()) {
          const cData = { id: couponSnap.id, ...couponSnap.data() } as Coupon;
          const notExpired = !cData.expiresAt || new Date(cData.expiresAt).getTime() >= Date.now();
          const hasUsesLeft = !cData.maxUses || (cData.usedCount || 0) < cData.maxUses;
          if (cData.active && notExpired && hasUsesLeft && authSubtotal >= (cData.minOrderAmount || 0)) {
            validCoupon = cData;
            if (cData.type === 'percentage') {
              authDiscount = Number(((authSubtotal * cData.value) / 100).toFixed(2));
            } else if (cData.type === 'fixed') {
              authDiscount = Number(Math.min(authSubtotal, cData.value).toFixed(2));
            }
          }
        }
      }

      // 3. Authoritative Delivery Zone & Shipping Calculation
      let authShipping = shippingCost;
      const chosenZone = activeZones.find((z) => z.id === selectedZoneId);
      if (chosenZone) {
        if (!chosenZone.id.startsWith('init-zone-')) {
          const zSnap = await getDoc(doc(db, 'delivery_zones', chosenZone.id));
          if (zSnap.exists()) {
            authShipping = Number(zSnap.data().shippingFee);
          } else {
            authShipping = chosenZone.shippingFee;
          }
        } else {
          authShipping = chosenZone.shippingFee;
        }
      }
      if (
        (freeShippingThreshold > 0 && authSubtotal >= freeShippingThreshold) ||
        validCoupon?.type === 'free_shipping'
      ) {
        authShipping = 0;
      }

      const authTotal = Number(Math.max(0, authSubtotal - authDiscount + authShipping).toFixed(2));
      const nowIso = new Date().toISOString();
      const orderNumber = `WQZ-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;

      const newOrderPayload: Record<string, any> = {
        orderNumber,
        userId: currentUser.uid,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        governorate,
        city: city.trim(),
        area: area.trim() || city.trim(),
        address: address.trim(),
        notes: notes.trim(),
        items: verifiedItems,
        subtotal: authSubtotal,
        discountAmount: authDiscount,
        shippingCost: authShipping,
        total: authTotal,
        paymentMethod,
        paymentStatus: paymentMethod === 'cod' ? 'cod' : 'pending',
        stockDeducted: false,
        status: 'new',
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      if (validCoupon) newOrderPayload.couponCode = validCoupon.code;
      if (chosenZone) {
        newOrderPayload.deliveryZoneId = chosenZone.id;
        newOrderPayload.deliveryZoneName = chosenZone.name;
      }
      if (paymentReference.trim()) {
        newOrderPayload.paymentReference = paymentReference.trim();
      }

      const docRef = await addDoc(collection(db, 'orders'), newOrderPayload);

      // Increment coupon usage non-blockingly
      if (validCoupon && !validCoupon.id.startsWith('init-')) {
        updateDoc(doc(db, 'coupons', validCoupon.code.toUpperCase()), {
          usedCount: (validCoupon.usedCount || 0) + 1,
        }).catch(() => {});
      }

      // Optionally save address for future checkouts
      if (saveAddressToAccount && !currentUser.isAnonymous) {
        addDoc(collection(db, 'users', currentUser.uid, 'addresses'), {
          label: `${governorate} - ${city.trim()}`,
          recipientName: customerName.trim(),
          phone: customerPhone.trim(),
          governorate,
          city: city.trim(),
          area: area.trim(),
          address: address.trim(),
          isDefault: savedAddresses.length === 0,
          createdAt: nowIso,
        }).catch(() => {});
      }

      // Create confirmation notification for user
      addDoc(collection(db, 'notifications'), {
        title: `تم استلام طلبك #${orderNumber}`,
        message: `شكراً لتسوقك من متجر الوقزة! طلبك قيد المراجعة الآن وسنقوم بإشعارك عند التأكيد.`,
        type: 'order',
        targetUserId: currentUser.uid,
        link: 'my_orders',
        createdAt: nowIso,
      }).catch(() => {});

      const createdOrder: Order = {
        ...(newOrderPayload as Omit<Order, 'id'>),
        id: docRef.id,
      };

      clearCart();
      confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
      onOrderSuccess(createdOrder);
    } catch (error: any) {
      const rawMsg = typeof error?.message === 'string' ? error.message : '';
      const isFirestoreErr =
        rawMsg.toLowerCase().includes('firestore') ||
        rawMsg.toLowerCase().includes('permission') ||
        Boolean(error?.code);
      if (rawMsg && !isFirestoreErr) {
        setErrorMessage(rawMsg);
      } else {
        logFirestoreError(error, OperationType.CREATE, 'orders');
        setErrorMessage(getFriendlyFirestoreErrorMessage(error));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedZone = activeZones.find((z) => z.id === selectedZoneId);

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      {/* Title */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-black text-gray-900">إتمام الشراء والطلب</h2>
          <p className="text-xs text-gray-500">أدخل عنوان التوصيل واختر منطقة التوصيل وطريقة الدفع</p>
        </div>
        <button
          type="button"
          onClick={() => setCurrentTab('cart')}
          className="text-xs font-bold text-gray-600 hover:text-rose-800 flex items-center gap-1.5 p-2 rounded-xl bg-white border border-gray-200 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 rotate-180" />
          <span>الرجوع إلى السلة</span>
        </button>
      </div>

      {errorMessage && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Saved Addresses Quick Selector */}
      {savedAddresses.length > 0 && (
        <div className="bg-white rounded-3xl p-4 sm:p-5 border border-gray-200/90 shadow-xs space-y-3">
          <h3 className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
            <BookmarkCheck className="w-4 h-4 text-rose-800" />
            <span>اختر من عناوينك المحفوظة:</span>
          </h3>
          <div className="flex gap-2.5 overflow-x-auto pb-1 no-scrollbar">
            {savedAddresses.map((addr) => (
              <button
                key={addr.id}
                type="button"
                onClick={() => applySavedAddress(addr)}
                className="text-right shrink-0 p-3 rounded-2xl border border-gray-200 hover:border-rose-400 bg-gray-50 hover:bg-rose-50/40 transition-all cursor-pointer min-w-[190px]"
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-bold text-xs text-rose-900">{addr.label}</span>
                  {addr.isDefault && (
                    <span className="text-[9px] bg-rose-100 text-rose-800 px-1.5 py-0.5 rounded font-bold">
                      افتراضي
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-gray-700 font-medium truncate">{addr.recipientName}</p>
                <p className="text-[10px] text-gray-500 truncate">
                  {addr.governorate} - {addr.city}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmitOrder} className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-6">
          {/* 1. Contact Info */}
          <div className="bg-white rounded-3xl p-6 border border-gray-200/90 shadow-sm space-y-4">
            <h3 className="font-bold text-sm text-gray-900 flex items-center gap-2 border-b border-gray-100 pb-3">
              <User className="w-4 h-4 text-rose-800" />
              <span>بيانات المستلم</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  الاسم الكامل <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  autoComplete="name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="مثال: محمد أحمد علي"
                  className="w-full px-3 py-2.5 text-sm sm:text-xs border border-gray-300 rounded-xl focus:ring-2 focus:ring-rose-800 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  رقم الهاتف للتوصيل <span className="text-rose-600">*</span>
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="770 000 000"
                  className="w-full px-3 py-2.5 text-sm sm:text-xs border border-gray-300 rounded-xl focus:ring-2 focus:ring-rose-800 focus:outline-hidden text-left dir-ltr"
                />
              </div>
            </div>
          </div>

          {/* 2. Delivery Zone & Address */}
          <div className="bg-white rounded-3xl p-6 border border-gray-200/90 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="font-bold text-sm text-gray-900 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-rose-800" />
                <span>منطقة التوصيل والعنوان</span>
              </h3>
              {selectedZone && (
                <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  التوصيل المتوقع: {selectedZone.estimatedDays}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  منطقة التوصيل / المحافظة <span className="text-rose-600">*</span>
                </label>
                {activeZones.length > 0 ? (
                  <select
                    value={selectedZoneId}
                    onChange={(e) => handleZoneChange(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs border border-gray-300 rounded-xl focus:ring-2 focus:ring-rose-800 focus:outline-hidden font-bold"
                  >
                    {activeZones.map((zone) => (
                      <option key={zone.id} value={zone.id}>
                        {zone.name} (${zone.shippingFee})
                      </option>
                    ))}
                  </select>
                ) : (
                  <select
                    value={governorate}
                    onChange={(e) => setGovernorate(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs border border-gray-300 rounded-xl focus:ring-2 focus:ring-rose-800 focus:outline-hidden font-bold"
                  >
                    <option value="صنعاء">صنعاء</option>
                    <option value="عدن">عدن</option>
                    <option value="تعز">تعز</option>
                    <option value="إب">إب</option>
                    <option value="الحديدة">الحديدة</option>
                    <option value="حضرموت">حضرموت</option>
                    <option value="ذمار">ذمار</option>
                    <option value="مأرب">مأرب</option>
                    <option value="محافظة أخرى">محافظة أخرى</option>
                  </select>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  المديرية أو المدينة <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="مثال: السبعين أو صيرة"
                  className="w-full px-3 py-2.5 text-xs border border-gray-300 rounded-xl focus:ring-2 focus:ring-rose-800 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  الحي أو المنطقة
                </label>
                <input
                  type="text"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="مثال: شارع حدة"
                  className="w-full px-3 py-2.5 text-xs border border-gray-300 rounded-xl focus:ring-2 focus:ring-rose-800 focus:outline-hidden"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                العنوان التفصيلي وأقرب معلم <span className="text-rose-600">*</span>
              </label>
              <textarea
                rows={2}
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="اسم الشارع، رقم المبنى، أمام مسجد أو مستشفى..."
                className="w-full px-3 py-2.5 text-xs border border-gray-300 rounded-xl focus:ring-2 focus:ring-rose-800 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                ملاحظات إضافية للتوصيل (اختياري)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="أوقات التوصيل المفضلة، أو شخص بديل للاستلام..."
                className="w-full px-3 py-2.5 text-xs border border-gray-300 rounded-xl focus:ring-2 focus:ring-rose-800 focus:outline-hidden"
              />
            </div>

            {currentUser && !currentUser.isAnonymous && (
              <label className="flex items-center gap-2 text-xs font-bold text-gray-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={saveAddressToAccount}
                  onChange={(e) => setSaveAddressToAccount(e.target.checked)}
                  className="w-4 h-4 rounded text-rose-800 focus:ring-rose-800 border-gray-300"
                />
                <span>حفظ هذا العنوان في حسابي للطلبات القادمة</span>
              </label>
            )}
          </div>

          {/* 3. Payment Methods */}
          <div className="bg-white rounded-3xl p-6 border border-gray-200/90 shadow-sm space-y-4">
            <h3 className="font-bold text-sm text-gray-900 flex items-center gap-2 border-b border-gray-100 pb-3">
              <CreditCard className="w-4 h-4 text-rose-800" />
              <span>طريقة الدفع المعتمدة</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {codEnabled && (
                <label
                  className={`p-4 rounded-2xl border-2 flex items-start gap-3 cursor-pointer transition-all ${
                    paymentMethod === 'cod'
                      ? 'border-rose-800 bg-rose-50/60 shadow-xs'
                      : 'border-gray-200 bg-white hover:border-gray-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="cod"
                    checked={paymentMethod === 'cod'}
                    onChange={() => setPaymentMethod('cod')}
                    className="mt-1 text-rose-800 focus:ring-rose-800"
                  />
                  <div>
                    <div className="flex items-center gap-1.5 font-bold text-gray-900 text-xs">
                      <Banknote className="w-4 h-4 text-rose-800" />
                      <span>الدفع عند الاستلام (COD)</span>
                    </div>
                    <p className="text-[11px] text-gray-500 mt-1">
                      عاين طلبك واستلمه ثم ادفع المبلغ نقداً لمندوب التوصيل.
                    </p>
                  </div>
                </label>
              )}

              {bankEnabled && (
                <label
                  className={`p-4 rounded-2xl border-2 flex items-start gap-3 cursor-pointer transition-all ${
                    paymentMethod === 'bank_transfer'
                      ? 'border-rose-800 bg-rose-50/60 shadow-xs'
                      : 'border-gray-200 bg-white hover:border-gray-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="bank_transfer"
                    checked={paymentMethod === 'bank_transfer'}
                    onChange={() => setPaymentMethod('bank_transfer')}
                    className="mt-1 text-rose-800 focus:ring-rose-800"
                  />
                  <div>
                    <div className="flex items-center gap-1.5 font-bold text-gray-900 text-xs">
                      <CreditCard className="w-4 h-4 text-rose-800" />
                      <span>حوالة مصرفية أو محفظة إلكترونية</span>
                    </div>
                    <p className="text-[11px] text-gray-500 mt-1">
                      تحويل عبر محفظة كريمي جوال، ون كاش، أو حساب بنكي.
                    </p>
                  </div>
                </label>
              )}

              {onlineEnabled && (
                <label
                  className={`p-4 rounded-2xl border-2 flex items-start gap-3 cursor-pointer transition-all sm:col-span-2 ${
                    paymentMethod === 'online_payment'
                      ? 'border-rose-800 bg-rose-50/60 shadow-xs'
                      : 'border-gray-200 bg-white hover:border-gray-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="online_payment"
                    checked={paymentMethod === 'online_payment'}
                    onChange={() => setPaymentMethod('online_payment')}
                    className="mt-1 text-rose-800 focus:ring-rose-800"
                  />
                  <div>
                    <div className="flex items-center gap-1.5 font-bold text-gray-900 text-xs">
                      <Globe className="w-4 h-4 text-rose-800" />
                      <span>الدفع الإلكتروني المباشر</span>
                    </div>
                    <p className="text-[11px] text-gray-500 mt-1">
                      سداد إلكتروني فوري عبر القنوات الإلكترونية المعتمدة في المتجر.
                    </p>
                  </div>
                </label>
              )}
            </div>

            {(paymentMethod === 'bank_transfer' || paymentMethod === 'online_payment') && (
              <div className="p-4 bg-gray-50 rounded-2xl border border-gray-200 space-y-3 text-xs">
                <p className="text-gray-700 font-bold">
                  {paymentMethod === 'bank_transfer'
                    ? 'بيانات حسابات المتجر للتحويل:'
                    : 'تعليمات الدفع الإلكتروني:'}
                </p>
                <div className="bg-white p-3 rounded-xl border border-gray-200 text-[11px] text-gray-800 leading-relaxed whitespace-pre-line">
                  {paymentMethod === 'bank_transfer'
                    ? storeSettings.bankAccountDetails
                    : storeSettings.onlinePaymentInstructions || storeSettings.bankAccountDetails}
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">
                    رقم إشعار الحوالة أو مرجع العملية <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    placeholder="أدخل رقم العملية أو اسم المحول للتأكيد السريع"
                    className="w-full px-3 py-2 text-sm sm:text-xs border border-gray-300 rounded-xl bg-white"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Summary Sidebar */}
        <div className="bg-white rounded-3xl p-6 border border-gray-200/90 shadow-sm space-y-5 sticky top-24">
          <h3 className="font-black text-base text-gray-900 border-b border-gray-100 pb-3">
            مراجعة الطلبية ({cart.length})
          </h3>

          <div className="max-h-56 overflow-y-auto space-y-2.5 pr-1 text-xs">
            {cart.map((item, idx) => (
              <div key={idx} className="flex items-center gap-3 py-1 border-b border-gray-50">
                <SmartImage
                  src={item.product.images?.[0]}
                  alt={item.product.name}
                  className="w-10 h-10 rounded-lg object-cover bg-gray-50 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-gray-900 truncate">{item.product.name}</p>
                  <p className="text-gray-400 text-[11px]">
                    {item.quantity} × ${item.product.price}
                  </p>
                </div>
                <span className="font-bold text-gray-900 tabular-nums">
                  ${(item.product.price * item.quantity).toFixed(2)}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-2 text-xs text-gray-600 border-t border-gray-100 pt-3 tabular-nums">
            <div className="flex justify-between">
              <span>المجموع الفرعي:</span>
              <span className="font-bold text-gray-900">${subtotal}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-emerald-600 font-bold">
                <span>الخصم {appliedCoupon ? `(${appliedCoupon.code})` : ''}:</span>
                <span>-${discount}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>رسوم الشحن ({governorate}):</span>
              <span className="font-bold text-gray-900">
                {shippingCost === 0 ? <span className="text-emerald-600">مجاناً</span> : `$${shippingCost}`}
              </span>
            </div>
            <div className="flex justify-between text-base font-black text-gray-900 border-t border-gray-200 pt-3">
              <span>الإجمالي النهائي:</span>
              <span className="text-rose-900">${total}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3.5 px-4 bg-rose-800 hover:bg-rose-900 text-white font-black text-sm rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <CheckCircle2 className="w-5 h-5" />
            <span>{isSubmitting ? 'جارٍ التحقق وتسجيل الطلب...' : 'تأكيد وإرسال الطلب'}</span>
          </button>

          <p className="text-[11px] text-gray-400 text-center leading-relaxed">
            بالضغط على تأكيد، فإنك توافق على شروط وسياسات متجر الوقزة.
          </p>
        </div>
      </form>
    </div>
  );
};
