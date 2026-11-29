import React, { useMemo } from 'react';
import {
  TrendingUp,
  DollarSign,
  ShoppingBag,
  Link2,
  Package,
  AlertTriangle,
  Plus,
  Settings,
  MessageCircle,
  ExternalLink,
  Award,
  MapPin,
} from 'lucide-react';
import { Product, Category, Order, ProductRequest, StaffPermission } from '../../types';
import { SmartImage } from '../common/SmartImage';

interface AdminReportsViewProps {
  products: Product[];
  categories: Category[];
  orders: Order[];
  requests: ProductRequest[];
  hasPermission: (perm: StaffPermission) => boolean;
  onNavigateTab: (tab: any) => void;
  onQuickAddProduct: () => void;
  onFilterNewOrders: () => void;
  onFilterPendingRequests: () => void;
  onFilterLowStock: () => void;
}

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  new: { label: 'جديد', color: 'bg-amber-500' },
  under_review: { label: 'قيد المراجعة', color: 'bg-orange-500' },
  confirmed: { label: 'مؤكد', color: 'bg-indigo-500' },
  processing: { label: 'قيد التجهيز', color: 'bg-purple-500' },
  shipped: { label: 'خرج للتوصيل', color: 'bg-blue-500' },
  delivered: { label: 'تم التسليم', color: 'bg-emerald-500' },
  cancelled: { label: 'ملغي', color: 'bg-rose-500' },
};

