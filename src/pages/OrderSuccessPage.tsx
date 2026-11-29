import React, { useState } from 'react';
import { CheckCircle2, Package, MessageCircle, Home, FileText } from 'lucide-react';
import { Order, StoreSettings } from '../types';
import { OrderInvoiceModal } from '../components/common/OrderInvoiceModal';

interface OrderSuccessPageProps {
  order: Order | null;
  setCurrentTab: (tab: string) => void;
  storeSettings: StoreSettings;
}

export const OrderSuccessPage: React.FC<OrderSuccessPageProps> = ({
  order,
  setCurrentTab,
  storeSettings,
}) => {
  const [invoiceOpen, setInvoiceOpen] = useState(false);

  if (!order) {
    return (
      <div className="text-center py-16 space-y-4">
        <h2 className="text-xl font-bold">لا يوجد طلب حديث</h2>
        <button
          type="button"
          onClick={() => setCurrentTab('home')}
          className="bg-rose-800 text-white px-5 py-2 rounded-xl text-xs font-bold cursor-pointer"
        >
          العودة للرئيسية
        </button>
      </div>
    );
  }

  const whatsappRaw = (storeSettings.whatsapp || '+967775881280').replace(/[^0-9]/g, '');
  const whatsappMessage = encodeURIComponent(
    `مرحباً خدمة عملاء متجر الوقزة، قمت بطلب جديد برقم: ${order.orderNumber}، بقيمة $${order.total} إلى ${order.city} - ${order.governorate}.`
  );

  return (
    <div className="max-w-2xl mx-auto py-8 sm:py-12 space-y-6 pb-16">
      <div className="bg-white rounded-3xl p-6 sm:p-10 border border-gray-200/90 shadow-xl text-center space-y-6">
        <div className="w-20 h-20 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto shadow-inner border border-emerald-200">
          <CheckCircle2 className="w-10 h-10" />
        </div>

        <div className="space-y-2">
          <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
            تم استلام وتثبيت طلبك بنجاح!
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-gray-900">
            شكراً لثقتكم بمتجر الوقزة
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 max-w-md mx-auto">
            «اختيارك أسهل… ووصولك أسرع» — يجري الآن تجهيز الطلبية للشحن إلى عنوانك.
          </p>
        </div>

        <div className="bg-gray-50 rounded-2xl p-4 sm:p-5 border border-gray-200 text-xs space-y-2.5 text-right">
          <div className="flex items-center justify-between pb-2 border-b border-gray-200">
            <span className="text-gray-500 font-bold">رقم الطلب:</span>
            <span className="font-mono font-black text-rose-900 text-sm">{order.orderNumber}</span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-gray-500">المستلم:</span>
            <span className="font-bold text-gray-900">
              {order.customerName} ({order.customerPhone})
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-gray-500">العنوان:</span>
            <span className="font-medium text-gray-800">
              {order.governorate}، {order.city} - {order.address}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-gray-500">طريقة الدفع:</span>
            <span className="font-bold text-gray-900">
              {order.paymentMethod === 'cod'
                ? 'الدفع عند الاستلام'
                : order.paymentMethod === 'online_payment'
                ? 'الدفع الإلكتروني'
                : 'تحويل بنكي / محفظة'}
            </span>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-gray-200 font-bold tabular-nums">
            <span className="text-gray-700">المبلغ الإجمالي:</span>
            <span className="text-rose-900 text-base font-black">${order.total}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <a
            href={`https://wa.me/${whatsappRaw}?text=${whatsappMessage}`}
            target="_blank"
            rel="noreferrer"
            className="w-full py-3.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-2"
          >
            <MessageCircle className="w-5 h-5 fill-current" />
            <span>تأكيد عبر واتساب فوراً</span>
          </a>

          <button
            type="button"
            onClick={() => setInvoiceOpen(true)}
            className="w-full py-3.5 px-4 bg-gray-900 hover:bg-black text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            <span>عرض وطباعة الفاتورة</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={() => setCurrentTab('my_orders')}
            className="py-3 px-4 bg-rose-800 hover:bg-rose-900 text-white font-bold text-xs rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-center gap-1.5"
          >
            <Package className="w-4 h-4" />
            <span>عرض طلباتي وتتبع الشحنة</span>
          </button>

          <button
            type="button"
            onClick={() => setCurrentTab('home')}
            className="py-3 px-4 bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold text-xs rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
          >
            <Home className="w-4 h-4" />
            <span>العودة للصفحة الرئيسية</span>
          </button>
        </div>
      </div>

      <OrderInvoiceModal
        order={invoiceOpen ? order : null}
        storeSettings={storeSettings}
        onClose={() => setInvoiceOpen(false)}
      />
    </div>
  );
};
