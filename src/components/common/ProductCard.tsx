import React from 'react';
import { Heart, ShoppingCart, Star, Eye } from 'lucide-react';
import { Product } from '../../types';
import { useCart } from '../../context/CartContext';
import { SmartImage } from './SmartImage';

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, onSelect }) => {
  const { addToCart, toggleFavorite, isFavorite } = useCart();
  const favorited = isFavorite(product.id);
  const available = product.inStock && (product.stockCount ?? 0) > 0;

  const handleAddToCart = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (available) {
      addToCart(product, 1);
    }
  };

  const handleToggleFavorite = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleFavorite(product.id);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(product)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(product);
        }
      }}
      className="group bg-white rounded-2xl border border-gray-200/90 hover:border-rose-300 overflow-hidden shadow-xs hover:shadow-lg transition-all duration-200 flex flex-col justify-between cursor-pointer relative h-full select-none active:scale-[0.98]"
    >
      {/* Image Container */}
      <div className="relative aspect-square w-full overflow-hidden bg-gray-100 shrink-0">
        <SmartImage
          src={product.images?.[0]}
          alt={product.name}
          className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300"
        />

        {/* Badges Overlay */}
        <div className="absolute top-2 right-2 flex flex-col gap-1 z-10 pointer-events-none">
          {product.discountPercentage && product.discountPercentage > 0 && (
            <span className="bg-rose-800 text-white text-[9px] sm:text-[10px] font-black px-1.5 py-0.5 rounded-md shadow-xs">
              خصم {product.discountPercentage}%
            </span>
          )}
          {product.featured && (
            <span className="bg-amber-400 text-gray-950 text-[9px] sm:text-[10px] font-black px-1.5 py-0.5 rounded-md shadow-xs">
              مميز ⭐
            </span>
          )}
          {product.bestSeller && (
            <span className="bg-emerald-600 text-white text-[9px] sm:text-[10px] font-black px-1.5 py-0.5 rounded-md shadow-xs">
              الأكثر طلباً 🔥
            </span>
          )}
        </div>

        {/* Wishlist Button */}
        <button
          type="button"
          onClick={handleToggleFavorite}
          className={`absolute top-2 left-2 w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center transition-all shadow-xs z-10 active:scale-90 cursor-pointer ${
            favorited
              ? 'bg-rose-800 text-white'
              : 'bg-white/85 backdrop-blur-xs text-gray-600 hover:text-rose-800 hover:bg-white'
          }`}
          title={favorited ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
          aria-label="المفضلة"
        >
          <Heart className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${favorited ? 'fill-current' : ''}`} />
        </button>

        {/* Quick View Hover overlay for desktop */}
        <div className="hidden sm:flex absolute inset-0 bg-black/10 opacity-0 group-hover:opacity-100 transition-opacity items-center justify-center pointer-events-none">
          <span className="bg-white/90 text-gray-900 text-xs font-bold py-1.5 px-3 rounded-xl shadow-md flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5" />
            معاينة
          </span>
        </div>

        {!available && (
          <div className="absolute inset-0 bg-white/75 backdrop-blur-xs flex items-center justify-center z-10">
            <span className="bg-gray-900 text-white text-[10px] sm:text-xs font-bold px-2.5 py-1 rounded-full shadow-xs">
              نفدت الكمية
            </span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-2.5 sm:p-3.5 flex-1 flex flex-col justify-between">
        <div>
          <span className="text-[10px] sm:text-[11px] font-bold text-rose-800 bg-rose-50 px-1.5 py-0.5 rounded-md inline-block mb-1 truncate max-w-full">
            {product.categoryName || 'منتجات عامة'}
          </span>

          <h3 className="text-xs sm:text-sm font-bold text-gray-900 line-clamp-2 leading-snug group-hover:text-rose-800 transition-colors h-8 sm:h-10">
            {product.name}
          </h3>

          {/* Rating & Low stock */}
          <div className="flex items-center justify-between gap-1 mt-1 text-[10px] sm:text-xs text-gray-500">
            <div className="flex items-center gap-1">
              <div className="flex items-center text-amber-500">
                <Star className="w-3 h-3 fill-current" />
                <span className="font-bold text-gray-800 mr-1 text-[10px] sm:text-[11px]">
                  {product.rating || '4.8'}
                </span>
              </div>
              <span className="text-[10px] text-gray-400">({product.reviewsCount || 0})</span>
            </div>
            {available && product.stockCount <= 5 && (
              <span className="text-[9px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">
                متبقي {product.stockCount}
              </span>
            )}
          </div>
        </div>

        {/* Pricing and Action */}
        <div className="mt-2.5 pt-2 border-t border-gray-100 flex items-center justify-between gap-1.5">
          <div className="flex flex-col min-w-0">
            <div className="flex items-baseline gap-1 tabular-nums">
              <span className="text-sm sm:text-base font-black text-rose-900">
                ${product.price}
              </span>
              {product.originalPrice && product.originalPrice > product.price && (
                <span className="text-[10px] sm:text-xs text-gray-400 line-through truncate">
                  ${product.originalPrice}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleAddToCart}
            disabled={!available}
            className={`p-2 sm:px-3 sm:py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-95 shrink-0 ${
              available
                ? 'bg-rose-800 hover:bg-rose-900 text-white shadow-xs hover:shadow-md'
                : 'bg-gray-200 text-gray-400 cursor-not-allowed'
            }`}
            title="أضف إلى السلة"
            aria-label="أضف إلى السلة"
          >
            <ShoppingCart className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span className="hidden sm:inline">أضف</span>
          </button>
        </div>
      </div>
    </div>
  );
};
