import React from 'react';
import { Category, Product } from '../types';
import { ArrowLeft, ChevronLeft } from 'lucide-react';
import { SmartImage } from '../components/common/SmartImage';

interface CategoriesPageProps {
  categories: Category[];
  products: Product[];
  onSelectCategory: (categoryId: string) => void;
  setCurrentTab: (tab: string) => void;
}

export const CategoriesPage: React.FC<CategoriesPageProps> = ({
  categories,
  products,
  onSelectCategory,
  setCurrentTab,
}) => {
  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="bg-white rounded-3xl p-6 border border-gray-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold text-rose-800 bg-rose-50 px-3 py-1 rounded-full inline-block mb-2">
            تصفح التصنيفات
          </span>
          <h2 className="text-2xl font-black text-gray-900">أقسام متجر الوقزة</h2>
          <p className="text-xs text-gray-500 mt-1">
            اختر القسم المطلوب للاطلاع على كافة المنتجات المتوفرة والعروض الحصرية
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCurrentTab('home')}
          className="self-start sm:self-auto text-xs font-bold text-gray-600 hover:text-rose-800 flex items-center gap-1.5 p-2 rounded-xl bg-gray-50 border border-gray-200 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 rotate-180" />
          <span>العودة للرئيسية</span>
        </button>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4">
        {categories
          .filter((c) => c.active)
          .sort((a, b) => a.order - b.order)
          .map((cat) => {
            const count = products.filter((p) => p.categoryId === cat.id).length;
            return (
              <button
                type="button"
                key={cat.id}
                onClick={() => onSelectCategory(cat.id)}
                className="w-full text-right group bg-white rounded-2xl sm:rounded-3xl overflow-hidden border border-gray-200/90 hover:border-rose-300 shadow-xs hover:shadow-lg transition-all cursor-pointer flex flex-col active:scale-95"
              >
                <div className="aspect-4/3 w-full bg-gray-100 overflow-hidden relative">
                  <SmartImage
                    src={cat.image}
                    alt={cat.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-gray-950/70 via-transparent to-transparent" />
                  <span className="absolute bottom-3 right-3 text-white text-xs font-bold bg-black/40 backdrop-blur-xs px-2.5 py-1 rounded-lg">
                    {count} منتجات
                  </span>
                </div>

                <div className="p-4 flex-1 w-full flex flex-col justify-between">
                  <div>
                    <h3 className="font-bold text-sm sm:text-base text-gray-900 group-hover:text-rose-800 transition-colors">
                      {cat.name}
                    </h3>
                    {cat.description && (
                      <p className="text-xs text-gray-500 line-clamp-2 mt-1 leading-relaxed">
                        {cat.description}
                      </p>
                    )}
                  </div>

                  <div className="mt-3 pt-2 border-t border-gray-100 flex items-center justify-between text-xs text-rose-800 font-bold">
                    <span>عرض المنتجات</span>
                    <ChevronLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                  </div>
                </div>
              </button>
            );
          })}
      </div>
    </div>
  );
};
