/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { CartItem, Product } from "@/types";
import { calculateOrderTotals, FREE_SHIPPING_THRESHOLD, STANDARD_SHIPPING_FEE } from "@/lib/cart-pricing";

interface CartContextType {
  items: CartItem[];
  addItem: (product: Product, size: string, color: string, quantity?: number) => void;
  removeItem: (itemId: string) => void;
  updateQuantity: (itemId: string, quantity: number) => void;
  clearCart: () => void;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  totalItems: number;
  totalPrice: number;
  shippingFee: number;
  freeShippingThreshold: number;
  remainingForFreeShipping: number;
  isShippingLoaded: boolean;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);
  // The server checks the order against settings.freeShippingThreshold and settings.shippingFee, so the cart reads the same values.
  const [freeShippingThreshold, setFreeShippingThreshold] = useState(FREE_SHIPPING_THRESHOLD);
  const [shippingFeeRate, setShippingFeeRate] = useState(STANDARD_SHIPPING_FEE);
  const [isShippingLoaded, setIsShippingLoaded] = useState(false);

  const applyShippingSettings = (data: { settings?: { freeShippingThreshold?: unknown; shippingFee?: unknown } } | null) => {
    const threshold = Number(data?.settings?.freeShippingThreshold);
    if (Number.isFinite(threshold) && threshold >= 0) {
      setFreeShippingThreshold(threshold);
    }
    const fee = Number(data?.settings?.shippingFee);
    if (Number.isFinite(fee) && fee >= 0) {
      setShippingFeeRate(fee);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const refreshThreshold = () => {
      fetch("/api/settings", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!cancelled) applyShippingSettings(data);
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setIsShippingLoaded(true);
        });
    };

    refreshThreshold();
    window.addEventListener("misbetyy_store_updated", refreshThreshold);
    window.addEventListener("focus", refreshThreshold);

    fetch("/api/products", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !Array.isArray(data?.products)) return;
        const catalogMap = new Map<string, Product>();
        for (const p of data.products as Product[]) {
          if (p?.id) catalogMap.set(p.id, p);
        }
        setItems((prev) => {
          let changed = false;
          const next = prev.map((item) => {
            const matched = catalogMap.get(item.productId);
            if (!matched) return item;
            const livePrice =
              matched.discountPrice && matched.discountPrice > 0 ? matched.discountPrice : matched.price;
            const freeShip = Boolean(matched.freeShipping);
            if (
              Boolean(item.freeShipping) !== freeShip ||
              item.price !== livePrice ||
              item.title !== matched.title
            ) {
              changed = true;
              return { ...item, title: matched.title, price: livePrice, freeShipping: freeShip };
            }
            return item;
          });
          return changed ? next : prev;
        });
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      window.removeEventListener("misbetyy_store_updated", refreshThreshold);
      window.removeEventListener("focus", refreshThreshold);
    };
  }, []);

  useEffect(() => {
    if (!isCartOpen) return;
    let cancelled = false;
    fetch("/api/settings", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled) applyShippingSettings(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isCartOpen]);

  // Load from localStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem("misbetyy_cart");
      if (saved) {
        setItems(JSON.parse(saved));
      }
    } catch (e) {
      console.error("Failed to load cart from localStorage", e);
    }
    setIsHydrated(true);
  }, []);

  // Save to localStorage on change
  useEffect(() => {
    if (isHydrated) {
      try {
        localStorage.setItem("misbetyy_cart", JSON.stringify(items));
      } catch (e) {
        console.error("Failed to save cart to localStorage", e);
      }
    }
  }, [items, isHydrated]);

  const addItem = (product: Product, size: string, color: string, quantity = 1) => {
    const selectedPrice = product.discountPrice || product.price;
    const itemId = `${product.id}-${size || "std"}-${color || "std"}`;

    setItems((prev) => {
      const existing = prev.find((item) => item.id === itemId);
      if (existing) {
        return prev.map((item) =>
          item.id === itemId
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [
        ...prev,
        {
          id: itemId,
          productId: product.id,
          title: product.title,
          slug: product.slug,
          price: selectedPrice,
          size: size || "Standart",
          color: color || "Standart",
          quantity,
          imageUrl: product.imageUrl,
          freeShipping: Boolean(product.freeShipping),
        },
      ];
    });

    setIsCartOpen(true);
  };

  const removeItem = (itemId: string) => {
    setItems((prev) => prev.filter((item) => item.id !== itemId));
  };

  const updateQuantity = (itemId: string, quantity: number) => {
    if (quantity <= 0) {
      removeItem(itemId);
      return;
    }
    setItems((prev) =>
      prev.map((item) =>
        item.id === itemId ? { ...item, quantity } : item
      )
    );
  };

  const clearCart = () => {
    setItems([]);
  };

  const totalItems = items.reduce((acc, item) => acc + item.quantity, 0);
  const totalPrice = Math.round(items.reduce((acc, item) => acc + item.price * item.quantity, 0) * 100) / 100;
  const allItemsFreeShipping = items.length > 0 && items.every((item) => item.freeShipping === true);
  const shippingFee =
    items.length === 0
      ? 0
      : calculateOrderTotals(totalPrice, 0, freeShippingThreshold, allItemsFreeShipping, shippingFeeRate).shippingFee;
  const remainingForFreeShipping =
    allItemsFreeShipping || shippingFeeRate === 0
      ? 0
      : Math.max(0, Math.round((freeShippingThreshold - totalPrice) * 100) / 100);

  return (
    <CartContext.Provider
      value={{
        items,
        addItem,
        removeItem,
        updateQuantity,
        clearCart,
        isCartOpen,
        setIsCartOpen,
        totalItems,
        totalPrice,
        shippingFee,
        freeShippingThreshold,
        remainingForFreeShipping,
        isShippingLoaded,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}
