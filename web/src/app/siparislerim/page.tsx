/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Package, User, MapPin, FileText, Phone } from "lucide-react";
import { useCustomerAuth } from "@/context/customer-auth-context";
import type { Order } from "@/types";

const ORDER_STATUS_LABELS: Record<string, string> = {
  received: "Sipariş Alındı",
  preparing: "Hazırlanıyor",
  shipped: "Kargoya Verildi",
  delivered: "Teslim Edildi",
  cancelled: "İptal Edildi",
};

const PAYMENT_STATUS_LABELS: Record<string, { label: string; className: string }> = {
  paid: { label: "Ödendi", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  pending: { label: "Ödeme Bekleniyor", className: "bg-amber-50 text-amber-700 border-amber-200" },
  failed: { label: "Ödeme Başarısız", className: "bg-rose-50 text-rose-700 border-rose-200" },
  refunded: { label: "İade Edildi", className: "bg-stone-100 text-stone-700 border-stone-200" },
};

function maskIdentityNumber(value?: string): string {
  if (!value || value.length !== 11) return "—";
  return `${value.slice(0, 3)}******${value.slice(-2)}`;
}

export default function MyOrdersPage() {
  const { customer, isAuthenticated, openAuthModal } = useCustomerAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    setIsLoading(true);
    setErrorMessage("");
    fetch("/api/orders", { credentials: "include", cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("Siparişleriniz yüklenemedi.");
        const data = await res.json();
        if (!cancelled) setOrders(Array.isArray(data.orders) ? data.orders : []);
      })
      .catch((err: Error) => {
        if (!cancelled) setErrorMessage(err.message);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  const savedInfo = customer?.savedAddresses?.[0];

  return (
    <div className="min-h-screen bg-stone-50 text-stone-800 font-sans">
      <header className="bg-white border-b border-stone-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-bold text-stone-600 hover:text-[#d82b7d]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Alışverişe Dön</span>
          </Link>
          <span className="text-sm font-bold text-[#d82b7d]">Hesabım & Siparişlerim</span>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {!isAuthenticated ? (
          <div className="bg-white rounded-3xl p-8 border border-stone-200 text-center space-y-3">
            <User className="w-10 h-10 text-[#d82b7d] mx-auto" />
            <p className="text-sm text-stone-700">Siparişlerinizi görmek için giriş yapınız.</p>
            <button
              onClick={() => openAuthModal()}
              className="px-5 py-2.5 bg-[#701238] text-white text-xs font-bold rounded-xl cursor-pointer"
            >
              Giriş Yap / Üye Ol
            </button>
          </div>
        ) : (
          <>
            <section className="bg-white rounded-3xl p-5 border border-stone-200 space-y-3">
              <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                <User className="w-4 h-4 text-[#d82b7d]" />
                <span>Kayıtlı Bilgilerim</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-stone-500 block">Ad Soyad</span>
                  <span className="font-semibold">{customer?.fullName}</span>
                </div>
                <div>
                  <span className="text-stone-500 block">E-posta</span>
                  <span className="font-semibold">{customer?.email}</span>
                </div>
                <div className="flex items-start gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-stone-400 mt-0.5" />
                  <div>
                    <span className="text-stone-500 block">Telefon</span>
                    <span className="font-semibold font-mono">{savedInfo?.phone || "—"}</span>
                  </div>
                </div>
                <div className="flex items-start gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-stone-400 mt-0.5" />
                  <div>
                    <span className="text-stone-500 block">T.C. Kimlik No</span>
                    <span className="font-semibold font-mono">{maskIdentityNumber(savedInfo?.identityNumber)}</span>
                  </div>
                </div>
                <div className="sm:col-span-2 flex items-start gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-stone-400 mt-0.5" />
                  <div>
                    <span className="text-stone-500 block">Teslimat Adresi</span>
                    <span className="font-semibold">
                      {savedInfo ? `${savedInfo.address}, ${savedInfo.district} / ${savedInfo.city}` : "—"}
                    </span>
                  </div>
                </div>
              </div>
              <p className="text-[11px] text-stone-400">
                Bu bilgiler ödeme sırasında kaydedilir ve bir sonraki alışverişinizde otomatik doldurulur.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                <Package className="w-4 h-4 text-[#d82b7d]" />
                <span>Siparişlerim</span>
              </h2>

              {isLoading && <p className="text-xs text-stone-500">Siparişleriniz yükleniyor...</p>}
              {errorMessage && <p className="text-xs text-rose-600">{errorMessage}</p>}
              {!isLoading && !errorMessage && orders.length === 0 && (
                <div className="bg-white rounded-3xl p-6 border border-stone-200 text-xs text-stone-500 text-center">
                  Henüz bir siparişiniz bulunmuyor.
                </div>
              )}

              {orders.map((order) => {
                const payment = PAYMENT_STATUS_LABELS[order.paymentStatus] || PAYMENT_STATUS_LABELS.pending;
                return (
                  <div key={order.id} className="bg-white rounded-3xl p-5 border border-stone-200 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-sm text-stone-900">{order.orderNumber}</span>
                        <span className="block text-[11px] text-stone-500">
                          {new Date(order.createdAt).toLocaleString("tr-TR")}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] font-bold">
                        <span className={`px-2 py-0.5 rounded-full border ${payment.className}`}>{payment.label}</span>
                        <span className="px-2 py-0.5 rounded-full border border-pink-200 bg-pink-50 text-[#701238]">
                          {ORDER_STATUS_LABELS[order.orderStatus] || order.orderStatus}
                        </span>
                      </div>
                    </div>
                    <ul className="text-xs divide-y divide-stone-100">
                      {order.items.map((item) => (
                        <li key={item.id} className="py-1.5 flex justify-between gap-2">
                          <span>
                            {item.productTitle} <span className="text-stone-400">({item.size} / {item.color}) × {item.quantity}</span>
                          </span>
                          <span className="font-semibold">{item.subtotal} ₺</span>
                        </li>
                      ))}
                    </ul>
                    <div className="flex justify-between text-xs pt-2 border-t border-stone-100">
                      <span className="text-stone-500">
                        {order.trackingNumber ? `Kargo Takip No: ${order.trackingNumber}` : `Kargo: ${order.shippingFee === 0 ? "Ücretsiz" : `${order.shippingFee} ₺`}`}
                      </span>
                      <span className="font-bold text-[#d82b7d]">Toplam: {order.totalAmount} ₺</span>
                    </div>
                  </div>
                );
              })}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
