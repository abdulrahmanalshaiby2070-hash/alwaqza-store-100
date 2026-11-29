import React, { useState, useEffect } from 'react';
import {
  Link2,
  Sparkles,
  CheckCircle2,
  HelpCircle,
  Send,
  Eye,
  ShieldAlert,
} from 'lucide-react';
import { collection, addDoc } from 'firebase/firestore';
import {
  db,
  logFirestoreError,
  getFriendlyFirestoreErrorMessage,
  OperationType,
} from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { ImageUploader } from '../components/common/ImageUploader';
import confetti from 'canvas-confetti';

interface RequestProductPageProps {
  setCurrentTab: (tab: string) => void;
  onOpenAuth: () => void;
}

export const RequestProductPage: React.FC<RequestProductPageProps> = ({
  setCurrentTab,
  onOpenAuth,
}) => {
  const { currentUser, userProfile } = useAuth();
  const { showToast } = useCart();

  const [productUrl, setProductUrl] = useState('');
  const [productName, setProductName] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [colorOrSize, setColorOrSize] = useState('');
  const [notes, setNotes] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [customerName, setCustomerName] = useState(userProfile?.displayName || '');
  const [customerPhone, setCustomerPhone] = useState(userProfile?.phoneNumber || '');

  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submittedId, setSubmittedId] = useState('');

  useEffect(() => {
    if (userProfile) {
      if (!customerName) setCustomerName(userProfile.displayName || '');
      if (!customerPhone) setCustomerPhone(userProfile.phoneNumber || '');
    }
  }, [userProfile]);

  const handlePasteUrl = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text && (text.startsWith('http://') || text.startsWith('https://'))) {
        setProductUrl(text);
        showToast('تم لصق الرابط من الحافظة!');
      } else {
        showToast('لم يتم العثور على رابط صالح في الحافظة');
      }
    } catch {
      showToast('يرجى لصق الرابط يدوياً في الحقل');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!productUrl.trim()) {
      showToast('يرجى إدخال رابط المنتج المطلوب.');
      return;
    }

    if (!customerName.trim() || !customerPhone.trim()) {
      showToast('يرجى إدخال الاسم ورقم الهاتف للتواصل معك فور توفير العرض.');
      return;
    }

    if (!currentUser) {
      onOpenAuth();
      return;
    }

    setLoading(true);
    const nowIso = new Date().toISOString();

    try {
      const newRequest = {
        userId: currentUser.uid,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        productUrl: productUrl.trim(),
        productName: productName.trim() || 'منتج من رابط خارجي',
        quantity: Math.max(1, Number(quantity) || 1),
        colorOrSize: colorOrSize.trim(),
        imageUrl: imageUrl.trim(),
        notes: notes.trim(),
        status: 'new',
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const docRef = await addDoc(collection(db, 'product_requests'), newRequest);
      setSubmittedId(docRef.id);
      setSubmitted(true);

      confetti({ particleCount: 80, spread: 60, origin: { y: 0.6 } });
      showToast('تم إرسال طلب توفير المنتج بنجاح! سيتم التواصل معك قريباً.');
    } catch (error) {
      logFirestoreError(error, OperationType.CREATE, 'product_requests');
      showToast(getFriendlyFirestoreErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setProductUrl('');
    setProductName('');
    setQuantity(1);
    setColorOrSize('');
    setNotes('');
    setImageUrl('');
    setSubmitted(false);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-12">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-rose-950 via-rose-900 to-rose-950 p-6 sm:p-10 text-white shadow-xl border-2 border-amber-400/40">
        <div className="relative z-10 space-y-3">
          <div className="inline-flex items-center gap-1.5 bg-amber-400 text-rose-950 font-black text-xs px-3 py-1 rounded-full shadow-md">
            <Sparkles className="w-3.5 h-3.5" />
            <span>خدمة الوقزة المميزة</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-black text-white leading-tight">
            أرسل رابطك… ونحن نوفر لك المنتج!
          </h1>
          <p className="text-xs sm:text-base text-rose-100 max-w-2xl leading-relaxed">
            «اخترها… ونحن نوصلها!» — هل أعجبك منتج في أمازون، نون، علي إكسبرس، أو أي متجر إلكتروني؟
            ألصق الرابط وسيتولى فريق الوقزة فحص المنتج، تحديد أفضل سعر وتكلفة التوصيل، والتوصيل لباب بيتك!
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setCurrentTab('my_requests')}
              className="bg-white/10 hover:bg-white/20 text-white text-xs font-bold px-4 py-2 rounded-xl backdrop-blur-xs transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Eye className="w-4 h-4 text-amber-300" />
              <span>متابعة طلبات التوفير السابقة</span>
            </button>
          </div>
        </div>
      </div>

      {submitted ? (
        <div className="bg-white rounded-3xl p-8 sm:p-12 text-center border border-gray-200/90 shadow-lg space-y-6 animate-in fade-in zoom-in-95 duration-300">
          <div className="w-20 h-20 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto shadow-inner border border-emerald-200">
            <CheckCircle2 className="w-10 h-10" />
          </div>

          <div className="space-y-2 max-w-md mx-auto">
            <h2 className="text-2xl font-black text-gray-900">تم استلام طلب التوفير بنجاح!</h2>
            <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
              يقوم فريق المشتريات بمراجعة الرابط والتحقق من التوفر وحساب التكلفة الإجمالية بدقة.
            </p>
          </div>

          <div className="p-4 bg-gray-50 rounded-2xl border border-gray-200 text-xs text-gray-700 max-w-sm mx-auto space-y-1">
            <div className="flex justify-between font-bold">
              <span>رقم الطلب المرجعي:</span>
              <span className="text-rose-900 font-mono">REQ-{submittedId.slice(0, 8).toUpperCase()}</span>
            </div>
            <div className="flex justify-between text-gray-500">
              <span>الحالة:</span>
              <span className="bg-amber-100 text-amber-900 px-2 py-0.5 rounded font-bold">
                قيد المراجعة
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setCurrentTab('my_requests')}
              className="bg-rose-800 hover:bg-rose-900 text-white text-xs sm:text-sm font-bold px-6 py-3 rounded-xl shadow-md transition-all cursor-pointer"
            >
              عرض حالة الطلب وموافقة السعر
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs sm:text-sm font-bold px-5 py-3 rounded-xl transition-all cursor-pointer"
            >
              إرسال رابط منتج آخر
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          <div className="lg:col-span-2 bg-white rounded-3xl p-6 sm:p-8 border border-gray-200/90 shadow-sm space-y-6">
            <div className="flex items-center gap-2 border-b border-gray-100 pb-4">
              <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-800 flex items-center justify-center font-bold">
                <Link2 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-black text-gray-900 text-base">نموذج طلب توفير المنتج</h3>
                <p className="text-xs text-gray-500">أدخل معلومات الرابط بدقة لمراجعة سريعة</p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-gray-800 flex items-center gap-1">
                    <span>رابط المنتج من الموقع الخارجي</span>
                    <span className="text-rose-600">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={handlePasteUrl}
                    className="text-[11px] font-bold text-rose-800 hover:text-rose-950 flex items-center gap-1 cursor-pointer bg-rose-50 px-2.5 py-0.5 rounded-lg border border-rose-200"
                  >
                    <span>لصق من الحافظة</span>
                  </button>
                </div>
                <div className="relative">
                  <input
                    type="url"
                    required
                    value={productUrl}
                    onChange={(e) => setProductUrl(e.target.value)}
                    placeholder="https://www.amazon.com/dp/... أو أي موقع آخر"
                    className="w-full pl-3 pr-10 py-2.5 text-xs border border-gray-300 rounded-xl focus:ring-2 focus:ring-rose-800 focus:outline-hidden text-left dir-ltr"
                  />
                  <Link2 className="w-4 h-4 text-gray-400 absolute right-3 top-3" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-800 mb-1.5">
                  اسم المنتج أو ماركته (اختياري)
                </label>
                <input
                  type="text"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder="مثال: سماعات سوني WH-1000XM5 أو جاكيت شتوي"
                  className="w-full px-3 py-2.5 text-xs border border-gray-300 rounded-xl focus:ring-2 focus:ring-rose-800 focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-800 mb-1.5">
                    الكمية المطلوبة <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="1000"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(Number(e.target.value))}
                    className="w-full px-3 py-2.5 text-xs border border-gray-300 rounded-xl focus:ring-2 focus:ring-rose-800 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-800 mb-1.5">
                    اللون أو المقاس (إن وجد)
                  </label>
                  <input
                    type="text"
                    value={colorOrSize}
                    onChange={(e) => setColorOrSize(e.target.value)}
                    placeholder="مثال: أسود، مقاس L، أو سعة 256GB"
                    className="w-full px-3 py-2.5 text-xs border border-gray-300 rounded-xl focus:ring-2 focus:ring-rose-800 focus:outline-hidden"
                  />
                </div>
              </div>

              <ImageUploader
                mode="single"
                folder="requests"
                label="صورة توضيحية للمنتج (اختياري)"
                hint="ارفع من الجهاز أو ألصق رابطاً"
                value={imageUrl}
                onChange={setImageUrl}
              />

              <div>
                <label className="block text-xs font-bold text-gray-800 mb-1.5">
                  ملاحظات أو مواصفات خاصة إضافية
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="أي تفاصيل ترغب بإيصالها لفريق المشتريات (كود الموديل، سرعة التوصيل المطلوبة، إلخ)"
                  className="w-full px-3 py-2.5 text-xs border border-gray-300 rounded-xl focus:ring-2 focus:ring-rose-800 focus:outline-hidden"
                />
              </div>

              <div className="p-4 bg-gray-50 rounded-2xl border border-gray-200 space-y-3">
                <h4 className="text-xs font-bold text-gray-800">بيانات التواصل لموافقتك على السعر:</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-600 mb-1">
                      اسمك الكامل <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="اسمك الكريم"
                      className="w-full px-3 py-2 text-xs border border-gray-300 rounded-xl bg-white focus:ring-2 focus:ring-rose-800 focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-600 mb-1">
                      رقم هاتفك أو واتساب <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="770 000 000"
                      className="w-full px-3 py-2 text-xs border border-gray-300 rounded-xl bg-white focus:ring-2 focus:ring-rose-800 focus:outline-hidden text-left dir-ltr"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  <strong>تنويه الشفافية:</strong> إرسال الرابط لا يُعتبر عملية شراء ملزمة ولا يترتب عليه أي دفع؛ ستتلقى عرض سعر شامل للمنتج والتوصيل ويمكنك قبوله أو رفضه بكل حرية.
                </p>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 px-4 bg-gradient-to-r from-rose-800 to-rose-900 hover:from-rose-900 hover:to-rose-950 text-white font-black text-sm rounded-2xl shadow-lg border border-amber-400/50 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                <span>{loading ? 'جارٍ إرسال الطلب...' : 'إرسال طلب توفير المنتج الآن'}</span>
              </button>
            </form>
          </div>

          <div className="space-y-4">
            <div className="bg-white rounded-3xl p-6 border border-gray-200/90 shadow-sm space-y-4">
              <h3 className="font-bold text-sm text-gray-900 flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-rose-800" />
                <span>مراحل معالجة طلب التوفير</span>
              </h3>

              <div className="space-y-3 text-xs text-gray-600">
                <div className="flex items-start gap-2.5">
                  <div className="w-5 h-5 rounded-full bg-rose-100 text-rose-800 font-bold flex items-center justify-center shrink-0 text-[10px]">
                    1
                  </div>
                  <div>
                    <span className="font-bold text-gray-800 block">جديد & قيد المراجعة:</span>
                    <span>يقوم المختصون بفحص الرابط والمواصفات للتأكد من الموثوقية.</span>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="w-5 h-5 rounded-full bg-rose-100 text-rose-800 font-bold flex items-center justify-center shrink-0 text-[10px]">
                    2
                  </div>
                  <div>
                    <span className="font-bold text-gray-800 block">تم تحديد السعر & بانتظار موافقتك:</span>
                    <span>يتم إدراج السعر النهائي وتكلفة الشحن والمدة التقديرية في حسابك.</span>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold flex items-center justify-center shrink-0 text-[10px]">
                    3
                  </div>
                  <div>
                    <span className="font-bold text-gray-800 block">موافقتك وتأكيد التوفير:</span>
                    <span>بعد ضغطك على «موافقة»، نبدأ بالشراء الفوري وشحنه إليك!</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-rose-50 rounded-3xl p-5 border border-rose-200 text-center space-y-2">
              <span className="text-xl">✨</span>
              <h4 className="font-black text-rose-900 text-sm">متجر الوقزة</h4>
              <p className="text-xs text-rose-800 font-bold">«اخترها… ونحن نوصلها!»</p>
              <p className="text-[11px] text-gray-600">اختيارك أسهل… ووصولك أسرع</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
