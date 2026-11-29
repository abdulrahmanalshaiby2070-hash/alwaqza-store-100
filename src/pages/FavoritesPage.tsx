import React from 'react';
import { Heart, ShoppingBag, ArrowLeft } from 'lucide-react';
import { Product } from '../types';
import { useCart } from '../context/CartContext';
import { ProductCard } from '../components/common/ProductCard';

interface FavoritesPageProps {
  products: Product[];
  onSelectProduct: (product: Product) => void;
  setCurrentTab: (tab: string) => void;
}

export const FavoritesPage: React.FC<FavoritesPageProps> = ({
  products,
  onSelectProduct,
  setCurrentTab,
}) => {
  const { favorites } = useCart();

  const favoriteProducts = products.filter((p) => favorites.includes(p.id));

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="bg-white rounded-3xl p-6 border border-gray-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold text-rose-800 bg-rose-50 px-3 py-1 rounded-full inline-block mb-1">
            قائمتك المفضلة
          </span>
          <h2 className="text-2xl font-black text-gray-900">المنتجات المحفوظة</h2>
          <p className="text-xs text-gray-500">لديك ({favoriteProducts.length}) منتجات محفوظة للشراء لاحقاً</p>
        </div>

        <button
          type="button"
          onClick={() => setCurrentTab('products')}
          className="self-start sm:self-auto text-xs font-bold text-gray-600 hover:text-rose-800 flex items-center gap-1.5 p-2 rounded-xl bg-gray-50 border border-gray-200 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 rotate-180" />
          <span>تصفح المنتجات</span>
        </button>
      </div>

      {favoriteProducts.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-gray-200 max-w-md mx-auto space-y-4">
          <div className="w-16 h-16 rounded-full bg-rose-50 text-rose-800 flex items-center justify-center mx-auto">
            <Heart className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-gray-900">قائمة المفضلة فارغة</h3>
          <p className="text-xs text-gray-500">
            انقر على رمز القلب في أي منتج لإضافته إلى قائمة رغباتك والرجوع إليه وقتما تشاء!
          </p>
          <button
            type="button"
            onClick={() => setCurrentTab('products')}
            className="bg-rose-800 text-white text-xs font-bold px-5 py-2.5 rounded-xl cursor-pointer"
          >
            استكشف المنتجات الآن
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
          {favoriteProducts.map((p) => (
            <ProductCard key={p.id} product={p} onSelect={onSelectProduct} />
          ))}
        </div>
      )}
    </div>
  );
};
