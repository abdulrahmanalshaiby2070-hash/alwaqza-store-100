import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Product, Category } from '../types';
import { ProductCard } from '../components/common/ProductCard';
import { X, PackageX, Flame, SlidersHorizontal } from 'lucide-react';

interface ProductsPageProps {
  products: Product[];
  categories: Category[];
  selectedCategoryId: string | null;
  onSelectCategory: (id: string | null) => void;
  selectedBrand?: string | null;
  onSelectBrand?: (brand: string | null) => void;
  onSelectProduct: (product: Product) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  setCurrentTab: (tab: string) => void;
}

export const ProductsPage: React.FC<ProductsPageProps> = ({
  products,
  categories,
  selectedCategoryId,
  onSelectCategory,
  selectedBrand = null,
  onSelectBrand,
  onSelectProduct,
  searchQuery,
  setSearchQuery,
  setCurrentTab,
}) => {
  const [sortBy, setSortBy] = useState<
    'newest' | 'best_selling' | 'price_asc' | 'price_desc' | 'rating' | 'discount_desc'
  >('newest');
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [onlyDiscounted, setOnlyDiscounted] = useState(false);
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [localBrand, setLocalBrand] = useState(selectedBrand || '');
  const [minRating, setMinRating] = useState<number>(0);
  const [visibleCount, setVisibleCount] = useState(12);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setLocalBrand(selectedBrand || '');
  }, [selectedBrand]);

  const availableColors = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => p.colors?.forEach((c) => c.trim() && set.add(c.trim())));
    return Array.from(set);
  }, [products]);

  const availableSizes = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => p.sizes?.forEach((s) => s.trim() && set.add(s.trim())));
    return Array.from(set);
  }, [products]);

  const availableBrands = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => p.brand?.trim() && set.add(p.brand.trim()));
    return Array.from(set);
  }, [products]);

  const activeBrand = selectedBrand ?? (localBrand || null);

  const hasActiveFilters = Boolean(
    selectedCategoryId ||
      searchQuery ||
      onlyInStock ||
      onlyDiscounted ||
      minPrice ||
      maxPrice ||
      selectedColor ||
      selectedSize ||
      activeBrand ||
      minRating > 0
  );

  const resetFilters = () => {
    onSelectCategory(null);
    setSearchQuery('');
    setOnlyInStock(false);
    setOnlyDiscounted(false);
    setMinPrice('');
    setMaxPrice('');
    setSelectedColor('');
    setSelectedSize('');
    setLocalBrand('');
    if (onSelectBrand) onSelectBrand(null);
    setMinRating(0);
    setVisibleCount(12);
  };

  const filteredProducts = useMemo(() => {
    const min = minPrice ? Number(minPrice) : null;
    const max = maxPrice ? Number(maxPrice) : null;
    const q = searchQuery.trim().toLowerCase();

    return products
      .filter((p) => {
        const matchesCategory = selectedCategoryId ? p.categoryId === selectedCategoryId : true;
        const matchesSearch = q
          ? p.name.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q) ||
            (p.categoryName || '').toLowerCase().includes(q) ||
            (p.brand || '').toLowerCase().includes(q) ||
            (p.sku || '').toLowerCase().includes(q)
          : true;
        const matchesStock = onlyInStock ? p.inStock && (p.stockCount ?? 0) > 0 : true;
        const matchesDiscount = onlyDiscounted
          ? Boolean(p.discountPercentage && p.discountPercentage > 0)
          : true;
        const matchesMin = min !== null && !Number.isNaN(min) ? p.price >= min : true;
        const matchesMax = max !== null && !Number.isNaN(max) ? p.price <= max : true;
        const matchesColor = selectedColor ? p.colors?.includes(selectedColor) : true;
        const matchesSize = selectedSize ? p.sizes?.includes(selectedSize) : true;
        const matchesBrand = activeBrand
          ? (p.brand || '').toLowerCase() === activeBrand.toLowerCase()
          : true;
        const matchesRating = minRating > 0 ? (p.rating || 4.8) >= minRating : true;

        return (
          matchesCategory &&
          matchesSearch &&
          matchesStock &&
          matchesDiscount &&
          matchesMin &&
          matchesMax &&
          matchesColor &&
          matchesSize &&
          matchesBrand &&
          matchesRating
        );
      })
      .sort((a, b) => {
        if (sortBy === 'price_asc') return a.price - b.price;
        if (sortBy === 'price_desc') return b.price - a.price;
        if (sortBy === 'rating') return (b.rating || 0) - (a.rating || 0);
        if (sortBy === 'best_selling') return (b.salesCount || 0) - (a.salesCount || 0);
        if (sortBy === 'discount_desc')
          return (b.discountPercentage || 0) - (a.discountPercentage || 0);
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [
    products,
    selectedCategoryId,
    searchQuery,
    onlyInStock,
    onlyDiscounted,
    minPrice,
    maxPrice,
    selectedColor,
    selectedSize,
    activeBrand,
    minRating,
    sortBy,
  ]);

  useEffect(() => {
    setVisibleCount(12);
  }, [
    selectedCategoryId,
    searchQuery,
    onlyInStock,
    onlyDiscounted,
    minPrice,
    maxPrice,
    selectedColor,
    selectedSize,
    activeBrand,
    minRating,
    sortBy,
  ]);

  useEffect(() => {
    const el = loadMoreRef.current;
    if (!el || visibleCount >= filteredProducts.length) return;
    if (typeof IntersectionObserver === 'undefined') return;

    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => Math.min(filteredProducts.length, prev + 12));
        }
      },
      { rootMargin: '120px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [visibleCount, filteredProducts.length]);

  const visibleProducts = filteredProducts.slice(0, visibleCount);
  const selectedCategoryName = categories.find((c) => c.id === selectedCategoryId)?.name;

  return (
    <div className="space-y-6 pb-12">
      {/* Title & Filter Header */}
      <div className="bg-white rounded-3xl p-4 sm:p-6 border border-gray-200/80 shadow-xs space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-gray-900">
              {selectedCategoryName || (activeBrand ? `علامة: ${activeBrand}` : 'كافة المنتجات')}
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              عرض {filteredProducts.length} من أصل {products.length} منتج متوفر
            </p>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-bold text-rose-800 hover:text-rose-950 flex items-center gap-1 self-start sm:self-auto bg-rose-50 px-3 py-1.5 rounded-xl border border-rose-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>إعادة ضبط الفلاتر</span>
            </button>
          )}
        </div>

        {/* Categories Horizontal Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-1 no-scrollbar">
          <button
            type="button"
            onClick={() => onSelectCategory(null)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-colors cursor-pointer ${
              selectedCategoryId === null
                ? 'bg-rose-800 text-white shadow-xs'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            جميع الأقسام
          </button>
          {categories
            .filter((c) => c.active)
            .map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-colors cursor-pointer ${
                  selectedCategoryId === cat.id
                    ? 'bg-rose-800 text-white shadow-xs'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {cat.name}
              </button>
            ))}
        </div>

        {/* Advanced Attribute Filters Row */}
        <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-gray-100 text-xs">
          <span className="text-gray-500 font-bold flex items-center gap-1 ml-1">
            <SlidersHorizontal className="w-3.5 h-3.5 text-rose-800" />
            تصفية:
          </span>

          {availableBrands.length > 0 && (
            <select
              value={activeBrand || ''}
              onChange={(e) => {
                const v = e.target.value || null;
                setLocalBrand(v || '');
                if (onSelectBrand) onSelectBrand(v);
              }}
              className="bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-1.5 font-bold text-gray-800"
            >
              <option value="">كل العلامات التجارية</option>
              {availableBrands.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          )}

          {availableColors.length > 0 && (
            <select
              value={selectedColor}
              onChange={(e) => setSelectedColor(e.target.value)}
              className="bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-1.5 font-bold text-gray-800"
            >
              <option value="">كل الألوان</option>
              {availableColors.map((c) => (
                <option key={c} value={c}>
                  لون: {c}
                </option>
              ))}
            </select>
          )}

          {availableSizes.length > 0 && (
            <select
              value={selectedSize}
              onChange={(e) => setSelectedSize(e.target.value)}
              className="bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-1.5 font-bold text-gray-800"
            >
              <option value="">كل المقاسات</option>
              {availableSizes.map((s) => (
                <option key={s} value={s}>
                  مقاس: {s}
                </option>
              ))}
            </select>
          )}

          <select
            value={minRating}
            onChange={(e) => setMinRating(Number(e.target.value))}
            className="bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-1.5 font-bold text-gray-800"
          >
            <option value={0}>كل التقييمات</option>
            <option value={4.5}>تقييم 4.5 ★ فأعلى</option>
            <option value={4}>تقييم 4.0 ★ فأعلى</option>
            <option value={3}>تقييم 3.0 ★ فأعلى</option>
          </select>
        </div>

        {/* Controls Bar: Toggles, Price Range & Sort */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-gray-100 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 cursor-pointer font-bold text-gray-700">
              <input
                type="checkbox"
                checked={onlyInStock}
                onChange={(e) => setOnlyInStock(e.target.checked)}
                className="w-4 h-4 rounded text-rose-800 focus:ring-rose-800 border-gray-300"
              />
              <span>المتوفر بالمخزن فقط</span>
            </label>

            <label className="flex items-center gap-1.5 cursor-pointer font-bold text-rose-800">
              <input
                type="checkbox"
                checked={onlyDiscounted}
                onChange={(e) => setOnlyDiscounted(e.target.checked)}
                className="w-4 h-4 rounded text-rose-800 focus:ring-rose-800 border-gray-300"
              />
              <Flame className="w-3.5 h-3.5" />
              <span>العروض والخصومات فقط</span>
            </label>

            {/* Price Range Filter */}
            <div className="flex items-center gap-1.5">
              <span className="text-gray-500 font-medium">السعر ($):</span>
              <input
                type="number"
                min="0"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                placeholder="من"
                className="w-16 px-2 py-1 bg-gray-50 border border-gray-200 rounded-lg text-xs text-center focus:outline-hidden focus:ring-2 focus:ring-rose-800"
              />
              <span className="text-gray-400">-</span>
              <input
                type="number"
                min="0"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="إلى"
                className="w-16 px-2 py-1 bg-gray-50 border border-gray-200 rounded-lg text-xs text-center focus:outline-hidden focus:ring-2 focus:ring-rose-800"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-gray-500 font-medium">ترتيب حسب:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-gray-800 focus:outline-hidden focus:ring-2 focus:ring-rose-800"
            >
              <option value="newest">الأحدث وصولاً</option>
              <option value="best_selling">الأكثر مبيعاً</option>
              <option value="discount_desc">الأعلى خصماً</option>
              <option value="price_asc">السعر: من الأقل للأعلى</option>
              <option value="price_desc">السعر: من الأعلى للأقل</option>
              <option value="rating">الأعلى تقييماً</option>
            </select>
          </div>
        </div>
      </div>

      {/* Products Grid */}
      {filteredProducts.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-gray-200 max-w-lg mx-auto space-y-4">
          <div className="w-16 h-16 rounded-full bg-rose-50 text-rose-800 flex items-center justify-center mx-auto">
            <PackageX className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-gray-900">لم يتم العثور على منتجات</h3>
            <p className="text-xs text-gray-500 mt-1">
              جرب تغيير معايير البحث أو نطاق السعر، أو أرسل لنا رابط المنتج المطلوب من أي موقع خارجي لنوفرها لك!
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={resetFilters}
              className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-xl text-xs font-bold cursor-pointer"
            >
              مسح الفلاتر
            </button>
            <button
              type="button"
              onClick={() => setCurrentTab('request_link')}
              className="px-4 py-2 bg-rose-800 hover:bg-rose-900 text-white rounded-xl text-xs font-bold cursor-pointer"
            >
              أرسل رابط المنتج لنوفرها لك
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-4">
            {visibleProducts.map((product) => (
              <ProductCard key={product.id} product={product} onSelect={onSelectProduct} />
            ))}
          </div>

          {visibleCount < filteredProducts.length && (
            <div ref={loadMoreRef} className="text-center pt-4">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + 12)}
                className="px-6 py-2.5 bg-white border border-gray-300 hover:border-rose-500 text-rose-900 font-bold text-xs rounded-xl shadow-xs cursor-pointer"
              >
                تحميل المزيد من المنتجات ({filteredProducts.length - visibleCount} متبقٍ)
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
