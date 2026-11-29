import React, { useState, useEffect } from 'react';
import {
  Package,
  XCircle,
  ChevronDown,
  ChevronUp,
  MapPin,
  ShoppingBag,
  FileText,
  CheckCircle2,
  Truck,
  RotateCcw,
  Search,
} from 'lucide-react';
import { collection, query, where, onSnapshot, updateDoc, doc } from 'firebase/firestore';
import {
  db,
  logFirestoreError,
  getFriendlyFirestoreErrorMessage,
  OperationType,
} from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { Order, OrderStatus, StoreSettings } from '../types';
import { SmartImage } from '../components/common/SmartImage';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { OrderInvoiceModal } from '../components/common/OrderInvoiceModal';

interface MyOrdersPageProps {
  setCurrentTab: (tab: string) => void;
  onOpenAuth: () => void;
  storeSettings: StoreSettings;
}

const TRACKING_STEPS: { key: OrderStatus; label: string }[] = [
  { key: 'new', label: 'تم الاستلام' },
  { key: 'under_review', label: 'المراجعة' },
  { key: 'confirmed', label: 'مؤكد' },
  { key: 'processing', label: 'التجهيز' },
  { key: 'shipped', label: 'خرج للتوصيل' },
  { key: 'delivered', label: 'تم التسليم' },
];

const RETURN_STATUS_LABEL: Record<string, { label: string; cls: string }> = {
  requested: { label: 'تم تقديم طلب الإرجاع (قيد المراجعة)', cls: 'bg-amber-100 text-amber-900' },
  approved: { label: 'تمت الموافقة على الإرجاع', cls: 'bg-indigo-100 text-indigo-900' },
  rejected: { label: 'تم رفض طلب الإرجاع', cls: 'bg-rose-100 text-rose-900' },
  refunded: { label: 'تم إتمام الاسترداد المالي ✓', cls: 'bg-emerald-100 text-emerald-900' },
};

