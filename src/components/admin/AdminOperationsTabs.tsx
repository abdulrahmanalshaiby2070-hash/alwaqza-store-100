import React, { useState } from 'react';
import {
  Users,
  MapPin,
  Ticket,
  Bell,
  Shield,
  MessageCircle,
  Trash2,
  Edit2,
  Plus,
  CheckCircle2,
  Search,
  Send,
  Mail,
} from 'lucide-react';
import { doc, setDoc, addDoc, updateDoc, deleteDoc, collection } from 'firebase/firestore';
import {
  db,
  logFirestoreError,
  getFriendlyFirestoreErrorMessage,
  OperationType,
} from '../../lib/firebase';
import {
  UserProfile,
  Order,
  ContactMessage,
  DeliveryZone,
  Coupon,
  CouponType,
  NotificationItem,
  StaffMember,
  StaffPermission,
} from '../../types';

export const STAFF_PERMISSION_LABELS: { key: StaffPermission; label: string }[] = [
  { key: 'view_reports', label: 'عرض التقارير والمبيعات' },
  { key: 'manage_orders', label: 'إدارة وتأكيد الطلبات' },
  { key: 'manage_requests', label: 'إدارة طلبات الروابط الخارجية' },
  { key: 'manage_products', label: 'إدارة المنتجات والمخزون' },
  { key: 'manage_categories', label: 'إدارة الأقسام' },
  { key: 'manage_customers', label: 'عرض العملاء والرسائل' },
  { key: 'manage_zones', label: 'إدارة مناطق التوصيل' },
  { key: 'manage_coupons', label: 'إدارة الكوبونات والعروض' },
  { key: 'manage_notifications', label: 'إرسال الإشعارات' },
  { key: 'manage_banners', label: 'إدارة البنرات التسويقية' },
  { key: 'manage_settings', label: 'تعديل إعدادات المتجر' },
];

// ==================== 1. Customers & Contact Messages Tab ====================
interface CustomersTabProps {
  customers: UserProfile[];
  orders: Order[];
  contactMessages: ContactMessage[];
  isSuperAdmin: boolean;
  onAssignStaff: (user: UserProfile) => void;
  onRefresh: () => void;
  showToast: (msg: string) => void;
  onConfirmAction: (title: string, message: string, action: () => Promise<void>) => void;
}

