import React, { useState } from 'react';
import { X, Printer, Share2, CheckCircle2, Phone, MapPin } from 'lucide-react';
import { Order, StoreSettings } from '../../types';

interface OrderInvoiceModalProps {
  order: Order | null;
  storeSettings: StoreSettings;
  onClose: () => void;
}

const STATUS_LABELS: Record<string, string> = {
  new: 'جديد',
  under_review: 'قيد المراجعة',
  confirmed: 'مؤكد',
  processing: 'قيد التجهيز',
  shipped: 'خرج للتوصيل',
  delivered: 'تم التسليم',
  cancelled: 'ملغي',
};

const PAYMENT_LABELS: Record<string, string> = {
  cod: 'الدفع عند الاستلام',
  bank_transfer: 'تحويل مصرفي / محفظة إلكترونية',
  online_payment: 'دفع إلكتروني',
};

export const OrderInvoiceModal: React.FC<OrderInvoiceModalProps> = ({
  order,
  storeSettings,
  onClose,
}) => {
  const [copiedNotice, setCopiedNotice] = useState(false);

  if (!order) return null;

  const handlePrint = () => {
    try {
      window.print();
    } catch {
      handleShareInvoice();
    }
  };

  const handleShareInvoice = async () => {
    const itemsText = (order.items || [])
      .map(
        (it) =>
          `- ${it.name} (${it.quantity} × $${it.price}) = $${(it.price * it.quantity)
            .toFixed(2)
            .replace(/\.00$/, '')}`
      )
      .join('\n');

    const text = [
      `فاتورة ${storeSettings.storeName} — رقم الطلب: ${order.orderNumber}`,
      `الحالة: ${STATUS_LABELS[order.status] || order.status}`,
      `العميل: ${order.customerName} (${order.customerPhone})`,
      `العنوان: ${order.governorate} - ${order.city} - ${order.address}`,
      `طريقة الدفع: ${PAYMENT_LABELS[order.paymentMethod] || order.paymentMethod}`,
      ``,
      `المنتجات:`,
      itemsText,
      ``,
      `المجموع الفرعي: $${order.subtotal}`,
      `رسوم التوصيل: ${order.shippingCost === 0 ? 'مجاناً' : `$${order.shippingCost}`}`,
      `الإجمالي المستحق: $${order.total}`,
    ].join('\n');

    if (navigator.share) {
      try {
        await navigator.share({
          title: `فاتورة ${order.orderNumber}`,
          text,
        });
        return;
      } catch {
        // Fallback to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(text);
      setCopiedNotice(true);
      window.setTimeout(() => setCopiedNotice(false), 2500);
    } catch {
      // ignore if clipboard blocked
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto safe-top safe-bottom">
      <div onClick={onClose} className="fixed inset-0 bg-black/60 backdrop-blur-xs print:hidden" />

      <div className="relative bg-white w-full max-w-2xl max-h-modal overflow-y-auto rounded-3xl shadow-2xl border border-gray-200 z-10 p-5 sm:p-8 space-y-6 my-auto">
        {/* Top Action Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-4 print:hidden">
          <div className="flex items-center gap-2">
            <span className="text-sm font-black text-gray-900">فاتورة الطلب الرسمية</span>
            <span className="font-mono text-xs text-rose-800 font-bold bg-rose-50 px-2 py-0.5 rounded-lg">
              {order.orderNumber}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleShareInvoice}
              className="flex items-center gap-1.5 bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold px-3 py-2 rounded-xl cursor-pointer transition-colors"
            >
              <Share2 className="w-4 h-4 text-rose-800" />
              <span>{copiedNotice ? 'تم نسخ الفاتورة ✓' : 'مشاركة / نسخ'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 bg-rose-800 hover:bg-rose-900 text-white text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة / PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 cursor-pointer"
              aria-label="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Invoice Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gray-50 p-4 rounded-2xl border border-gray-200">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-white p-1 border border-gray-200 shrink-0">
              <img
                src="/assets/aistudio/SAVE_________________1199c6ee.jpg"
                alt="شعار متجر الوقزة"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <h2 className="font-black text-base text-gray-900">{storeSettings.storeName}</h2>
              <p className="text-xs text-rose-800 font-bold">{storeSettings.storeSlogan}</p>
              <p className="text-[11px] text-gray-500 mt-0.5 dir-ltr text-right font-mono">
                {storeSettings.phone}{storeSettings.email ? ` • ${storeSettings.email}` : ''}
              </p>
            </div>
          </div>

          <div className="text-xs space-y-1 sm:text-left">
            <div className="font-mono font-black text-rose-900 text-sm">{order.orderNumber}</div>
            <div className="text-gray-500">
              التاريخ: {new Date(order.createdAt).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })}
            </div>
            <div className="font-bold text-gray-800">
              الحالة: {STATUS_LABELS[order.status] || order.status}
            </div>
          </div>
        </div>

        {/* Customer & Delivery Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-2xl border border-gray-200 space-y-1.5">
            <span className="font-black text-gray-900 block mb-1">بيانات العميل والمستلم</span>
            <p className="text-gray-800 font-bold">{order.customerName}</p>
            <p className="text-gray-600 flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-rose-800" />
              <span className="font-mono dir-ltr">{order.customerPhone}</span>
            </p>
            <p className="text-gray-600 flex items-start gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-rose-800 shrink-0 mt-0.5" />
              <span>
                {order.governorate} - {order.city}
                {order.area ? ` (${order.area})` : ''} — {order.address}
              </span>
            </p>
          </div>

          <div className="p-4 rounded-2xl border border-gray-200 space-y-1.5">
            <span className="font-black text-gray-900 block mb-1">تفاصيل الدفع والتوصيل</span>
            <p className="text-gray-700">
              طريقة الدفع: <strong>{PAYMENT_LABELS[order.paymentMethod] || order.paymentMethod}</strong>
            </p>
            {order.deliveryZoneName && (
              <p className="text-gray-700">
                منطقة التوصيل: <strong>{order.deliveryZoneName}</strong>
              </p>
            )}
            {order.couponCode && (
              <p className="text-emerald-700 font-bold">
                كوبون الخصم المطبق: {order.couponCode}
              </p>
            )}
            {order.notes && (
              <p className="text-gray-500 pt-1 border-t border-gray-100">ملاحظات: {order.notes}</p>
            )}
          </div>
        </div>

        {/* Items Table */}
        <div className="overflow-x-auto border border-gray-200 rounded-2xl">
          <table className="w-full text-right text-xs">
            <thead className="bg-gray-50 text-gray-600 font-bold border-b border-gray-200">
              <tr>
                <th className="p-3">المنتج</th>
                <th className="p-3 text-center">الكمية</th>
                <th className="p-3 text-center">سعر الوحدة</th>
                <th className="p-3 text-left">الإجمالي</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {order.items.map((item, idx) => (
                <tr key={idx}>
                  <td className="p-3">
                    <div className="font-bold text-gray-900">{item.name}</div>
                    {(item.selectedColor || item.selectedSize) && (
                      <div className="text-[11px] text-gray-500">
                        {item.selectedColor && `اللون: ${item.selectedColor} `}
                        {item.selectedSize && `• المقاس: ${item.selectedSize}`}
                      </div>
                    )}
                  </td>
                  <td className="p-3 text-center font-mono tabular-nums">{item.quantity}</td>
                  <td className="p-3 text-center font-mono tabular-nums">${item.price}</td>
                  <td className="p-3 text-left font-bold font-mono tabular-nums text-gray-900">
                    ${(item.price * item.quantity).toFixed(2).replace(/\.00$/, '')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Summary Totals */}
        <div className="bg-rose-50/60 border border-rose-200 rounded-2xl p-4 space-y-2 text-xs">
          <div className="flex justify-between text-gray-700">
            <span>المجموع الفرعي:</span>
            <span className="font-bold font-mono tabular-nums">${order.subtotal}</span>
          </div>
          {order.discountAmount && order.discountAmount > 0 ? (
            <div className="flex justify-between text-emerald-700 font-bold">
              <span>الخصم {order.couponCode ? `(${order.couponCode})` : ''}:</span>
              <span className="font-mono tabular-nums">-${order.discountAmount}</span>
            </div>
          ) : null}
          <div className="flex justify-between text-gray-700">
            <span>رسوم التوصيل:</span>
            <span className="font-bold font-mono tabular-nums">
              {order.shippingCost === 0 ? 'مجاناً' : `$${order.shippingCost}`}
            </span>
          </div>
          <div className="flex justify-between text-base font-black text-rose-950 border-t border-rose-200 pt-2">
            <span>الإجمالي المستحق:</span>
            <span className="font-mono tabular-nums">${order.total}</span>
          </div>
        </div>

        <div className="flex items-center justify-center gap-2 text-[11px] text-gray-500 pt-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>شكراً لتسوقكم من متجر الوقزة — فاتورة إلكترونية معتمدة</span>
        </div>
      </div>
    </div>
  );
};
