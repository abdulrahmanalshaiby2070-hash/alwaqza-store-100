import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { INITIAL_COUPONS } from '../lib/seedData';
import { CartItem, CartSyncItem, Coupon, Product } from '../types';
import { useAuth } from './AuthContext';

interface CartContextType {
  cart: CartItem[];
  addToCart: (product: Product, quantity?: number, color?: string, size?: string) => boolean;
  updateQuantity: (index: number, quantity: number) => void;
  removeFromCart: (index: number) => void;
  clearCart: () => void;
  syncCartWithCatalog: (products: Product[]) => void;
  itemCount: number;
  subtotal: number;
  shippingCost: number;
  baseShippingFee: number;
  setBaseShippingFee: (cost: number) => void;
  freeShippingThreshold: number;
  setShippingRules: (defaultCost: number, freeThreshold: number) => void;
  discount: number;
  appliedCoupon: Coupon | null;
  applyCoupon: (code: string) => Promise<boolean>;
  removeCoupon: () => void;
  couponCode: string;
  total: number;
  favorites: string[];
  toggleFavorite: (productId: string) => void;
  isFavorite: (productId: string) => boolean;
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

function serializeCartForCloud(items: CartItem[]): CartSyncItem[] {
  return items.slice(0, 100).map((it) => {
    const row: CartSyncItem = {
      productId: it.product.id,
      quantity: it.quantity,
    };
    if (it.selectedColor) row.selectedColor = it.selectedColor;
    if (it.selectedSize) row.selectedSize = it.selectedSize;
    return row;
  });
}

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser, userProfile, updateProfileData } = useAuth();

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('alwaqza_cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('alwaqza_favorites');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [baseShippingFee, setBaseShippingFee] = useState<number>(3);
  const [freeShippingThreshold, setFreeShippingThreshold] = useState<number>(60);
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const catalogProductsRef = useRef<Product[]>([]);
  const lastCloudCartHashRef = useRef<string>('');
  const hydratedCloudCartForUidRef = useRef<string | null>(null);

  useEffect(() => {
    localStorage.setItem('alwaqza_cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem('alwaqza_favorites', JSON.stringify(favorites));
  }, [favorites]);

  // Merge user profile favorites when signed in
  useEffect(() => {
    if (currentUser && userProfile?.favoriteIds && Array.isArray(userProfile.favoriteIds)) {
      setFavorites((prev) => {
        const merged = Array.from(new Set([...prev, ...userProfile.favoriteIds!]));
        return merged;
      });
    }
  }, [currentUser?.uid, userProfile?.favoriteIds]);

  const mergeCloudCartItems = useCallback(
    (cloudItems: CartSyncItem[], products: Product[]) => {
      if (!cloudItems.length || !products.length) return;
      setCart((prev) => {
        const next = [...prev];
        let changed = false;
        for (const cItem of cloudItems) {
          const prod = products.find((p) => p.id === cItem.productId);
          if (!prod || !prod.inStock || (prod.stockCount ?? 0) <= 0) continue;
          const existsIdx = next.findIndex(
            (x) =>
              x.product.id === cItem.productId &&
              (x.selectedColor || '') === (cItem.selectedColor || '') &&
              (x.selectedSize || '') === (cItem.selectedSize || '')
          );
          if (existsIdx === -1) {
            next.push({
              product: prod,
              quantity: Math.min(Math.max(1, cItem.quantity || 1), prod.stockCount || 1),
              selectedColor: cItem.selectedColor,
              selectedSize: cItem.selectedSize,
            });
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    },
    []
  );

  // Hydrate cloud cart items on login once catalog is ready
  useEffect(() => {
    if (!currentUser || currentUser.isAnonymous) {
      hydratedCloudCartForUidRef.current = null;
      return;
    }
    if (
      hydratedCloudCartForUidRef.current !== currentUser.uid &&
      userProfile?.cartItems &&
      Array.isArray(userProfile.cartItems) &&
      catalogProductsRef.current.length > 0
    ) {
      hydratedCloudCartForUidRef.current = currentUser.uid;
      lastCloudCartHashRef.current = JSON.stringify(userProfile.cartItems);
      mergeCloudCartItems(userProfile.cartItems, catalogProductsRef.current);
    }
  }, [currentUser?.uid, userProfile?.cartItems, mergeCloudCartItems]);

  // Persist cart changes to user's Firestore profile (debounced)
  useEffect(() => {
    if (!currentUser || currentUser.isAnonymous || !userProfile) return;
    const compact = serializeCartForCloud(cart);
    const hash = JSON.stringify(compact);
    if (hash === lastCloudCartHashRef.current) return;

    const timer = window.setTimeout(() => {
      lastCloudCartHashRef.current = hash;
      updateProfileData({ cartItems: compact }).catch(() => {});
    }, 650);

    return () => window.clearTimeout(timer);
  }, [cart, currentUser?.uid, userProfile, updateProfileData]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((current) => (current === msg ? null : current));
    }, 3000);
  }, []);

  const setShippingRules = useCallback((defaultCost: number, freeThreshold: number) => {
    setBaseShippingFee((prev) => (prev === 3 ? defaultCost : prev));
    setFreeShippingThreshold(freeThreshold);
  }, []);

  const syncCartWithCatalog = useCallback(
    (products: Product[]) => {
      if (!products.length) return;
      catalogProductsRef.current = products;

      if (
        currentUser &&
        !currentUser.isAnonymous &&
        hydratedCloudCartForUidRef.current !== currentUser.uid &&
        userProfile?.cartItems &&
        Array.isArray(userProfile.cartItems)
      ) {
        hydratedCloudCartForUidRef.current = currentUser.uid;
        lastCloudCartHashRef.current = JSON.stringify(userProfile.cartItems);
        mergeCloudCartItems(userProfile.cartItems, products);
      }

      setCart((prev) => {
        let changed = false;
        const updated = prev
          .map((item) => {
            const latest = products.find((p) => p.id === item.product.id);
            if (!latest) return item;
            const maxQty = latest.inStock ? Math.max(0, latest.stockCount || 0) : 0;
            const clampedQty = maxQty > 0 ? Math.min(item.quantity, maxQty) : item.quantity;
            if (
              latest.price !== item.product.price ||
              latest.inStock !== item.product.inStock ||
              latest.stockCount !== item.product.stockCount ||
              clampedQty !== item.quantity
            ) {
              changed = true;
              return { ...item, product: latest, quantity: clampedQty };
            }
            return item;
          })
          .filter((item) => item.quantity > 0);
        return changed ? updated : prev;
      });
    },
    [currentUser, userProfile?.cartItems, mergeCloudCartItems]
  );

  const addToCart = (product: Product, quantity = 1, color?: string, size?: string): boolean => {
    const maxStock = product.inStock ? Math.max(0, product.stockCount || 0) : 0;
    if (!product.inStock || maxStock <= 0) {
      showToast('عذراً، هذا المنتج غير متوفر حالياً في المخزون.');
      return false;
    }

    const totalExistingOfProduct = cart
      .filter((item) => item.product.id === product.id)
      .reduce((sum, item) => sum + item.quantity, 0);

    if (totalExistingOfProduct >= maxStock) {
      showToast(`وصلت للحد الأقصى المتاح في المخزون (${maxStock} قطعة).`);
      return false;
    }

    const addableQty = Math.min(quantity, maxStock - totalExistingOfProduct);
    const chosenColor = color || product.colors?.[0];
    const chosenSize = size || product.sizes?.[0];

    setCart((prev) => {
      const existingIndex = prev.findIndex(
        (item) =>
          item.product.id === product.id &&
          item.selectedColor === chosenColor &&
          item.selectedSize === chosenSize
      );

      if (existingIndex > -1) {
        const next = [...prev];
        next[existingIndex] = {
          ...next[existingIndex],
          product,
          quantity: next[existingIndex].quantity + addableQty,
        };
        return next;
      }

      return [
        ...prev,
        {
          product,
          quantity: addableQty,
          selectedColor: chosenColor,
          selectedSize: chosenSize,
        },
      ];
    });

    if (addableQty < quantity) {
      showToast(`تمت إضافة ${addableQty} قطعة فقط (المتبقي في المخزون).`);
    } else {
      showToast(`تمت إضافة «${product.name.slice(0, 28)}...» إلى السلة بنجاح!`);
    }
    return true;
  };

  const updateQuantity = (index: number, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(index);
      return;
    }

    setCart((prev) => {
      const target = prev[index];
      if (!target) return prev;
      const maxStock = target.product.inStock ? Math.max(1, target.product.stockCount || 0) : 1;
      const otherVariantsQty = prev
        .filter((item, idx) => idx !== index && item.product.id === target.product.id)
        .reduce((sum, item) => sum + item.quantity, 0);
      const allowedMax = Math.max(1, maxStock - otherVariantsQty);

      if (quantity > allowedMax) {
        showToast(`الكمية المتاحة في المخزون هي ${maxStock} قطعة فقط.`);
      }

      const next = [...prev];
      next[index] = { ...target, quantity: Math.min(quantity, allowedMax) };
      return next;
    });
  };

  const removeFromCart = (index: number) => {
    setCart((prev) => {
      const removed = prev[index];
      if (removed) {
        showToast('تم حذف المنتج من السلة.');
      }
      return prev.filter((_, i) => i !== index);
    });
  };

  const clearCart = () => {
    setCart([]);
    setAppliedCoupon(null);
  };

  const toggleFavorite = (productId: string) => {
    setFavorites((prev) => {
      const exists = prev.includes(productId);
      const next = exists ? prev.filter((id) => id !== productId) : [...prev, productId];
      showToast(exists ? 'تمت إزالة المنتج من المفضلة' : 'تمت إضافة المنتج إلى قائمة المفضلة ❤️');
      if (currentUser && !currentUser.isAnonymous) {
        updateProfileData({ favoriteIds: next.slice(0, 200) }).catch(() => {});
      }
      return next;
    });
  };

  const isFavorite = (productId: string) => favorites.includes(productId);

  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = Number(
    cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0).toFixed(2)
  );

  const applyCoupon = async (code: string): Promise<boolean> => {
    const clean = code.trim().toUpperCase();
    if (!clean) {
      showToast('يرجى إدخال رمز الكوبون أولاً');
      return false;
    }
    if (!/^[A-Z0-9_-]+$/.test(clean)) {
      showToast('رمز الكوبون غير صالح');
      return false;
    }

    let coupon: Coupon | null = null;
    try {
      const snap = await getDoc(doc(db, 'coupons', clean));
      if (snap.exists()) {
        coupon = { id: snap.id, ...snap.data() } as Coupon;
      }
    } catch {
      // Offline fallback to initial coupons only on network failure
      const fallback = INITIAL_COUPONS.find((c) => c.code.toUpperCase() === clean);
      if (fallback) {
        coupon = { id: clean, ...fallback };
      }
    }

    if (!coupon || !coupon.active) {
      showToast('كوبون الخصم غير صالح أو غير مفعل حالياً');
      return false;
    }

    if (coupon.expiresAt) {
      const expiry = new Date(coupon.expiresAt).getTime();
      if (!Number.isNaN(expiry) && expiry < Date.now()) {
        showToast('عذراً، انتهت صلاحية هذا الكوبون');
        return false;
      }
    }

    if (coupon.maxUses && coupon.maxUses > 0 && (coupon.usedCount || 0) >= coupon.maxUses) {
      showToast('عذراً، تم استنفاد الحد الأقصى لاستخدام هذا الكوبون');
      return false;
    }

    if (subtotal < (coupon.minOrderAmount || 0)) {
      showToast(`الحد الأدنى للطلب لتطبيق هذا الكوبون هو $${coupon.minOrderAmount}`);
      return false;
    }

    setAppliedCoupon(coupon);
    if (coupon.type === 'free_shipping') {
      showToast(`تم تفعيل التوصيل المجاني بكوبون ${coupon.code}! 🚚`);
    } else if (coupon.type === 'percentage') {
      showToast(`تم تطبيق خصم ${coupon.value}% بنجاح! 🎉`);
    } else {
      showToast(`تم تطبيق خصم $${coupon.value} بنجاح! 🎉`);
    }
    return true;
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    showToast('تمت إزالة كوبون الخصم');
  };

  let calculatedDiscount = 0;
  if (appliedCoupon && subtotal >= (appliedCoupon.minOrderAmount || 0)) {
    if (appliedCoupon.type === 'percentage') {
      calculatedDiscount = Number(((subtotal * appliedCoupon.value) / 100).toFixed(2));
    } else if (appliedCoupon.type === 'fixed') {
      calculatedDiscount = Number(Math.min(subtotal, appliedCoupon.value).toFixed(2));
    }
  }

  const isFreeShippingByThreshold = freeShippingThreshold > 0 && subtotal >= freeShippingThreshold;
  const isFreeShippingByCoupon = appliedCoupon?.type === 'free_shipping';
  const finalShipping =
    subtotal === 0 || isFreeShippingByThreshold || isFreeShippingByCoupon ? 0 : baseShippingFee;

  const total = Number(Math.max(0, subtotal - calculatedDiscount + finalShipping).toFixed(2));

  return (
    <CartContext.Provider
      value={{
        cart,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        syncCartWithCatalog,
        itemCount,
        subtotal,
        shippingCost: finalShipping,
        baseShippingFee,
        setBaseShippingFee,
        freeShippingThreshold,
        setShippingRules,
        discount: calculatedDiscount,
        appliedCoupon,
        applyCoupon,
        removeCoupon,
        couponCode: appliedCoupon?.code || '',
        total,
        favorites,
        toggleFavorite,
        isFavorite,
        toastMessage,
        showToast,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