export const MyOrdersPage: React.FC<MyOrdersPageProps> = ({
  setCurrentTab,
  onOpenAuth,
  storeSettings,
}) => {
  const { currentUser } = useAuth();
  const { showToast } = useCart();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [filterTab, setFilterTab] = useState<'current' | 'past' | 'all'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [cancelOrderId, setCancelOrderId] = useState<string | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);

  // Return request state
  const [returnOrderId, setReturnOrderId] = useState<string | null>(null);
  const [returnReason, setReturnReason] = useState('');
  const [submittingReturn, setSubmittingReturn] = useState(false);

  useEffect(() => {
    if (!currentUser) {
      setOrders([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError(null);
    const q = query(collection(db, 'orders'), where('userId', '==', currentUser.uid));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: Order[] = [];
        snapshot.forEach((d) => {
          list.push({ id: d.id, ...d.data() } as Order);
        });
        list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setOrders(list);
        setLoadError(null);
        setLoading(false);
      },
      (err) => {
        console.warn('Orders snapshot error:', err);
        setLoadError('تعذر تحميل قائمة الطلبات حالياً. يرجى التحقق من الاتصال بالإنترنت والمحاولة مجدداً.');
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [currentUser?.uid, retryTick]);

  const confirmCancelOrder = async () => {
    if (!cancelOrderId) return;
    const orderId = cancelOrderId;
    setCancelOrderId(null);

    try {
      const orderRef = doc(db, 'orders', orderId);
      await updateDoc(orderRef, {
        status: 'cancelled',
        updatedAt: new Date().toISOString(),
      });
      showToast('تم إلغاء الطلب بنجاح.');
    } catch (err) {
      logFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      showToast(getFriendlyFirestoreErrorMessage(err));
    }
  };

  const handleSubmitReturnRequest = async (orderId: string) => {
    if (!returnReason.trim() || submittingReturn) return;
    setSubmittingReturn(true);
    try {
      const now = new Date().toISOString();
      await updateDoc(doc(db, 'orders', orderId), {
        returnStatus: 'requested',
        returnReason: returnReason.trim(),
        returnRequestedAt: now,
        updatedAt: now,
      });
      setReturnOrderId(null);
      setReturnReason('');
      showToast('تم إرسال طلب الإرجاع للمراجعة بنجاح ✓');
    } catch (err) {
      logFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      showToast(getFriendlyFirestoreErrorMessage(err));
    } finally {
      setSubmittingReturn(false);
    }
  };

  const getStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case 'new':
        return <span className="bg-blue-100 text-blue-800 px-2.5 py-1 rounded-full text-xs font-bold">جديد</span>;
      case 'under_review':
        return <span className="bg-amber-100 text-amber-800 px-2.5 py-1 rounded-full text-xs font-bold">قيد المراجعة</span>;
      case 'confirmed':
        return <span className="bg-indigo-100 text-indigo-800 px-2.5 py-1 rounded-full text-xs font-bold">مؤكد</span>;
      case 'processing':
        return <span className="bg-purple-100 text-purple-800 px-2.5 py-1 rounded-full text-xs font-bold">قيد التجهيز</span>;
      case 'shipped':
        return <span className="bg-sky-100 text-sky-800 px-2.5 py-1 rounded-full text-xs font-bold">خرج للتوصيل 🚚</span>;
      case 'delivered':
        return <span className="bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-full text-xs font-bold">تم التسليم ✓</span>;
      case 'cancelled':
        return <span className="bg-rose-100 text-rose-800 px-2.5 py-1 rounded-full text-xs font-bold">ملغي</span>;
      default:
        return <span className="bg-gray-100 text-gray-800 px-2.5 py-1 rounded-full text-xs font-bold">{status}</span>;
    }
  };

  if (!currentUser) {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-rose-50 text-rose-800 flex items-center justify-center mx-auto">
          <Package className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-gray-900">سجل طلباتي</h2>
        <p className="text-xs text-gray-500">يرجى تسجيل الدخول لعرض وتتبع جميع طلباتك الحالية والسابقة.</p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="bg-rose-800 hover:bg-rose-900 text-white text-xs font-bold px-6 py-2.5 rounded-xl cursor-pointer"
        >
          تسجيل الدخول الآن
        </button>
      </div>
    );
  }

  const currentOrders = orders.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled');
  const pastOrders = orders.filter((o) => o.status === 'delivered' || o.status === 'cancelled');
  const baseList =
    filterTab === 'current' ? currentOrders : filterTab === 'past' ? pastOrders : orders;
  const qLower = searchTerm.trim().toLowerCase();
  const displayedOrders = qLower
    ? baseList.filter(
        (o) =>
          o.orderNumber.toLowerCase().includes(qLower) ||
          (o.trackingNumber || '').toLowerCase().includes(qLower) ||
          (o.shippingCompany || '').toLowerCase().includes(qLower)
      )
    : baseList;

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-black text-gray-900">طلباتي وتتبع الشحنات</h2>
          <p className="text-xs text-gray-500">تحديثات لحظية لحالة طلباتك مع متجر الوقزة</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="بحث برقم الطلب أو الشحنة..."
              className="bg-white border border-gray-200 rounded-2xl pr-8 pl-3 py-1.5 text-xs w-48 focus:outline-hidden focus:ring-2 focus:ring-rose-800"
            />
            <Search className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-2.5" />
          </div>

          <div className="flex items-center gap-1.5 bg-white p-1 rounded-2xl border border-gray-200 text-xs font-bold self-start">
            <button
              type="button"
              onClick={() => setFilterTab('all')}
              className={`px-3 py-1.5 rounded-xl cursor-pointer transition-colors ${
                filterTab === 'all' ? 'bg-rose-800 text-white' : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              الكل ({orders.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('current')}
              className={`px-3 py-1.5 rounded-xl cursor-pointer transition-colors ${
                filterTab === 'current' ? 'bg-rose-800 text-white' : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              الحالية ({currentOrders.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('past')}
              className={`px-3 py-1.5 rounded-xl cursor-pointer transition-colors ${
                filterTab === 'past' ? 'bg-rose-800 text-white' : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              السابقة ({pastOrders.length})
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-xs text-gray-500">جارٍ تحميل قائمة طلباتك...</div>
      ) : loadError ? (
        <div className="bg-white rounded-3xl p-8 text-center border border-rose-200 max-w-md mx-auto space-y-4">
          <p className="text-xs font-bold text-rose-800">{loadError}</p>
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setRetryTick((t) => t + 1)}
              className="bg-rose-800 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
            >
              إعادة المحاولة
            </button>
            <button
              type="button"
              onClick={() => setCurrentTab('products')}
              className="bg-gray-100 text-gray-800 text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
            >
              تصفح المنتجات
            </button>
          </div>
        </div>
      ) : displayedOrders.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-gray-200 max-w-md mx-auto space-y-4">
          <div className="w-16 h-16 rounded-full bg-gray-50 text-gray-400 flex items-center justify-center mx-auto">
            <ShoppingBag className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-gray-900">لا توجد طلبات في هذه القائمة</h3>
          <p className="text-xs text-gray-500">
            تصفح المتجر واختر منتجاتك المفضلة لإتمام طلبك الأول!
          </p>
          <button
            type="button"
            onClick={() => setCurrentTab('products')}
            className="bg-rose-800 text-white text-xs font-bold px-5 py-2.5 rounded-xl cursor-pointer"
          >
            تصفح المتجر الآن
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {displayedOrders.map((order) => {
            const isExpanded = expandedOrderId === order.id;
            const canCancel = order.status === 'new' || order.status === 'under_review';
            const canRequestReturn =
              order.status === 'delivered' && (!order.returnStatus || order.returnStatus === 'none');
            const returnBadge =
              order.returnStatus && order.returnStatus !== 'none'
                ? RETURN_STATUS_LABEL[order.returnStatus]
                : null;
            const stepIndex = TRACKING_STEPS.findIndex((s) => s.key === order.status);

            return (
              <div
                key={order.id}
                className="bg-white rounded-2xl border border-gray-200/90 shadow-xs overflow-hidden transition-all"
              >
                {/* Header Row */}
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() => setExpandedOrderId(isExpanded ? null : order.id)}
                  className="w-full text-right p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 cursor-pointer hover:bg-gray-50/70 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-black text-rose-900 text-sm">
                        {order.orderNumber}
                      </span>
                      {getStatusBadge(order.status)}
                      {returnBadge && (
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${returnBadge.cls}`}>
                          {returnBadge.label}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-gray-400">
                      تاريخ الطلب: {new Date(order.createdAt).toLocaleDateString('ar-EG', { dateStyle: 'medium' })}
                    </p>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-left tabular-nums">
                      <span className="text-[11px] text-gray-400 block">الإجمالي:</span>
                      <span className="text-base font-black text-gray-900">${order.total}</span>
                    </div>

                    <div className="p-1 text-gray-400">
                      {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                    </div>
                  </div>
                </button>

                {/* Expanded Details */}
                {isExpanded && (
                  <div className="p-4 sm:p-5 border-t border-gray-100 bg-gray-50/40 space-y-5 text-xs">
                    {/* Live Step-by-Step Timeline */}
                    {order.status !== 'cancelled' && (
                      <div className="bg-white p-4 rounded-2xl border border-gray-200 space-y-3">
                        <h4 className="font-bold text-gray-800">مسار تتبع الطلب:</h4>
                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                          {TRACKING_STEPS.map((step, idx) => {
                            const reached = stepIndex >= idx;
                            return (
                              <div
                                key={step.key}
                                className={`p-2 rounded-xl border text-center space-y-1 transition-all ${
                                  reached
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                                    : 'bg-gray-50 border-gray-200 text-gray-400'
                                }`}
                              >
                                <CheckCircle2
                                  className={`w-4 h-4 mx-auto ${
                                    reached ? 'text-emerald-600' : 'text-gray-300'
                                  }`}
                                />
                                <span className="block text-[10px] font-bold">{step.label}</span>
                              </div>
                            );
                          })}
                        </div>

                        {(order.trackingNumber || order.shippingCompany || order.estimatedDeliveryDate) && (
                          <div className="pt-2 border-t border-gray-100 flex flex-wrap items-center gap-4 text-[11px] text-gray-700">
                            <span className="flex items-center gap-1 font-bold text-rose-800">
                              <Truck className="w-4 h-4" />
                              بيانات الشحن:
                            </span>
                            {order.shippingCompany && (
                              <span>
                                شركة الشحن: <strong>{order.shippingCompany}</strong>
                              </span>
                            )}
                            {order.trackingNumber && (
                              <span>
                                رقم التتبع:{' '}
                                <strong className="font-mono bg-gray-100 px-2 py-0.5 rounded">
                                  {order.trackingNumber}
                                </strong>
                              </span>
                            )}
                            {order.estimatedDeliveryDate && (
                              <span>
                                التسليم المتوقع: <strong>{order.estimatedDeliveryDate}</strong>
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Items List */}
                    <div className="space-y-2">
                      <h4 className="font-bold text-gray-700">المنتجات المطلوبة:</h4>
                      <div className="space-y-2">
                        {order.items?.map((it, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between bg-white p-2.5 rounded-xl border border-gray-200"
                          >
                            <div className="flex items-center gap-3">
                              <SmartImage
                                src={it.image}
                                alt={it.name}
                                className="w-10 h-10 rounded-lg object-cover bg-gray-50 shrink-0"
                              />
                              <div>
                                <p className="font-bold text-gray-900">{it.name}</p>
                                <span className="text-gray-400 text-[11px]">
                                  {it.quantity} × ${it.price}
                                  {it.selectedColor && ` • لون: ${it.selectedColor}`}
                                  {it.selectedSize && ` • مقاس: ${it.selectedSize}`}
                                </span>
                              </div>
                            </div>
                            <span className="font-bold text-gray-900 tabular-nums">
                              ${(it.price * it.quantity).toFixed(2).replace(/\.00$/, '')}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Address & Payment Info */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <div className="bg-white p-3.5 rounded-xl border border-gray-200 space-y-1">
                        <span className="font-bold text-gray-700 flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-rose-800" />
                          عنوان التوصيل:
                        </span>
                        <p className="text-gray-600">
                          {order.governorate}، {order.city} - {order.address}
                        </p>
                        <p className="text-gray-400 text-[11px] dir-ltr text-right">
                          هاتف: {order.customerPhone}
                        </p>
                      </div>

                      <div className="bg-white p-3.5 rounded-xl border border-gray-200 space-y-1 tabular-nums">
                        <span className="font-bold text-gray-700">طريقة الدفع والتكاليف:</span>
                        <p className="text-gray-600">
                          {order.paymentMethod === 'cod'
                            ? 'الدفع عند الاستلام'
                            : order.paymentMethod === 'online_payment'
                            ? 'الدفع الإلكتروني'
                            : 'تحويل مصرفي / محفظة'}
                        </p>
                        <div className="flex flex-wrap gap-3 text-gray-500 text-[11px] pt-1">
                          <span>المنتجات: ${order.subtotal}</span>
                          {order.discountAmount ? (
                            <span className="text-emerald-700 font-bold">
                              الخصم: -${order.discountAmount}
                            </span>
                          ) : null}
                          <span>التوصيل: ${order.shippingCost}</span>
                        </div>
                      </div>
                    </div>

                    {order.adminNotes && (
                      <div className="bg-amber-50 border border-amber-200 p-3 rounded-xl text-amber-900">
                        <strong>ملاحظات المتجر:</strong> {order.adminNotes}
                      </div>
                    )}

                    {returnBadge && (
                      <div className="bg-white border border-gray-200 p-3 rounded-xl space-y-1">
                        <div className="font-bold text-gray-900">{returnBadge.label}</div>
                        {order.returnReason && (
                          <p className="text-gray-600">السبب المسجل: {order.returnReason}</p>
                        )}
                        {order.refundNotes && (
                          <p className="text-emerald-800 font-bold">ملاحظة الاسترداد: {order.refundNotes}</p>
                        )}
                      </div>
                    )}

                    {/* Return Request Inline Form */}
                    {returnOrderId === order.id && (
                      <div className="bg-white p-4 rounded-2xl border border-rose-200 space-y-3">
                        <label className="block font-bold text-gray-900">
                          اذكر سبب طلب الإرجاع أو الاستبدال:
                        </label>
                        <textarea
                          rows={2}
                          value={returnReason}
                          onChange={(e) => setReturnReason(e.target.value)}
                          placeholder="مثال: المقاس غير مناسب، عيب مصنعي، المنتج مختلف..."
                          className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-gray-50"
                        />
                        <div className="flex items-center gap-2 justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              setReturnOrderId(null);
                              setReturnReason('');
                            }}
                            className="px-3.5 py-1.5 rounded-xl bg-gray-100 text-gray-700 font-bold cursor-pointer"
                          >
                            إلغاء
                          </button>
                          <button
                            type="button"
                            disabled={!returnReason.trim() || submittingReturn}
                            onClick={() => handleSubmitReturnRequest(order.id)}
                            className="px-4 py-1.5 rounded-xl bg-rose-800 text-white font-bold cursor-pointer disabled:opacity-50"
                          >
                            {submittingReturn ? 'جارٍ الإرسال...' : 'إرسال طلب الإرجاع'}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Action Bar */}
                    <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setInvoiceOrder(order)}
                        className="text-gray-800 hover:text-black font-bold flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-gray-300 cursor-pointer"
                      >
                        <FileText className="w-4 h-4 text-rose-800" />
                        <span>عرض الفاتورة</span>
                      </button>

                      <div className="flex flex-wrap items-center gap-2">
                        {canRequestReturn && returnOrderId !== order.id && (
                          <button
                            type="button"
                            onClick={() => {
                              setReturnOrderId(order.id);
                              setReturnReason('');
                            }}
                            className="text-amber-800 hover:text-amber-950 font-bold flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 cursor-pointer"
                          >
                            <RotateCcw className="w-4 h-4" />
                            <span>طلب إرجاع / استرداد</span>
                          </button>
                        )}

                        {canCancel ? (
                          <button
                            type="button"
                            onClick={() => setCancelOrderId(order.id)}
                            className="text-rose-700 hover:text-rose-900 font-bold flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200 cursor-pointer"
                          >
                            <XCircle className="w-4 h-4" />
                            <span>إلغاء الطلب</span>
                          </button>
                        ) : (
                          order.status !== 'cancelled' &&
                          order.status !== 'delivered' && (
                            <span className="text-[11px] text-gray-400">
                              لا يمكن إلغاء الطلب بعد تأكيده وتجهيزه
                            </span>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(cancelOrderId)}
        title="تأكيد إلغاء الطلب"
        message="هل أنت متأكد من رغبتك بإلغاء هذا الطلب؟ لا يمكن التراجع عن الإلغاء بعد تأكيده."
        confirmLabel="نعم، إلغاء الطلب"
        onConfirm={confirmCancelOrder}
        onCancel={() => setCancelOrderId(null)}
      />

      <OrderInvoiceModal
        order={invoiceOrder}
        storeSettings={storeSettings}
        onClose={() => setInvoiceOrder(null)}
      />
    </div>
  );
};
