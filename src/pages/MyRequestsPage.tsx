import React, { useState, useEffect } from 'react';
import {
  Link2,
  ExternalLink,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { collection, query, where, onSnapshot, doc, updateDoc } from 'firebase/firestore';
import {
  db,
  logFirestoreError,
  getFriendlyFirestoreErrorMessage,
  OperationType,
} from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { ProductRequest, ProductRequestStatus } from '../types';
import { SmartImage } from '../components/common/SmartImage';
import { ConfirmModal } from '../components/common/ConfirmModal';
import confetti from 'canvas-confetti';

interface MyRequestsPageProps {
  setCurrentTab: (tab: string) => void;
  onOpenAuth: () => void;
}

export const MyRequestsPage: React.FC<MyRequestsPageProps> = ({ setCurrentTab, onOpenAuth }) => {
  const { currentUser } = useAuth();
  const { showToast } = useCart();
  const [requests, setRequests] = useState<ProductRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);
  const [cancelReqId, setCancelReqId] = useState<string | null>(null);

  useEffect(() => {
    if (!currentUser) {
      setRequests([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError(null);
    const q = query(
      collection(db, 'product_requests'),
      where('userId', '==', currentUser.uid)
    );
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: ProductRequest[] = [];
        snapshot.forEach((d) => {
          list.push({ id: d.id, ...d.data() } as ProductRequest);
        });
        list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setRequests(list);
        setLoadError(null);
        setLoading(false);
      },
      (err) => {
        console.warn('Product requests snapshot error:', err);
        setLoadError('تعذر تحميل طلبات التوفير حالياً. يرجى المحاولة مرة أخرى.');
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [currentUser?.uid, retryTick]);

  const handleApproveQuote = async (requestId: string) => {
    try {
      const reqRef = doc(db, 'product_requests', requestId);
      await updateDoc(reqRef, {
        status: 'customer_approved',
        updatedAt: new Date().toISOString(),
      });
      confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 } });
      showToast('تمت الموافقة على عرض السعر! سيبدأ فريق الوقزة بتوفير المنتج فوراً.');
    } catch (err) {
      logFirestoreError(err, OperationType.UPDATE, `product_requests/${requestId}`);
      showToast(getFriendlyFirestoreErrorMessage(err));
    }
  };

  const confirmCancelRequest = async () => {
    if (!cancelReqId) return;
    const reqId = cancelReqId;
    setCancelReqId(null);

    try {
      const reqRef = doc(db, 'product_requests', reqId);
      await updateDoc(reqRef, {
        status: 'cancelled',
        updatedAt: new Date().toISOString(),
      });
      showToast('تم إلغاء الطلب.');
    } catch (err) {
      logFirestoreError(err, OperationType.UPDATE, `product_requests/${reqId}`);
      showToast(getFriendlyFirestoreErrorMessage(err));
    }
  };

  const getStatusBadge = (status: ProductRequestStatus) => {
    switch (status) {
      case 'new':
        return <span className="bg-blue-100 text-blue-800 px-2.5 py-1 rounded-full text-xs font-bold">جديد</span>;
      case 'under_review':
        return <span className="bg-amber-100 text-amber-800 px-2.5 py-1 rounded-full text-xs font-bold">قيد الفحص والمراجعة</span>;
      case 'price_quoted':
      case 'waiting_approval':
        return (
          <span className="bg-rose-100 text-rose-900 px-2.5 py-1 rounded-full text-xs font-black">
            تم تحديد السعر (بانتظار موافقتك)
          </span>
        );
      case 'customer_approved':
        return <span className="bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-full text-xs font-bold">تمت الموافقة من قبلك ✓</span>;
      case 'sourcing':
        return <span className="bg-purple-100 text-purple-800 px-2.5 py-1 rounded-full text-xs font-bold">جارٍ توفير المنتج ✈️</span>;
      case 'completed':
        return <span className="bg-teal-100 text-teal-800 px-2.5 py-1 rounded-full text-xs font-bold">مكتمل وتم الشحن 🎉</span>;
      case 'unavailable':
        return <span className="bg-gray-200 text-gray-700 px-2.5 py-1 rounded-full text-xs font-bold">غير متاح حالياً</span>;
      case 'cancelled':
        return <span className="bg-rose-50 text-rose-700 px-2.5 py-1 rounded-full text-xs font-bold">ملغي</span>;
      default:
        return <span className="bg-gray-100 text-gray-800 px-2.5 py-1 rounded-full text-xs font-bold">{status}</span>;
    }
  };

  if (!currentUser) {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-rose-50 text-rose-800 flex items-center justify-center mx-auto">
          <Link2 className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-gray-900">طلبات توفير المنتجات</h2>
        <p className="text-xs text-gray-500">يرجى تسجيل الدخول لمتابعة طلبات التوفير والموافقة على عروض الأسعار.</p>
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

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold text-rose-800 bg-rose-50 px-3 py-1 rounded-full inline-block mb-1">
            خدمة «اخترها… ونحن نوصلها!»
          </span>
          <h2 className="text-2xl font-black text-gray-900">طلبات التوفير بالروابط الخارجية</h2>
          <p className="text-xs text-gray-500">
            راجع العروض المقدمة من إدارة متجر الوقزة واضغط للموافقة على السعر
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCurrentTab('request_link')}
          className="bg-rose-800 hover:bg-rose-900 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-all shadow-xs cursor-pointer self-start"
        >
          + إرسال رابط جديد
        </button>
      </div>

      {loading ? (
        <div className="text-center py-12 text-xs text-gray-500">جارٍ تحميل طلبات التوفير...</div>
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
              onClick={() => setCurrentTab('request_link')}
              className="bg-gray-100 text-gray-800 text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
            >
              إرسال رابط جديد
            </button>
          </div>
        </div>
      ) : requests.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-gray-200 max-w-md mx-auto space-y-4">
          <div className="w-16 h-16 rounded-full bg-rose-50 text-rose-800 flex items-center justify-center mx-auto">
            <Link2 className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-gray-900">لا توجد طلبات توفير سابقة</h3>
          <p className="text-xs text-gray-500">
            يمكنك إرسال رابط أي منتج ترغب بتوفيره من أي موقع محلي أو دولي، وسنجهزه لك!
          </p>
          <button
            type="button"
            onClick={() => setCurrentTab('request_link')}
            className="bg-rose-800 text-white text-xs font-bold px-5 py-2.5 rounded-xl cursor-pointer"
          >
            أرسل رابط أول منتج الآن
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map((req) => {
            const hasQuote = req.status === 'price_quoted' || req.status === 'waiting_approval';
            const canCancel = req.status === 'new' || req.status === 'under_review' || hasQuote;

            return (
              <div
                key={req.id}
                className="bg-white rounded-3xl border border-gray-200/90 shadow-xs p-5 sm:p-6 space-y-4 hover:border-gray-300 transition-all"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-black text-rose-900 text-xs sm:text-sm">
                      REQ-{req.id.slice(0, 8).toUpperCase()}
                    </span>
                    {getStatusBadge(req.status)}
                  </div>
                  <span className="text-[11px] text-gray-400">
                    {new Date(req.createdAt).toLocaleDateString('ar-EG', { dateStyle: 'medium' })}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div className="md:col-span-2 space-y-2">
                    <h3 className="font-black text-gray-900 text-sm">{req.productName}</h3>

                    <div className="flex items-center gap-2 text-rose-800 font-bold">
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      <a
                        href={req.productUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="truncate underline hover:text-rose-950"
                      >
                        {req.productUrl}
                      </a>
                    </div>

                    <div className="flex flex-wrap gap-2 text-gray-500 pt-1">
                      <span className="bg-gray-100 px-2 py-0.5 rounded">الكمية: {req.quantity}</span>
                      {req.colorOrSize && (
                        <span className="bg-gray-100 px-2 py-0.5 rounded">
                          المواصفات: {req.colorOrSize}
                        </span>
                      )}
                    </div>

                    {req.notes && (
                      <p className="text-gray-600 bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                        ملاحظاتك: {req.notes}
                      </p>
                    )}
                  </div>

                  {req.imageUrl && (
                    <div className="w-24 h-24 rounded-2xl overflow-hidden bg-gray-100 border border-gray-200 self-center justify-self-center md:justify-self-end">
                      <SmartImage src={req.imageUrl} alt={req.productName || ''} className="w-full h-full object-cover" />
                    </div>
                  )}
                </div>

                {req.quotedPrice !== undefined && req.quotedPrice !== null && (
                  <div className="bg-rose-50/70 border-2 border-rose-200 rounded-2xl p-4 sm:p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-rose-900 flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-amber-500" />
                        عرض السعر المقدم من إدارة الوقزة:
                      </span>
                      {req.estimatedDays && (
                        <span className="text-[11px] font-bold text-gray-600 bg-white px-2 py-0.5 rounded-lg border border-gray-200">
                          المدة التقديرية: {req.estimatedDays}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center text-xs tabular-nums">
                      <div className="bg-white p-2 rounded-xl border border-rose-100">
                        <span className="text-gray-500 text-[10px] block">سعر المنتج</span>
                        <span className="font-bold text-gray-900">${req.quotedPrice}</span>
                      </div>
                      <div className="bg-white p-2 rounded-xl border border-rose-100">
                        <span className="text-gray-500 text-[10px] block">تكلفة التوصيل</span>
                        <span className="font-bold text-gray-900">${req.quotedShipping || 0}</span>
                      </div>
                      <div className="bg-white p-2 rounded-xl border border-rose-100">
                        <span className="text-gray-500 text-[10px] block">الإجمالي الشامل</span>
                        <span className="font-black text-rose-900 text-sm">
                          ${req.quotedPrice + (req.quotedShipping || 0)}
                        </span>
                      </div>
                    </div>

                    {req.adminNotes && (
                      <p className="text-xs text-gray-700 bg-white p-2.5 rounded-xl border border-rose-100">
                        ملاحظات الإدارة: {req.adminNotes}
                      </p>
                    )}

                    {hasQuote && (
                      <div className="flex flex-wrap items-center gap-3 pt-2">
                        <button
                          type="button"
                          onClick={() => handleApproveQuote(req.id)}
                          className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>أوافق على العرض وتأكيد الطلب</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setCancelReqId(req.id)}
                          className="py-2.5 px-4 bg-white hover:bg-rose-50 text-rose-700 font-bold text-xs rounded-xl border border-rose-200 transition-colors cursor-pointer"
                        >
                          رفض العرض
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {!hasQuote && canCancel && (
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={() => setCancelReqId(req.id)}
                      className="text-xs text-rose-700 hover:text-rose-900 font-medium cursor-pointer"
                    >
                      إلغاء الطلب
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(cancelReqId)}
        title="تأكيد إلغاء طلب التوفير"
        message="هل أنت متأكد من إلغاء هذا الطلب؟"
        confirmLabel="نعم، إلغاء"
        onConfirm={confirmCancelRequest}
        onCancel={() => setCancelReqId(null)}
      />
    </div>
  );
};