export const AdminCustomersTab: React.FC<CustomersTabProps> = ({
  customers,
  orders,
  contactMessages,
  isSuperAdmin,
  onAssignStaff,
  onRefresh,
  showToast,
  onConfirmAction,
}) => {
  const [search, setSearch] = useState('');
  const [msgFilter, setMsgFilter] = useState<'all' | 'new' | 'resolved'>('all');

  const filteredCustomers = customers.filter((u) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (u.displayName || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.phoneNumber || '').includes(q) ||
      (u.city || '').toLowerCase().includes(q)
    );
  });

  const handleToggleMessageStatus = async (msg: ContactMessage) => {
    const nextStatus = msg.status === 'new' ? 'resolved' : 'new';
    try {
      await updateDoc(doc(db, 'contact_messages', msg.id), { status: nextStatus });
      showToast(nextStatus === 'resolved' ? 'تم تحديد الرسالة كـ "تمت المعالجة"' : 'تمت إعادة فتح الرسالة');
      onRefresh();
    } catch (err) {
      logFirestoreError(err, OperationType.UPDATE, `contact_messages/${msg.id}`);
      showToast(getFriendlyFirestoreErrorMessage(err));
    }
  };

  const handleDeleteMessage = (id: string) => {
    onConfirmAction('حذف الرسالة', 'هل أنت متأكد من حذف رسالة التواصل نهائياً؟', async () => {
      try {
        await deleteDoc(doc(db, 'contact_messages', id));
        showToast('تم حذف الرسالة بنجاح');
        onRefresh();
      } catch (err) {
        logFirestoreError(err, OperationType.DELETE, `contact_messages/${id}`);
        showToast(getFriendlyFirestoreErrorMessage(err));
      }
    });
  };

  const filteredMessages = contactMessages.filter((m) =>
    msgFilter === 'all' ? true : m.status === msgFilter
  );

  return (
    <div className="space-y-6">
      {/* Customers List */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-200/90 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-4">
          <div>
            <h2 className="text-lg font-black text-gray-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-rose-800" />
              <span>قائمة العملاء المسجلين ({customers.length})</span>
            </h2>
            <p className="text-xs text-gray-500">عرض بيانات العملاء، إجمالي المشتريات، والتواصل السريع</p>
          </div>
          <div className="relative">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث بالاسم، البريد، الهاتف..."
              className="bg-gray-50 border border-gray-300 rounded-xl pr-8 pl-3 py-2 text-xs w-60"
            />
            <Search className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-2.5" />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-gray-50 text-gray-600 font-bold border-b border-gray-200">
              <tr>
                <th className="p-3">العميل</th>
                <th className="p-3">الهاتف والمدينة</th>
                <th className="p-3">عدد الطلبات</th>
                <th className="p-3">إجمالي المشتريات</th>
                <th className="p-3">الصلاحية</th>
                <th className="p-3">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredCustomers.map((u) => {
                const userOrders = orders.filter((o) => o.userId === u.userId && o.status !== 'cancelled');
                const spent = userOrders.reduce((s, o) => s + (o.total || 0), 0);
                const cleanPhone = (u.phoneNumber || '').replace(/[^0-9]/g, '').replace(/^967/, '');
                return (
                  <tr key={u.userId} className="hover:bg-gray-50/70">
                    <td className="p-3">
                      <span className="font-bold text-gray-900 block">{u.displayName || 'عميل'}</span>
                      <span className="text-[11px] text-gray-400 font-mono">{u.email}</span>
                    </td>
                    <td className="p-3">
                      <span className="font-mono text-gray-700 block dir-ltr text-right">
                        {u.phoneNumber || '—'}
                      </span>
                      <span className="text-[11px] text-gray-400">
                        {[u.governorate, u.city].filter(Boolean).join(' - ') || '—'}
                      </span>
                    </td>
                    <td className="p-3 font-bold font-mono tabular-nums">{userOrders.length}</td>
                    <td className="p-3 font-black text-rose-900 font-mono tabular-nums">
                      ${spent.toFixed(2).replace(/\.00$/, '')}
                    </td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          u.role === 'admin'
                            ? 'bg-amber-100 text-amber-900'
                            : u.role === 'staff'
                            ? 'bg-purple-100 text-purple-900'
                            : 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {u.role === 'admin' ? 'مدير' : u.role === 'staff' ? 'موظف' : 'عميل'}
                      </span>
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-1.5">
                        {cleanPhone && (
                          <a
                            href={`https://wa.me/967${cleanPhone}`}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-lg font-bold flex items-center gap-1"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>واتساب</span>
                          </a>
                        )}
                        {isSuperAdmin && u.role !== 'admin' && (
                          <button
                            onClick={() => onAssignStaff(u)}
                            className="px-2.5 py-1.5 bg-purple-50 text-purple-800 hover:bg-purple-100 rounded-lg font-bold cursor-pointer"
                          >
                            تعيين كموظف
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredCustomers.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-gray-400">
                    لا توجد حسابات عملاء مطابقة للبحث.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Customer Contact Messages */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-200/90 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4">
          <h3 className="text-base font-black text-gray-900 flex items-center gap-2">
            <Mail className="w-5 h-5 text-rose-800" />
            <span>رسائل تواصل العملاء ({contactMessages.length})</span>
          </h3>
          <select
            value={msgFilter}
            onChange={(e) => setMsgFilter(e.target.value as any)}
            className="bg-gray-50 border border-gray-300 rounded-xl px-3 py-1.5 text-xs font-bold"
          >
            <option value="all">جميع الرسائل</option>
            <option value="new">جديدة</option>
            <option value="resolved">تمت المعالجة</option>
          </select>
        </div>

        <div className="space-y-3">
          {filteredMessages.length === 0 ? (
            <p className="text-xs text-gray-400 text-center py-6">لا توجد رسائل تواصل حالياً.</p>
          ) : (
            filteredMessages.map((msg) => {
              const cleanPhone = msg.phone.replace(/[^0-9]/g, '').replace(/^967/, '');
              return (
                <div
                  key={msg.id}
                  className="p-4 rounded-2xl border border-gray-200 bg-gray-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-gray-900">{msg.name}</span>
                      <span className="font-mono text-gray-500 dir-ltr">{msg.phone}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          msg.status === 'resolved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {msg.status === 'resolved' ? 'تمت المعالجة' : 'جديدة'}
                      </span>
                    </div>
                    <p className="text-gray-700 leading-relaxed">{msg.message}</p>
                    <span className="text-[10px] text-gray-400 block">
                      {new Date(msg.createdAt).toLocaleString('ar-EG')}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={`https://wa.me/967${cleanPhone}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-xl font-bold flex items-center gap-1"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>رد واتساب</span>
                    </a>
                    <button
                      onClick={() => handleToggleMessageStatus(msg)}
                      className="px-3 py-1.5 bg-white border border-gray-300 hover:bg-gray-100 rounded-xl font-bold cursor-pointer"
                    >
                      {msg.status === 'resolved' ? 'إعادة فتح' : 'تحديد كمعالجة ✓'}
                    </button>
                    {isSuperAdmin && (
                      <button
                        onClick={() => handleDeleteMessage(msg.id)}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                        title="حذف"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

// ==================== 2. Delivery Zones Tab ====================
interface ZonesTabProps {
  zones: DeliveryZone[];
  onRefresh: () => void;
  showToast: (msg: string) => void;
  onConfirmAction: (title: string, message: string, action: () => Promise<void>) => void;
}

export const AdminZonesTab: React.FC<ZonesTabProps> = ({
  zones,
  onRefresh,
  showToast,
  onConfirmAction,
}) => {
  const [editingZone, setEditingZone] = useState<DeliveryZone | null>(null);
  const [name, setName] = useState('');
  const [shippingFee, setShippingFee] = useState(3);
  const [estimatedDays, setEstimatedDays] = useState('1 إلى 3 أيام عمل');
  const [order, setOrder] = useState(zones.length + 1);
  const [active, setActive] = useState(true);

  const resetForm = () => {
    setEditingZone(null);
    setName('');
    setShippingFee(3);
    setEstimatedDays('1 إلى 3 أيام عمل');
    setOrder(zones.length + 1);
    setActive(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      const payload = {
        name: name.trim(),
        shippingFee: Number(shippingFee) || 0,
        estimatedDays: estimatedDays.trim() || '1 إلى 3 أيام عمل',
        order: Number(order) || 1,
        active,
      };
      if (editingZone) {
        await updateDoc(doc(db, 'delivery_zones', editingZone.id), payload);
        showToast('تم تحديث منطقة التوصيل بنجاح');
      } else {
        await addDoc(collection(db, 'delivery_zones'), payload);
        showToast('تمت إضافة منطقة التوصيل بنجاح');
      }
      resetForm();
      onRefresh();
    } catch (err) {
      logFirestoreError(err, OperationType.WRITE, 'delivery_zones');
      showToast(getFriendlyFirestoreErrorMessage(err));
    }
  };

  const handleDelete = (zone: DeliveryZone) => {
    onConfirmAction('حذف منطقة التوصيل', `هل تريد حذف منطقة "${zone.name}"؟`, async () => {
      try {
        await deleteDoc(doc(db, 'delivery_zones', zone.id));
        showToast('تم حذف منطقة التوصيل');
        onRefresh();
      } catch (err) {
        logFirestoreError(err, OperationType.DELETE, `delivery_zones/${zone.id}`);
        showToast(getFriendlyFirestoreErrorMessage(err));
      }
    });
  };

  return (
    <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-200/90 shadow-sm space-y-6">
      <div className="border-b border-gray-100 pb-4">
        <h2 className="text-lg font-black text-gray-900 flex items-center gap-2">
          <MapPin className="w-5 h-5 text-rose-800" />
          <span>إدارة مناطق التوصيل ورسوم الشحن ({zones.length})</span>
        </h2>
        <p className="text-xs text-gray-500">تحديد رسوم الشحن والمدة التقديرية لكل محافظة أو منطقة</p>
      </div>

      <form onSubmit={handleSave} className="p-4 bg-gray-50 rounded-2xl border border-gray-200 space-y-3 text-xs">
        <h4 className="font-bold text-gray-900">
          {editingZone ? `تعديل المنطقة: ${editingZone.name}` : '+ إضافة منطقة توصيل جديدة'}
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="اسم المنطقة / المحافظة"
            className="px-3 py-2 border border-gray-300 rounded-xl bg-white"
          />
          <input
            type="number"
            step="0.5"
            min="0"
            required
            value={shippingFee}
            onChange={(e) => setShippingFee(Number(e.target.value))}
            placeholder="رسوم الشحن ($)"
            className="px-3 py-2 border border-gray-300 rounded-xl bg-white font-bold"
          />
          <input
            type="text"
            value={estimatedDays}
            onChange={(e) => setEstimatedDays(e.target.value)}
            placeholder="المدة التقديرية"
            className="px-3 py-2 border border-gray-300 rounded-xl bg-white"
          />
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="flex-1 bg-rose-800 hover:bg-rose-900 text-white font-bold py-2 px-4 rounded-xl cursor-pointer"
            >
              {editingZone ? 'حفظ التعديل' : 'إضافة المنطقة'}
            </button>
            {editingZone && (
              <button
                type="button"
                onClick={resetForm}
                className="px-3 py-2 bg-gray-200 text-gray-700 font-bold rounded-xl cursor-pointer"
              >
                إلغاء
              </button>
            )}
          </div>
        </div>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
        {zones.map((z) => (
          <div
            key={z.id}
            className="p-4 rounded-2xl border border-gray-200 flex items-center justify-between gap-3 bg-white shadow-2xs"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-bold text-gray-900">{z.name}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    z.active ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-500'
                  }`}
                >
                  {z.active ? 'مفعل' : 'متوقف'}
                </span>
              </div>
              <div className="text-gray-500">
                الشحن: <strong className="text-rose-900 font-mono">${z.shippingFee}</strong> • {z.estimatedDays}
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await updateDoc(doc(db, 'delivery_zones', z.id), { active: !z.active });
                    showToast(z.active ? 'تم إيقاف منطقة التوصيل' : 'تم تفعيل منطقة التوصيل');
                    onRefresh();
                  } catch (err) {
                    logFirestoreError(err, OperationType.UPDATE, `delivery_zones/${z.id}`);
                    showToast(getFriendlyFirestoreErrorMessage(err));
                  }
                }}
                className="px-2 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 font-bold text-[10px] cursor-pointer"
              >
                {z.active ? 'إيقاف' : 'تفعيل'}
              </button>
              <button
                onClick={() => {
                  setEditingZone(z);
                  setName(z.name);
                  setShippingFee(z.shippingFee);
                  setEstimatedDays(z.estimatedDays);
                  setOrder(z.order);
                  setActive(z.active);
                }}
                className="p-1.5 text-gray-600 hover:text-rose-800 hover:bg-gray-100 rounded-lg cursor-pointer"
                title="تعديل"
              >
                <Edit2 className="w-4 h-4" />
              </button>
              <button
                onClick={() => handleDelete(z)}
                className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                title="حذف"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ==================== 3. Coupons Tab ====================
interface CouponsTabProps {
  coupons: Coupon[];
  onRefresh: () => void;
  showToast: (msg: string) => void;
  onConfirmAction: (title: string, message: string, action: () => Promise<void>) => void;
}

export const AdminCouponsTab: React.FC<CouponsTabProps> = ({
  coupons,
  onRefresh,
  showToast,
  onConfirmAction,
}) => {
  const [code, setCode] = useState('');
  const [type, setType] = useState<CouponType>('percentage');
  const [value, setValue] = useState(10);
  const [minOrderAmount, setMinOrderAmount] = useState(0);
  const [maxUses, setMaxUses] = useState(100);
  const [expiresAt, setExpiresAt] = useState('');
  const [description, setDescription] = useState('');

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!cleanCode) {
      showToast('أدخل رمز كوبون صالحاً بالأحرف الإنجليزية والأرقام فقط.');
      return;
    }

    try {
      const payload: Record<string, any> = {
        code: cleanCode,
        type,
        value: type === 'free_shipping' ? 0 : Number(value) || 0,
        minOrderAmount: Number(minOrderAmount) || 0,
        maxUses: Number(maxUses) || 0,
        usedCount: 0,
        description: description.trim() || `كوبون ${cleanCode}`,
        active: true,
        createdAt: new Date().toISOString(),
      };
      if (expiresAt.trim()) {
        payload.expiresAt = new Date(expiresAt).toISOString();
      }
      await setDoc(doc(db, 'coupons', cleanCode), payload);
      showToast(`تم إنشاء الكوبون ${cleanCode} بنجاح!`);
      setCode('');
      setDescription('');
      setExpiresAt('');
      onRefresh();
    } catch (err) {
      logFirestoreError(err, OperationType.WRITE, `coupons/${cleanCode}`);
      showToast(getFriendlyFirestoreErrorMessage(err));
    }
  };

  const handleDeleteCoupon = (c: Coupon) => {
    onConfirmAction('حذف الكوبون', `هل تريد حذف كوبون الخصم "${c.code}" نهائياً؟`, async () => {
      try {
        await deleteDoc(doc(db, 'coupons', c.id));
        showToast('تم حذف الكوبون');
        onRefresh();
      } catch (err) {
        logFirestoreError(err, OperationType.DELETE, `coupons/${c.id}`);
        showToast(getFriendlyFirestoreErrorMessage(err));
      }
    });
  };

  return (
    <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-200/90 shadow-sm space-y-6">
      <div className="border-b border-gray-100 pb-4">
        <h2 className="text-lg font-black text-gray-900 flex items-center gap-2">
          <Ticket className="w-5 h-5 text-rose-800" />
          <span>إدارة الكوبونات والعروض الترويجية ({coupons.length})</span>
        </h2>
        <p className="text-xs text-gray-500">إنشاء أكواد الخصم والشحن المجاني والتحكم بالصلاحية وعدد مرات الاستخدام</p>
      </div>

      <form onSubmit={handleSaveCoupon} className="p-4 bg-gray-50 rounded-2xl border border-gray-200 space-y-3 text-xs">
        <h4 className="font-bold text-gray-900">+ إنشاء كوبون خصم جديد:</h4>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="رمز الكوبون (مثال: EID20)"
            className="px-3 py-2 border border-gray-300 rounded-xl bg-white font-mono font-bold dir-ltr"
          />
          <select
            value={type}
            onChange={(e) => setType(e.target.value as CouponType)}
            className="px-3 py-2 border border-gray-300 rounded-xl bg-white font-bold"
          >
            <option value="percentage">خصم نسبة مئوية (%)</option>
            <option value="fixed">خصم مبلغ ثابت ($)</option>
            <option value="free_shipping">توصيل مجاني بالكامل</option>
          </select>
          <input
            type="number"
            min="0"
            step="0.5"
            disabled={type === 'free_shipping'}
            value={value}
            onChange={(e) => setValue(Number(e.target.value))}
            placeholder={type === 'percentage' ? 'نسبة الخصم %' : 'قيمة الخصم ($)'}
            className="px-3 py-2 border border-gray-300 rounded-xl bg-white font-bold disabled:opacity-50"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            type="number"
            min="0"
            value={minOrderAmount}
            onChange={(e) => setMinOrderAmount(Number(e.target.value))}
            placeholder="الحد الأدنى للطلب ($)"
            className="px-3 py-2 border border-gray-300 rounded-xl bg-white"
          />
          <input
            type="number"
            min="0"
            value={maxUses}
            onChange={(e) => setMaxUses(Number(e.target.value))}
            placeholder="الحد الأقصى للاستخدام"
            className="px-3 py-2 border border-gray-300 rounded-xl bg-white"
          />
          <input
            type="date"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-xl bg-white"
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="وصف قصير للعرض"
            className="px-3 py-2 border border-gray-300 rounded-xl bg-white"
          />
        </div>

        <button
          type="submit"
          className="bg-rose-800 hover:bg-rose-900 text-white font-bold py-2 px-5 rounded-xl cursor-pointer inline-flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>حفظ ونشر الكوبون</span>
        </button>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
        {coupons.map((c) => (
          <div
            key={c.id}
            className="p-4 rounded-2xl border border-gray-200 bg-white space-y-2 shadow-2xs"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono font-black text-sm text-rose-900 bg-rose-50 px-2.5 py-1 rounded-lg border border-rose-200">
                {c.code}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  c.active ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-500'
                }`}
              >
                {c.active ? 'مفعل' : 'متوقف'}
              </span>
            </div>
            <p className="text-gray-700 font-bold">
              {c.type === 'free_shipping'
                ? 'توصيل مجاني'
                : c.type === 'percentage'
                ? `خصم ${c.value}%`
                : `خصم $${c.value}`}
            </p>
            <div className="text-[11px] text-gray-500 space-y-0.5">
              <div>الحد الأدنى للطلب: ${c.minOrderAmount || 0}</div>
              <div>
                الاستخدام: {c.usedCount || 0} / {c.maxUses || '∞'}
              </div>
              {c.expiresAt && (
                <div>ينتهي في: {new Date(c.expiresAt).toLocaleDateString('ar-EG')}</div>
              )}
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await updateDoc(doc(db, 'coupons', c.id), { active: !c.active });
                    showToast(c.active ? 'تم إيقاف الكوبون' : 'تم تفعيل الكوبون');
                    onRefresh();
                  } catch (err) {
                    logFirestoreError(err, OperationType.UPDATE, `coupons/${c.id}`);
                    showToast(getFriendlyFirestoreErrorMessage(err));
                  }
                }}
                className="px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 font-bold text-[11px] cursor-pointer"
              >
                {c.active ? 'إيقاف' : 'تفعيل'}
              </button>
              <button
                onClick={() => handleDeleteCoupon(c)}
                className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ==================== 4. Notifications Tab ====================
interface NotificationsTabProps {
  notifications: NotificationItem[];
  customers: UserProfile[];
  currentUserEmail: string;
  onRefresh: () => void;
  showToast: (msg: string) => void;
}

export const AdminNotificationsTab: React.FC<NotificationsTabProps> = ({
  notifications,
  customers,
  currentUserEmail,
  onRefresh,
  showToast,
}) => {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [type, setType] = useState<'promo' | 'order' | 'request' | 'system'>('promo');
  const [targetUserId, setTargetUserId] = useState('all');
  const [link, setLink] = useState('products');

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;
    try {
      const payload: Record<string, any> = {
        title: title.trim(),
        message: message.trim(),
        type,
        targetUserId,
        createdAt: new Date().toISOString(),
        createdBy: currentUserEmail,
      };
      if (link) payload.link = link;
      await addDoc(collection(db, 'notifications'), payload);
      showToast('تم إرسال الإشعار للعملاء بنجاح!');
      setTitle('');
      setMessage('');
      onRefresh();
    } catch (err) {
      logFirestoreError(err, OperationType.CREATE, 'notifications');
      showToast(getFriendlyFirestoreErrorMessage(err));
    }
  };

  return (
    <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-200/90 shadow-sm space-y-6">
      <div className="border-b border-gray-100 pb-4">
        <h2 className="text-lg font-black text-gray-900 flex items-center gap-2">
          <Bell className="w-5 h-5 text-rose-800" />
          <span>إرسال الإشعارات والتنبيهات للعملاء</span>
        </h2>
        <p className="text-xs text-gray-500">إرسال عروض وتخفيضات فورية لجميع المستخدمين أو لعميل محدد</p>
      </div>

      <form onSubmit={handleSend} className="p-4 bg-gray-50 rounded-2xl border border-gray-200 space-y-3 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="عنوان الإشعار (مثال: عرض نهاية الأسبوع 30%)"
            className="sm:col-span-2 px-3 py-2 border border-gray-300 rounded-xl bg-white"
          />
          <select
            value={type}
            onChange={(e) => setType(e.target.value as any)}
            className="px-3 py-2 border border-gray-300 rounded-xl bg-white font-bold"
          >
            <option value="promo">عرض وتخفيض</option>
            <option value="system">تنبيه عام</option>
            <option value="order">إشعار طلب</option>
            <option value="request">إشعار توفير رابط</option>
          </select>
        </div>

        <textarea
          rows={2}
          required
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="نص الرسالة الإشعارية التي ستظهر للعملاء..."
          className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <select
            value={targetUserId}
            onChange={(e) => setTargetUserId(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-xl bg-white font-bold"
          >
            <option value="all">جميع العملاء (إشعار عام)</option>
            {customers.map((c) => (
              <option key={c.userId} value={c.userId}>
                عميل محدد: {c.displayName} ({c.email})
              </option>
            ))}
          </select>

          <select
            value={link}
            onChange={(e) => setLink(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-xl bg-white font-bold"
          >
            <option value="products">توجيه عند النقر إلى: المنتجات</option>
            <option value="request_link">توجيه إلى: اطلب برقم/رابط</option>
            <option value="my_orders">توجيه إلى: طلباتي</option>
            <option value="my_requests">توجيه إلى: طلبات التوفير</option>
            <option value="home">توجيه إلى: الرئيسية</option>
          </select>
        </div>

        <button
          type="submit"
          className="bg-rose-800 hover:bg-rose-900 text-white font-bold py-2.5 px-5 rounded-xl cursor-pointer inline-flex items-center gap-2"
        >
          <Send className="w-4 h-4" />
          <span>إرسال الإشعار الآن</span>
        </button>
      </form>

      <div className="space-y-2.5 text-xs">
        <h3 className="font-bold text-gray-800">سجل الإشعارات المرسلة ({notifications.length})</h3>
        {notifications.map((n) => (
          <div
            key={n.id}
            className="p-3.5 rounded-2xl border border-gray-200 flex items-center justify-between gap-3 bg-white"
          >
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-bold text-gray-900">{n.title}</span>
                <span className="text-[10px] bg-gray-100 px-2 py-0.5 rounded font-bold text-gray-600">
                  {n.targetUserId === 'all' ? 'للجميع' : 'عميل محدد'}
                </span>
              </div>
              <p className="text-gray-600">{n.message}</p>
            </div>
            <button
              type="button"
              onClick={async () => {
                try {
                  await deleteDoc(doc(db, 'notifications', n.id));
                  showToast('تم حذف الإشعار');
                  onRefresh();
                } catch (err) {
                  logFirestoreError(err, OperationType.DELETE, `notifications/${n.id}`);
                  showToast(getFriendlyFirestoreErrorMessage(err));
                }
              }}
              className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg shrink-0 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

// ==================== 5. Staff RBAC Tab (Super Admin Only) ====================
interface StaffTabProps {
  staffList: StaffMember[];
  customers: UserProfile[];
  prefillUser?: UserProfile | null;
  currentAdminEmail: string;
  onRefresh: () => void;
  showToast: (msg: string) => void;
  onConfirmAction: (title: string, message: string, action: () => Promise<void>) => void;
}

export const AdminStaffTab: React.FC<StaffTabProps> = ({
  staffList,
  customers,
  prefillUser,
  currentAdminEmail,
  onRefresh,
  showToast,
  onConfirmAction,
}) => {
  const [userId, setUserId] = useState(prefillUser?.userId || '');
  const [email, setEmail] = useState(prefillUser?.email || '');
  const [displayName, setDisplayName] = useState(prefillUser?.displayName || '');
  const [permissions, setPermissions] = useState<StaffPermission[]>([
    'view_reports',
    'manage_orders',
    'manage_requests',
  ]);

  React.useEffect(() => {
    if (prefillUser) {
      setUserId(prefillUser.userId || '');
      setEmail(prefillUser.email || '');
      setDisplayName(prefillUser.displayName || 'موظف المتجر');
    }
  }, [prefillUser]);

  const handleSelectCustomer = (uid: string) => {
    setUserId(uid);
    const found = customers.find((c) => c.userId === uid);
    if (found) {
      setEmail(found.email);
      setDisplayName(found.displayName || 'موظف المتجر');
    }
  };

  const togglePerm = (perm: StaffPermission) => {
    setPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleSaveStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUid = userId.trim();
    if (!cleanUid || !email.trim() || !displayName.trim()) {
      showToast('يرجى تحديد الموظف أو إدخال UID والبريد والاسم');
      return;
    }

    try {
      await setDoc(doc(db, 'staff', cleanUid), {
        userId: cleanUid,
        email: email.trim(),
        displayName: displayName.trim(),
        role: 'staff',
        permissions,
        active: true,
        addedBy: currentAdminEmail,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      // Sync user role badge cleanly if user doc exists
      try {
        await updateDoc(doc(db, 'users', cleanUid), { role: 'staff' });
      } catch {
        // user doc may not exist yet
      }
      showToast('تم حفظ صلاحيات الموظف بنجاح!');
      setUserId('');
      setEmail('');
      setDisplayName('');
      onRefresh();
    } catch (err) {
      logFirestoreError(err, OperationType.WRITE, `staff/${cleanUid}`);
      showToast(getFriendlyFirestoreErrorMessage(err));
    }
  };

  const handleDeleteStaff = (s: StaffMember) => {
    onConfirmAction(
      'سحب صلاحيات الموظف',
      `هل تريد إزالة "${s.displayName}" من طاقم الإدارة؟`,
      async () => {
        try {
          await deleteDoc(doc(db, 'staff', s.id));
          try {
            await updateDoc(doc(db, 'users', s.userId), { role: 'customer' });
          } catch {
            // ignore
          }
          showToast('تم سحب صلاحيات الموظف');
          onRefresh();
        } catch (err) {
          logFirestoreError(err, OperationType.DELETE, `staff/${s.id}`);
          showToast(getFriendlyFirestoreErrorMessage(err));
        }
      }
    );
  };

  return (
    <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-200/90 shadow-sm space-y-6">
      <div className="border-b border-gray-100 pb-4">
        <h2 className="text-lg font-black text-gray-900 flex items-center gap-2">
          <Shield className="w-5 h-5 text-rose-800" />
          <span>إدارة الموظفين والصلاحيات (Super Admin)</span>
        </h2>
        <p className="text-xs text-gray-500">
          إنشاء حسابات الموظفين وتحديد صلاحيات الوصول المفروضة على قاعدة البيانات مباشرة
        </p>
      </div>

      <form onSubmit={handleSaveStaff} className="p-4 bg-gray-50 rounded-2xl border border-gray-200 space-y-4 text-xs">
        <h4 className="font-bold text-gray-900">+ إضافة أو تعديل صلاحيات موظف:</h4>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <label className="block font-bold text-gray-700 mb-1">اختر من العملاء المسجلين:</label>
            <select
              value={userId}
              onChange={(e) => handleSelectCustomer(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white font-bold"
            >
              <option value="">-- اختر حساباً مسجلاً أو أدخل UID يدوياً أدناه --</option>
              {customers
                .filter((c) => c.role !== 'admin')
                .map((c) => (
                  <option key={c.userId} value={c.userId}>
                    {c.displayName} ({c.email})
                  </option>
                ))}
            </select>
          </div>
          <input
            type="text"
            required
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            placeholder="معرف المستخدم (Firebase UID)"
            className="px-3 py-2 border border-gray-300 rounded-xl bg-white font-mono dir-ltr"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="البريد الإلكتروني للموظف"
            className="px-3 py-2 border border-gray-300 rounded-xl bg-white font-mono dir-ltr"
          />
          <input
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="الاسم الكامل للموظف"
            className="sm:col-span-2 px-3 py-2 border border-gray-300 rounded-xl bg-white"
          />
        </div>

        <div className="space-y-2">
          <span className="font-bold text-gray-800 block">الصلاحيات الممنوحة:</span>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {STAFF_PERMISSION_LABELS.map((p) => (
              <label
                key={p.key}
                className={`flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                  permissions.includes(p.key)
                    ? 'bg-rose-50 border-rose-300 text-rose-950 font-bold'
                    : 'bg-white border-gray-200 text-gray-600'
                }`}
              >
                <input
                  type="checkbox"
                  checked={permissions.includes(p.key)}
                  onChange={() => togglePerm(p.key)}
                  className="rounded text-rose-800"
                />
                <span>{p.label}</span>
              </label>
            ))}
          </div>
        </div>

        <button
          type="submit"
          className="bg-rose-800 hover:bg-rose-900 text-white font-bold py-2.5 px-5 rounded-xl cursor-pointer inline-flex items-center gap-1.5"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>حفظ صلاحيات الموظف</span>
        </button>
      </form>

      <div className="space-y-3 text-xs">
        {staffList.length === 0 ? (
          <p className="text-gray-400 text-center py-6">لا يوجد موظفون مضافون حالياً.</p>
        ) : (
          staffList.map((s) => (
            <div
              key={s.id}
              className="p-4 rounded-2xl border border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-gray-900 text-sm">{s.displayName}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      s.active ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    {s.active ? 'نشط' : 'موقوف'}
                  </span>
                </div>
                <span className="font-mono text-gray-500 block">{s.email}</span>
                <div className="flex flex-wrap gap-1 pt-1">
                  {s.permissions.map((perm) => (
                    <span
                      key={perm}
                      className="bg-purple-50 text-purple-800 px-2 py-0.5 rounded text-[10px] font-bold"
                    >
                      {STAFF_PERMISSION_LABELS.find((x) => x.key === perm)?.label || perm}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => {
                    setUserId(s.userId);
                    setEmail(s.email);
                    setDisplayName(s.displayName);
                    setPermissions(s.permissions);
                  }}
                  className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 font-bold rounded-xl cursor-pointer"
                >
                  تعديل الصلاحيات
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await updateDoc(doc(db, 'staff', s.id), {
                        active: !s.active,
                        updatedAt: new Date().toISOString(),
                      });
                      showToast(s.active ? 'تم تعطيل حساب الموظف' : 'تم تفعيل حساب الموظف');
                      onRefresh();
                    } catch (err) {
                      logFirestoreError(err, OperationType.UPDATE, `staff/${s.id}`);
                      showToast(getFriendlyFirestoreErrorMessage(err));
                    }
                  }}
                  className="px-3 py-1.5 bg-amber-50 text-amber-800 hover:bg-amber-100 font-bold rounded-xl cursor-pointer"
                >
                  {s.active ? 'تعطيل' : 'تفعيل'}
                </button>
                <button
                  onClick={() => handleDeleteStaff(s)}
                  className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                  title="سحب الصلاحيات"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