export const AdminReportsView: React.FC<AdminReportsViewProps> = ({
  products,
  categories,
  orders,
  requests,
  hasPermission,
  onNavigateTab,
  onQuickAddProduct,
  onFilterNewOrders,
  onFilterPendingRequests,
  onFilterLowStock,
}) => {
  const stats = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== 'cancelled');
    const deliveredOrders = orders.filter((o) => o.status === 'delivered');
    const totalSales = validOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
    const deliveredSales = deliveredOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
    const pendingSales = totalSales - deliveredSales;
    const avgOrderValue = validOrders.length > 0 ? totalSales / validOrders.length : 0;

    // Profit estimate from items whose product has costPrice
    const productMap = new Map<string, Product>();
    products.forEach((p) => productMap.set(p.id, p));

    let trackedRevenue = 0;
    let trackedCost = 0;
    const itemSalesMap = new Map<
      string,
      { productId: string; name: string; image: string; qty: number; revenue: number; stock: number }
    >();

    validOrders.forEach((order) => {
      (order.items || []).forEach((it) => {
        const prod = productMap.get(it.productId);
        const qty = Number(it.quantity) || 0;
        const rev = (Number(it.price) || 0) * qty;
        if (prod && typeof prod.costPrice === 'number' && prod.costPrice > 0) {
          trackedRevenue += rev;
          trackedCost += prod.costPrice * qty;
        }
        const prev = itemSalesMap.get(it.productId) || {
          productId: it.productId,
          name: it.name,
          image: it.image || prod?.images?.[0] || '',
          qty: 0,
          revenue: 0,
          stock: prod?.stockCount ?? 0,
        };
        prev.qty += qty;
        prev.revenue += rev;
        itemSalesMap.set(it.productId, prev);
      });
    });

    const estimatedProfit = Math.max(0, trackedRevenue - trackedCost);

    const topSelling = Array.from(itemSalesMap.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 6);

    // Fallback to catalog best-sellers if no orders yet
    const topProducts =
      topSelling.length > 0
        ? topSelling
        : [...products]
            .sort((a, b) => (b.salesCount || 0) - (a.salesCount || 0))
            .slice(0, 6)
            .map((p) => ({
              productId: p.id,
              name: p.name,
              image: p.images?.[0] || '',
              qty: p.salesCount || 0,
              revenue: (p.salesCount || 0) * p.price,
              stock: p.stockCount || 0,
            }));

    // Sales by governorate
    const govMap = new Map<string, { name: string; count: number; total: number }>();
    validOrders.forEach((o) => {
      const gov = (o.governorate || 'غير محدد').trim();
      const prev = govMap.get(gov) || { name: gov, count: 0, total: 0 };
      prev.count += 1;
      prev.total += Number(o.total) || 0;
      govMap.set(gov, prev);
    });
    const topGovernorates = Array.from(govMap.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);

    const statusCounts: Record<string, number> = {};
    orders.forEach((o) => {
      statusCounts[o.status] = (statusCounts[o.status] || 0) + 1;
    });

    return {
      totalSales,
      deliveredSales,
      pendingSales,
      avgOrderValue,
      estimatedProfit,
      hasTrackedCost: trackedCost > 0,
      validOrdersCount: validOrders.length,
      deliveredCount: deliveredOrders.length,
      topProducts,
      topGovernorates,
      statusCounts,
    };
  }, [orders, products]);

  const newOrdersCount = orders.filter((o) => o.status === 'new').length;
  const pendingRequestsCount = requests.filter(
    (r) => r.status === 'new' || r.status === 'under_review'
  ).length;
  const lowStockCount = products.filter((p) => p.inStock && p.stockCount <= 5).length;
  const outOfStockCount = products.filter((p) => !p.inStock || p.stockCount === 0).length;

  return (
    <div className="space-y-6">
      {/* Low Stock Warning Alert */}
      {(lowStockCount > 0 || outOfStockCount > 0) && (
        <div className="p-4 bg-amber-50 border border-amber-300 rounded-2xl flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            <span>
              تنبيه المخزون: هناك{' '}
              {lowStockCount > 0 && (
                <strong>{lowStockCount} منتجات بمخزون منخفض (≤ 5)</strong>
              )}
              {lowStockCount > 0 && outOfStockCount > 0 && ' و '}
              {outOfStockCount > 0 && <strong>{outOfStockCount} منتجات نافدة</strong>}.
            </span>
          </div>
          {hasPermission('manage_products') && (
            <button
              onClick={onFilterLowStock}
              className="bg-amber-500 hover:bg-amber-600 text-gray-950 font-bold px-3 py-1.5 rounded-lg shrink-0 cursor-pointer"
            >
              معاينة المخزون
            </button>
          )}
        </div>
      )}

      {/* Primary Financial & Operational KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-3xl border border-gray-200/90 shadow-xs space-y-1.5">
          <div className="flex items-center justify-between text-xs text-gray-500 font-bold">
            <span>إجمالي المبيعات</span>
            <DollarSign className="w-4 h-4 text-rose-800" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-rose-900 font-mono tabular-nums">
            ${stats.totalSales.toFixed(2).replace(/\.00$/, '')}
          </div>
          <span className="text-[11px] text-emerald-700 font-semibold block">
            مسلمة: ${stats.deliveredSales.toFixed(2).replace(/\.00$/, '')} • قيد التنفيذ: $
            {stats.pendingSales.toFixed(2).replace(/\.00$/, '')}
          </span>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-gray-200/90 shadow-xs space-y-1.5">
          <div className="flex items-center justify-between text-xs text-gray-500 font-bold">
            <span>صافي الربح التقديري</span>
            <TrendingUp className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-700 font-mono tabular-nums">
            ${stats.estimatedProfit.toFixed(2).replace(/\.00$/, '')}
          </div>
          <span className="text-[11px] text-gray-500 block">
            {stats.hasTrackedCost
              ? `متوسط قيمة الطلب: $${stats.avgOrderValue.toFixed(1)}`
              : 'أضف سعر التكلفة للمنتجات لحساب الأرباح بدقة'}
          </span>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-gray-200/90 shadow-xs space-y-1.5">
          <div className="flex items-center justify-between text-xs text-gray-500 font-bold">
            <span>الطلبات الواردة</span>
            <ShoppingBag className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-amber-600 font-mono tabular-nums">
            {orders.length}
          </div>
          <span className="text-[11px] text-gray-500 block">
            <strong className="text-rose-800">{newOrdersCount} جديد</strong> • {stats.deliveredCount}{' '}
            مكتمل
          </span>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-gray-200/90 shadow-xs space-y-1.5">
          <div className="flex items-center justify-between text-xs text-gray-500 font-bold">
            <span>المنتجات والروابط</span>
            <Package className="w-4 h-4 text-purple-700" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-gray-900 font-mono tabular-nums">
            {products.length}
          </div>
          <span className="text-[11px] text-purple-700 font-semibold block">
            {categories.length} أقسام • {pendingRequestsCount} رابط بانتظار التسعير
          </span>
        </div>
      </div>

      {/* Quick Shortcuts */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-bold">
        {hasPermission('manage_products') && (
          <button
            onClick={onQuickAddProduct}
            className="p-4 rounded-2xl bg-rose-50 text-rose-900 hover:bg-rose-100 border border-rose-200 transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4 text-rose-800" />
            <span>إضافة منتج جديد</span>
          </button>
        )}

        {hasPermission('manage_orders') && (
          <button
            onClick={onFilterNewOrders}
            className="p-4 rounded-2xl bg-amber-50 text-amber-950 hover:bg-amber-100 border border-amber-200 transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-xs"
          >
            <ShoppingBag className="w-4 h-4 text-amber-800" />
            <span>الطلبات الجديدة ({newOrdersCount})</span>
          </button>
        )}

        {hasPermission('manage_requests') && (
          <button
            onClick={onFilterPendingRequests}
            className="p-4 rounded-2xl bg-purple-50 text-purple-950 hover:bg-purple-100 border border-purple-200 transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-xs"
          >
            <Link2 className="w-4 h-4 text-purple-800" />
            <span>تسعير الروابط ({pendingRequestsCount})</span>
          </button>
        )}

        {hasPermission('manage_settings') && (
          <button
            onClick={() => onNavigateTab('settings')}
            className="p-4 rounded-2xl bg-gray-50 text-gray-900 hover:bg-gray-100 border border-gray-200 transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-xs"
          >
            <Settings className="w-4 h-4 text-gray-700" />
            <span>إعدادات المتجر</span>
          </button>
        )}
      </div>

      {/* Reports Row: Best-Selling Products & Orders Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Top Best-Selling Products */}
        <div className="lg:col-span-2 bg-white rounded-3xl p-6 border border-gray-200/90 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <h3 className="font-black text-sm text-gray-900 flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-500" />
              <span>المنتجات الأكثر مبيعاً وطلباً</span>
            </h3>
            {hasPermission('manage_products') && (
              <button
                onClick={() => onNavigateTab('products')}
                className="text-xs text-rose-800 font-bold cursor-pointer hover:underline"
              >
                إدارة الكتالوج
              </button>
            )}
          </div>

          {stats.topProducts.length === 0 ? (
            <p className="text-xs text-gray-400 text-center py-6">لا توجد مبيعات مسجلة بعد.</p>
          ) : (
            <div className="space-y-2.5 text-xs">
              {stats.topProducts.map((item, idx) => (
                <div
                  key={item.productId}
                  className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-gray-50 border border-gray-100"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 h-6 rounded-lg bg-rose-900 text-white font-black text-[11px] flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <SmartImage
                      src={item.image}
                      alt={item.name}
                      className="w-10 h-10 rounded-xl object-cover bg-white border border-gray-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <span className="font-bold text-gray-900 truncate block">{item.name}</span>
                      <span className="text-[11px] text-gray-500">
                        المتبقي بالمخزون: <strong>{item.stock}</strong>
                      </span>
                    </div>
                  </div>
                  <div className="text-left shrink-0">
                    <span className="font-black text-rose-900 block font-mono tabular-nums">
                      ${item.revenue.toFixed(2).replace(/\.00$/, '')}
                    </span>
                    <span className="text-[11px] text-emerald-700 font-bold">
                      {item.qty} مبيعة
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Orders by Status & Top Governorates */}
        <div className="bg-white rounded-3xl p-6 border border-gray-200/90 shadow-sm space-y-5">
          <div className="space-y-3">
            <h3 className="font-black text-sm text-gray-900 border-b border-gray-100 pb-2.5">
              توزيع حالات الطلبات
            </h3>
            {orders.length === 0 ? (
              <p className="text-xs text-gray-400 py-3">لا توجد طلبات بعد.</p>
            ) : (
              <div className="space-y-2.5 text-xs">
                {Object.entries(STATUS_LABELS).map(([key, meta]) => {
                  const count = stats.statusCounts[key] || 0;
                  if (count === 0) return null;
                  const pct = Math.round((count / orders.length) * 100);
                  return (
                    <div key={key} className="space-y-1">
                      <div className="flex justify-between font-bold text-gray-700">
                        <span>{meta.label}</span>
                        <span className="font-mono tabular-nums">
                          {count} ({pct}%)
                        </span>
                      </div>
                      <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${meta.color}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-3 pt-3 border-t border-gray-100">
            <h3 className="font-black text-sm text-gray-900 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-rose-800" />
              <span>أعلى المحافظات طلباً</span>
            </h3>
            {stats.topGovernorates.length === 0 ? (
              <p className="text-xs text-gray-400">لا توجد بيانات مناطق بعد.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {stats.topGovernorates.map((g) => (
                  <div
                    key={g.name}
                    className="flex items-center justify-between bg-gray-50 px-3 py-2 rounded-xl"
                  >
                    <span className="font-bold text-gray-800">{g.name}</span>
                    <span className="font-mono text-gray-600 tabular-nums">
                      {g.count} طلب • <strong className="text-rose-900">${g.total}</strong>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Quick Lists: Recent Orders & Recent Requests */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl p-6 border border-gray-200/90 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <h3 className="font-black text-sm text-gray-900">أحدث الطلبيات المستلمة</h3>
            {hasPermission('manage_orders') && (
              <button
                onClick={() => onNavigateTab('orders')}
                className="text-xs text-rose-800 font-bold cursor-pointer hover:underline"
              >
                عرض جميع الطلبات ({orders.length})
              </button>
            )}
          </div>

          <div className="space-y-2 text-xs">
            {orders.length === 0 ? (
              <p className="text-gray-400 text-center py-6">لا توجد طلبات واردة حالياً.</p>
            ) : (
              orders.slice(0, 5).map((o) => (
                <div
                  key={o.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-gray-50 border border-gray-100"
                >
                  <div className="min-w-0 flex-1 ml-2">
                    <span className="font-mono font-bold text-gray-900 block truncate">
                      {o.orderNumber}
                    </span>
                    <span className="text-gray-500 text-[11px] truncate block">
                      {o.customerName} • {o.city} ({o.customerPhone})
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={`https://wa.me/967${o.customerPhone
                        .replace(/[^0-9]/g, '')
                        .replace(/^967/, '')}?text=${encodeURIComponent(
                        `مرحباً أستاذ ${o.customerName}، معكم إدارة متجر الوقزة بخصوص طلبيتك رقم (${o.orderNumber})...`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="p-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-lg"
                      title="واتساب العميل"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                    </a>
                    <div className="text-left">
                      <span className="font-black text-rose-900 block font-mono tabular-nums">
                        ${o.total}
                      </span>
                      <span className="text-[10px] bg-white px-2 py-0.5 rounded border border-gray-200 font-bold">
                        {STATUS_LABELS[o.status]?.label || o.status}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white rounded-3xl p-6 border border-gray-200/90 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <h3 className="font-black text-sm text-gray-900">أحدث طلبات توفير المنتجات بالروابط</h3>
            {hasPermission('manage_requests') && (
              <button
                onClick={() => onNavigateTab('requests')}
                className="text-xs text-rose-800 font-bold cursor-pointer hover:underline"
              >
                عرض كافة الروابط ({requests.length})
              </button>
            )}
          </div>

          <div className="space-y-2 text-xs">
            {requests.length === 0 ? (
              <p className="text-gray-400 text-center py-6">لا توجد طلبات توفير روابط مسجلة حالياً.</p>
            ) : (
              requests.slice(0, 5).map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-purple-50/50 border border-purple-100"
                >
                  <div className="min-w-0 flex-1 ml-2">
                    <span className="font-bold text-gray-900 truncate block">
                      {r.productName || 'طلب برابط خارجي'}
                    </span>
                    <span className="text-purple-900 text-[11px] truncate block">
                      {r.customerName} ({r.customerPhone})
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={r.productUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="p-1.5 bg-white text-gray-700 hover:text-rose-800 rounded-lg border border-gray-200"
                      title="فتح الرابط"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <span className="text-[10px] bg-white px-2 py-0.5 rounded font-bold border border-purple-200">
                      {r.status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
