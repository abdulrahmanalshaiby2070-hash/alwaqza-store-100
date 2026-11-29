import React from 'react';
import { Home, Grid, Heart, ShoppingCart, User } from 'lucide-react';
import { useCart } from '../../context/CartContext';

interface BottomNavProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ currentTab, setCurrentTab }) => {
  const { itemCount, favorites } = useCart();

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-gray-200/90 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] md:hidden transition-all select-none"
      style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 2px)' }}
    >
      <div className="max-w-md mx-auto grid grid-cols-5 items-center px-1 sm:px-2 py-1">
        {/* 1. الرئيسية */}
        <button
          type="button"
          onClick={() => setCurrentTab('home')}
          className={`flex flex-col items-center justify-center py-1 px-0.5 min-h-[48px] rounded-xl transition-all active:scale-95 cursor-pointer ${
            currentTab === 'home'
              ? 'text-rose-800 font-extrabold'
              : 'text-gray-500 hover:text-gray-900'
          }`}
        >
          <div className={`p-1 rounded-lg transition-transform ${currentTab === 'home' ? 'bg-rose-50' : ''}`}>
            <Home className={`w-5 h-5 ${currentTab === 'home' ? 'stroke-[2.5]' : 'stroke-2'}`} />
          </div>
          <span className="text-[10px] sm:text-[11px] leading-tight mt-0.5 truncate max-w-full">
            الرئيسية
          </span>
        </button>

        {/* 2. التصنيفات */}
        <button
          type="button"
          onClick={() => setCurrentTab('categories')}
          className={`flex flex-col items-center justify-center py-1 px-0.5 min-h-[48px] rounded-xl transition-all active:scale-95 cursor-pointer ${
            currentTab === 'categories'
              ? 'text-rose-800 font-extrabold'
              : 'text-gray-500 hover:text-gray-900'
          }`}
        >
          <div className={`p-1 rounded-lg transition-transform ${currentTab === 'categories' ? 'bg-rose-50' : ''}`}>
            <Grid className={`w-5 h-5 ${currentTab === 'categories' ? 'stroke-[2.5]' : 'stroke-2'}`} />
          </div>
          <span className="text-[10px] sm:text-[11px] leading-tight mt-0.5 truncate max-w-full">
            التصنيفات
          </span>
        </button>

        {/* 3. المفضلة */}
        <button
          type="button"
          onClick={() => setCurrentTab('favorites')}
          className={`relative flex flex-col items-center justify-center py-1 px-0.5 min-h-[48px] rounded-xl transition-all active:scale-95 cursor-pointer ${
            currentTab === 'favorites'
              ? 'text-rose-800 font-extrabold'
              : 'text-gray-500 hover:text-gray-900'
          }`}
        >
          <div className={`relative p-1 rounded-lg transition-transform ${currentTab === 'favorites' ? 'bg-rose-50' : ''}`}>
            <Heart className={`w-5 h-5 ${currentTab === 'favorites' ? 'stroke-[2.5] fill-current' : 'stroke-2'}`} />
            {favorites.length > 0 && (
              <span className="absolute -top-1 -left-1.5 min-w-[16px] h-4 px-1 bg-rose-800 text-white text-[9px] font-black rounded-full flex items-center justify-center">
                {favorites.length > 99 ? '99+' : favorites.length}
              </span>
            )}
          </div>
          <span className="text-[10px] sm:text-[11px] leading-tight mt-0.5 truncate max-w-full">
            المفضلة
          </span>
        </button>

        {/* 4. السلة */}
        <button
          type="button"
          onClick={() => setCurrentTab('cart')}
          className={`relative flex flex-col items-center justify-center py-1 px-0.5 min-h-[48px] rounded-xl transition-all active:scale-95 cursor-pointer ${
            currentTab === 'cart' || currentTab === 'checkout'
              ? 'text-rose-800 font-extrabold'
              : 'text-gray-500 hover:text-gray-900'
          }`}
        >
          <div className={`relative p-1 rounded-lg transition-transform ${currentTab === 'cart' || currentTab === 'checkout' ? 'bg-rose-50' : ''}`}>
            <ShoppingCart className={`w-5 h-5 ${currentTab === 'cart' || currentTab === 'checkout' ? 'stroke-[2.5]' : 'stroke-2'}`} />
            {itemCount > 0 && (
              <span className="absolute -top-1 -left-1.5 min-w-[16px] h-4 px-1 bg-amber-400 text-rose-950 text-[9px] font-black rounded-full flex items-center justify-center ring-1 ring-white">
                {itemCount > 99 ? '99+' : itemCount}
              </span>
            )}
          </div>
          <span className="text-[10px] sm:text-[11px] leading-tight mt-0.5 truncate max-w-full">
            السلة
          </span>
        </button>

        {/* 5. حسابي */}
        <button
          type="button"
          onClick={() => setCurrentTab('account')}
          className={`flex flex-col items-center justify-center py-1 px-0.5 min-h-[48px] rounded-xl transition-all active:scale-95 cursor-pointer ${
            currentTab === 'account' || currentTab === 'settings' || currentTab === 'my_orders'
              ? 'text-rose-800 font-extrabold'
              : 'text-gray-500 hover:text-gray-900'
          }`}
        >
          <div className={`p-1 rounded-lg transition-transform ${currentTab === 'account' || currentTab === 'settings' ? 'bg-rose-50' : ''}`}>
            <User className={`w-5 h-5 ${currentTab === 'account' || currentTab === 'settings' ? 'stroke-[2.5]' : 'stroke-2'}`} />
          </div>
          <span className="text-[10px] sm:text-[11px] leading-tight mt-0.5 truncate max-w-full">
            حسابي
          </span>
        </button>
      </div>
    </nav>
  );
};
