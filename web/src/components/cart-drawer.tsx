/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

"use client";

import React from "react";
import Link from "next/link";
import { toOptimizedImageUrl } from "@/lib/image-url";
import {
  X,
  ShoppingBag, 
  Plus, 
  Minus, 
  Trash2, 
  ArrowRight, 
  MessageCircle, 
  Truck,
  ShieldCheck 
} from "lucide-react";
import { useCart } from "@/context/cart-context";

interface CartDrawerProps {
  boutiqueSlug: string;
  whatsappNumber?: string;
  boutiqueName?: string;
}

export default function CartDrawer({
  boutiqueSlug,
  whatsappNumber = "+905320532085",
  boutiqueName = "Miss Betyy Butik",
}: CartDrawerProps) {
  const {
    items,
    isCartOpen,
    setIsCartOpen,
    removeItem,
    updateQuantity,
    totalItems,
    totalPrice,
    shippingFee,
    freeShippingThreshold,
    remainingForFreeShipping,
  } = useCart();

  if (!isCartOpen) return null;

  const grandTotal = totalPrice + shippingFee;

  // Format cart items for WhatsApp bulk order
  const generateWhatsAppCartUrl = () => {
    const cleanPhone = whatsappNumber.replace(/[^0-9]/g, "");
    let text = `Merhaba ${boutiqueName}! 👋\n\nWeb siteniz üzerinden sepetime eklediğim ürünleri sipariş vermek istiyorum:\n\n`;
    items.forEach((item, index) => {
      text += `${index + 1}. ${item.title} (Beden: ${item.size}, Renk: ${item.color}) - ${item.quantity} adet x ${item.price} ₺ = ${item.quantity * item.price} ₺\n`;
    });
    text += `\nAra Toplam: ${totalPrice} ₺`;
    text += `\nKargo: ${shippingFee === 0 ? "Ücretsiz Kargo" : `${shippingFee} ₺`}`;
    text += `\nGenel Toplam: ${grandTotal} ₺\n\nSiparişimi onaylamak ve ödeme/teslimat detaylarını iletmek istiyorum.`;
    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`;
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div 
        onClick={() => setIsCartOpen(false)}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
      />

      {/* Drawer Container */}
      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white shadow-2xl flex flex-col justify-between">
          {/* Drawer Header */}
          <div className="p-5 border-b border-stone-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-stone-900 text-amber-400 flex items-center justify-center">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-stone-900">Alışveriş Sepetim</h2>
                <span className="text-[11px] text-stone-500">{totalItems} ürün seçildi</span>
              </div>
            </div>

            <button
              onClick={() => setIsCartOpen(false)}
              className="w-8 h-8 rounded-full hover:bg-stone-100 text-stone-500 hover:text-stone-900 flex items-center justify-center transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Free Shipping Progress Bar */}
          <div className="bg-amber-50/70 border-b border-amber-100 px-5 py-3 text-xs">
            {remainingForFreeShipping > 0 ? (
              <div>
                <p className="text-amber-900 font-medium flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-amber-700" />
                  Ücretsiz kargo için <strong className="font-bold">{remainingForFreeShipping} ₺</strong> daha ürün ekleyin!
                </p>
                <div className="w-full bg-amber-200/60 rounded-full h-1.5 mt-2 overflow-hidden">
                  <div 
                    className="bg-amber-600 h-full rounded-full transition-all duration-500"
                    style={{ width: `${freeShippingThreshold > 0 ? Math.min(100, (totalPrice / freeShippingThreshold) * 100) : 100}%` }}
                  />
                </div>
              </div>
            ) : (
              <p className="text-emerald-700 font-bold flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Tebrikler! Siparişiniz için Kargo Ücretsiz! 🎉
              </p>
            )}
          </div>

          {/* Cart Item List */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {items.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-stone-400">
                <div className="w-16 h-16 rounded-full bg-stone-100 flex items-center justify-center mb-3">
                  <ShoppingBag className="w-8 h-8 opacity-40 text-stone-600" />
                </div>
                <h3 className="text-base font-bold text-stone-700">Sepetiniz Boş</h3>
                <p className="text-xs text-stone-500 mt-1 max-w-xs">
                  Vitrinden beğendiğiniz parçaları bedeninizi seçerek sepetinize ekleyebilirsiniz.
                </p>
                <button
                  onClick={() => setIsCartOpen(false)}
                  className="mt-5 px-5 py-2.5 bg-stone-900 text-white rounded-xl text-xs font-bold hover:bg-stone-800 transition-colors shadow-sm"
                >
                  Koleksiyonu İncele
                </button>
              </div>
            ) : (
              items.map((item) => (
                <div 
                  key={item.id}
                  className="p-3.5 bg-stone-50/70 rounded-2xl border border-stone-200/80 flex items-start justify-between gap-3 hover:border-stone-300 transition-all"
                >
                  {/* Thumbnail / Image */}
                  <div className="w-16 h-20 bg-stone-100 rounded-xl shrink-0 flex items-center justify-center text-stone-400 relative overflow-hidden border border-stone-200">
                    {item.imageUrl ? (
                      <img
                        src={toOptimizedImageUrl(item.imageUrl)}
                        alt={item.title}
                        width={64}
                        height={80}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ShoppingBag className="w-6 h-6 opacity-30 text-stone-700" />
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <h4 className="text-xs font-bold text-stone-900 truncate">
                      {item.title}
                    </h4>

                    <div className="flex items-center gap-2 mt-1 text-[11px] text-stone-500">
                      <span>Beden: <strong className="text-stone-700">{item.size}</strong></span>
                      <span>•</span>
                      <span>Renk: <strong className="text-stone-700">{item.color}</strong></span>
                    </div>

                    <div className="mt-2 flex items-center justify-between">
                      <span className="text-sm font-extrabold text-stone-950">
                        {item.price * item.quantity} ₺
                      </span>

                      {/* Quantity Controls */}
                      <div className="flex items-center gap-1.5 bg-white px-2 py-0.5 rounded-lg border border-stone-200 shadow-sm">
                        <button
                          onClick={() => updateQuantity(item.id, item.quantity - 1)}
                          className="w-5 h-5 flex items-center justify-center text-stone-500 hover:text-stone-900"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="text-xs font-bold text-stone-800 min-w-[16px] text-center">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          className="w-5 h-5 flex items-center justify-center text-stone-500 hover:text-stone-900"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Delete Button */}
                  <button
                    onClick={() => removeItem(item.id)}
                    className="text-stone-400 hover:text-rose-600 p-1 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>

          {/* Drawer Footer & Checkout Action */}
          {items.length > 0 && (
            <div className="p-5 border-t border-stone-200 bg-stone-50/50 space-y-3">
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between text-stone-600">
                  <span>Ara Toplam:</span>
                  <span className="font-semibold text-stone-900">{totalPrice} ₺</span>
                </div>
                <div className="flex justify-between text-stone-600">
                  <span>Kargo Ücreti:</span>
                  <span className="font-semibold text-stone-900">
                    {shippingFee === 0 ? (
                      <span className="text-emerald-700 font-bold">Ücretsiz</span>
                    ) : (
                      `${shippingFee} ₺`
                    )}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-extrabold text-stone-950 pt-2 border-t border-stone-200">
                  <span>Genel Toplam:</span>
                  <span className="text-lg text-stone-950">{grandTotal} ₺</span>
                </div>
              </div>

              {/* Primary: Full E-Commerce Checkout */}
              <Link
                href="/checkout"
                onClick={() => setIsCartOpen(false)}
                className="w-full py-3 bg-[#d82b7d] hover:bg-[#c2256b] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-lg transition-all"
              >
                <span>Siparişi Tamamla & Ödeme Yap</span>
                <ArrowRight className="w-4 h-4 text-white" />
              </Link>

              {/* Secondary: Quick WhatsApp Bulk Order */}
              <a
                href={generateWhatsAppCartUrl()}
                target="_blank"
                rel="noreferrer"
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp ile Toplu Sipariş Ver</span>
              </a>

              <p className="text-[10px] text-center text-stone-400">
                256-bit SSL ve güvenli ödeme altyapısıyla korunmaktadır.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
