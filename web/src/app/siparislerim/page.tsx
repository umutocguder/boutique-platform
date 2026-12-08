/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Package,
  User,
  MapPin,
  FileText,
  Phone,
  Edit3,
  Check,
  CheckCircle2,
  AlertCircle,
  X,
  RefreshCw,
  RotateCcw,
  Trash2,
  Copy,
  Truck,
} from "lucide-react";
import { useCustomerAuth } from "@/context/customer-auth-context";
import type { Order } from "@/types";

const RETURN_REASONS = [
  "Beden Uymadı / Kalıp Sorunu",
  "Ürün Kusurlu / Defolu Geldi",
  "Renk / Model Beklediğim Gibi Değil",
  "Yanlış Ürün Gönderildi",
  "14 Günlük Cayma Hakkımı Kullanıyorum",
];

const RETURN_STATUS_LABELS: Record<string, { label: string; className: string }> = {
  requested: { label: "İade Talebi Alındı — Kargo Bekleniyor", className: "bg-amber-50 text-amber-800 border-amber-200" },
  approved: { label: "Paket Onaylandı — İade İşleniyor", className: "bg-sky-50 text-sky-800 border-sky-200" },
  rejected: { label: "İade Talebi Reddedildi", className: "bg-rose-50 text-rose-700 border-rose-200" },
  completed: { label: "Ücret İadesi Tamamlandı", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
};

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
  const { customer, isAuthenticated, openAuthModal, saveAddress, refreshCustomer } = useCustomerAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const [isEditing, setIsEditing] = useState(false);
  const [editFullName, setEditFullName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editIdentityNumber, setEditIdentityNumber] = useState("");
  const [editCity, setEditCity] = useState("Konya");
  const [editDistrict, setEditDistrict] = useState("Karatay");
  const [editAddress, setEditAddress] = useState("");
  const [editPostalCode, setEditPostalCode] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [editError, setEditError] = useState("");
  const [editSuccess, setEditSuccess] = useState("");

  // Easy Return Request Modal State
  const [returnTargetOrder, setReturnTargetOrder] = useState<Order | null>(null);
  const [returnItemIds, setReturnItemIds] = useState<string[]>([]);
  const [returnReason, setReturnReason] = useState(RETURN_REASONS[0]);
  const [returnNote, setReturnNote] = useState("");
  const [isSubmittingReturn, setIsSubmittingReturn] = useState(false);
  const [returnError, setReturnError] = useState("");
  const [copiedCodeOrder, setCopiedCodeOrder] = useState<string | null>(null);

  // KVKK Forget Me Modal State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [kvkkSuccessMessage, setKvkkSuccessMessage] = useState("");

  const savedInfo = customer?.savedAddresses?.[0];

  const handleStartEdit = () => {
    setEditError("");
    setEditSuccess("");
    setEditFullName(customer?.fullName || "");
    setEditPhone(savedInfo?.phone || "");
    setEditIdentityNumber(savedInfo?.identityNumber || "");
    setEditCity(savedInfo?.city || "Konya");
    setEditDistrict(savedInfo?.district || "Karatay");
    setEditAddress(savedInfo?.address || "");
    setEditPostalCode(savedInfo?.postalCode || "");
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setEditError("");
  };

  const handleSaveInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditError("");
    setEditSuccess("");

    const cleanName = editFullName.trim();
    const cleanPhone = editPhone.trim();
    const cleanAddress = editAddress.trim();
    const cleanCity = editCity.trim();
    const cleanDistrict = editDistrict.trim();

    if (!cleanName || cleanName.length < 2) {
      setEditError("Lütfen adınızı ve soyadınızı giriniz.");
      return;
    }
    if (!cleanPhone || !/^[0-9+\s()-]{10,20}$/.test(cleanPhone)) {
      setEditError("Lütfen geçerli bir telefon numarası giriniz (Örn: 0532 000 00 00).");
      return;
    }
    if (!cleanCity || !cleanDistrict || !cleanAddress) {
      setEditError("Lütfen İl, İlçe ve Açık Adres alanlarını eksiksiz doldurunuz.");
      return;
    }

    setIsSaving(true);
    try {
      const res = await saveAddress({
        fullName: cleanName,
        phone: cleanPhone,
        email: customer?.email || "",
        // Sent as typed: a masked value is kept server-side, and the server strips non-digits from a new one.
        identityNumber: editIdentityNumber.trim(),
        city: cleanCity,
        district: cleanDistrict,
        address: cleanAddress,
        postalCode: editPostalCode.trim(),
      });

      if (res && !res.success) {
        setEditError(res.error || "Bilgiler kaydedilemedi.");
        return;
      }

      setEditSuccess("Kayıtlı bilgileriniz başarıyla güncellendi.");
      setIsEditing(false);
      setTimeout(() => setEditSuccess(""), 4000);
    } catch {
      setEditError("Bağlantı hatası oluştu. Lütfen tekrar deneyiniz.");
    } finally {
      setIsSaving(false);
    }
  };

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

  const isEligibleForEasyReturn = (order: Order): boolean => {
    if (order.paymentStatus !== "paid" || order.orderStatus !== "delivered") {
      return false;
    }
    if (order.returnRequest && order.returnRequest.status !== "rejected") {
      return false;
    }
    const elapsedDays = (Date.now() - new Date(order.deliveredAt || order.createdAt).getTime()) / 86_400_000;
    return elapsedDays <= 14;
  };

  const openReturnModal = (order: Order) => {
    setReturnTargetOrder(order);
    setReturnItemIds(order.items.map((i) => i.id));
    setReturnReason(RETURN_REASONS[0]);
    setReturnNote("");
    setReturnError("");
  };

  const toggleReturnItem = (itemId: string) => {
    setReturnItemIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
    );
  };

  const handleSubmitReturnRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnTargetOrder) return;
    if (returnItemIds.length === 0) {
      setReturnError("Lütfen iade etmek istediğiniz en az bir ürünü seçiniz.");
      return;
    }

    setIsSubmittingReturn(true);
    setReturnError("");
    try {
      const res = await fetch("/api/orders/return-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          orderNumber: returnTargetOrder.orderNumber,
          itemIds: returnItemIds,
          reason: returnReason,
          note: returnNote,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setReturnError(data.error || "İade talebi oluşturulamadı.");
        return;
      }

      if (data.order) {
        setOrders((prev) =>
          prev.map((ord) => (ord.orderNumber === data.order.orderNumber ? data.order : ord))
        );
      }
      setReturnTargetOrder(null);
    } catch {
      setReturnError("Bağlantı hatası oluştu. Lütfen tekrar deneyiniz.");
    } finally {
      setIsSubmittingReturn(false);
    }
  };

  const handleCopyReturnCode = async (orderNumber: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCodeOrder(orderNumber);
      setTimeout(() => setCopiedCodeOrder(null), 2000);
    } catch {}
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deletePassword) {
      setDeleteError("Onay için mevcut şifrenizi giriniz.");
      return;
    }
    setIsDeletingAccount(true);
    setDeleteError("");
    try {
      const res = await fetch("/api/auth/me", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ password: deletePassword }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setDeleteError(data.error || "Hesap silme işlemi tamamlanamadı.");
        return;
      }
      setIsDeleteModalOpen(false);
      setDeletePassword("");
      setOrders([]);
      setKvkkSuccessMessage(
        data.message || "Hesabınız silindi ve kişisel verileriniz KVKK kapsamında anonimleştirildi."
      );
      await refreshCustomer();
    } catch {
      setDeleteError("Bağlantı hatası oluştu. Lütfen tekrar deneyiniz.");
    } finally {
      setIsDeletingAccount(false);
    }
  };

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
            {kvkkSuccessMessage && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-800 font-medium text-left flex items-center gap-2 mb-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{kvkkSuccessMessage}</span>
              </div>
            )}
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
            <section className="bg-white rounded-3xl p-5 border border-stone-200 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                  <User className="w-4 h-4 text-[#d82b7d]" />
                  <span>Kayıtlı Bilgilerim</span>
                </h2>
                {!isEditing ? (
                  <button
                    onClick={handleStartEdit}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-pink-50 text-[#701238] hover:bg-pink-100 transition-colors border border-pink-200 cursor-pointer shadow-2xs"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-[#d82b7d]" />
                    <span>Bilgileri Düzenle</span>
                  </button>
                ) : (
                  <button
                    onClick={handleCancelEdit}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-stone-100 text-stone-600 hover:bg-stone-200 transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Vazgeç</span>
                  </button>
                )}
              </div>

              {editSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2 text-xs text-emerald-800 animate-in fade-in">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{editSuccess}</span>
                </div>
              )}

              {editError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-xs text-rose-800 animate-in fade-in">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{editError}</span>
                </div>
              )}

              {!isEditing ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-stone-500 block">Ad Soyad</span>
                      <span className="font-semibold text-stone-900">{customer?.fullName}</span>
                    </div>
                    <div>
                      <span className="text-stone-500 block">E-posta</span>
                      <span className="font-semibold text-stone-900">{customer?.email}</span>
                    </div>
                    <div className="flex items-start gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-stone-400 mt-0.5" />
                      <div>
                        <span className="text-stone-500 block">Telefon</span>
                        <span className="font-semibold font-mono text-stone-900">{savedInfo?.phone || "—"}</span>
                      </div>
                    </div>
                    <div className="flex items-start gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-stone-400 mt-0.5" />
                      <div>
                        <span className="text-stone-500 block">T.C. Kimlik No</span>
                        <span className="font-semibold font-mono text-stone-900">{maskIdentityNumber(savedInfo?.identityNumber)}</span>
                      </div>
                    </div>
                    <div className="sm:col-span-2 flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-stone-400 mt-0.5" />
                      <div>
                        <span className="text-stone-500 block">Teslimat Adresi</span>
                        <span className="font-semibold text-stone-900">
                          {savedInfo ? `${savedInfo.address}, ${savedInfo.district} / ${savedInfo.city}` : "—"}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100">
                    <p className="text-[11px] text-stone-400">
                      Bu bilgiler siparişlerinizde otomatik doldurulur. İstediğiniz zaman &quot;Bilgileri Düzenle&quot; butonundan güncelleyebilirsiniz.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setDeletePassword("");
                        setDeleteError("");
                        setIsDeleteModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hesabımı Sil (KVKK Beni Unut)</span>
                    </button>
                  </div>
                </>
              ) : (
                <form onSubmit={handleSaveInfo} className="space-y-3.5 pt-2 border-t border-stone-100">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block text-stone-700 font-bold mb-1">Ad Soyad</label>
                      <input
                        type="text"
                        required
                        value={editFullName}
                        onChange={(e) => setEditFullName(e.target.value)}
                        placeholder="Ad Soyad"
                        className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#701238]"
                      />
                    </div>
                    <div>
                      <label className="block text-stone-700 font-bold mb-1">E-posta</label>
                      <input
                        type="email"
                        disabled
                        value={customer?.email || ""}
                        className="w-full px-3 py-2 bg-stone-100 border border-stone-200 rounded-xl text-xs text-stone-500 cursor-not-allowed"
                        title="E-posta adresi hesap güvenliği gereği değiştirilemez."
                      />
                      <span className="text-[10px] text-stone-400 mt-0.5 block">Hesap güvenliği için e-posta değiştirilemez.</span>
                    </div>
                    <div>
                      <label className="block text-stone-700 font-bold mb-1">Telefon</label>
                      <input
                        type="tel"
                        required
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        placeholder="05XX XXX XX XX"
                        className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 font-mono focus:outline-hidden focus:ring-2 focus:ring-[#701238]"
                      />
                    </div>
                    <div>
                      <label className="block text-stone-700 font-bold mb-1">T.C. Kimlik No (Opsiyonel)</label>
                      <input
                        type="text"
                        maxLength={11}
                        value={editIdentityNumber}
                        onChange={(e) => setEditIdentityNumber(e.target.value.replace(/\D/g, ""))}
                        placeholder="11 haneli T.C. Kimlik No"
                        className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 font-mono focus:outline-hidden focus:ring-2 focus:ring-[#701238]"
                      />
                    </div>
                    <div>
                      <label className="block text-stone-700 font-bold mb-1">İl</label>
                      <input
                        type="text"
                        required
                        value={editCity}
                        onChange={(e) => setEditCity(e.target.value)}
                        placeholder="İl (Örn: Konya)"
                        className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#701238]"
                      />
                    </div>
                    <div>
                      <label className="block text-stone-700 font-bold mb-1">İlçe</label>
                      <input
                        type="text"
                        required
                        value={editDistrict}
                        onChange={(e) => setEditDistrict(e.target.value)}
                        placeholder="İlçe (Örn: Karatay)"
                        className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#701238]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-stone-700 font-bold mb-1">Açık Teslimat Adresi</label>
                      <textarea
                        required
                        rows={2}
                        value={editAddress}
                        onChange={(e) => setEditAddress(e.target.value)}
                        placeholder="Mahalle, Cadde/Sokak, Bina No, Daire No"
                        className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#701238]"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100">
                    <button
                      type="button"
                      onClick={handleCancelEdit}
                      disabled={isSaving}
                      className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold rounded-xl transition-all cursor-pointer"
                    >
                      Vazgeç
                    </button>
                    <button
                      type="submit"
                      disabled={isSaving}
                      className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#701238] hover:bg-[#590e2c] text-white text-xs font-bold rounded-xl transition-all shadow-xs cursor-pointer disabled:opacity-50"
                    >
                      {isSaving ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Kaydediliyor...</span>
                        </>
                      ) : (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Bilgileri Kaydet</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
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

                    {order.returnRequest && (
                      <div className="mt-2 p-3.5 bg-amber-50/70 border border-amber-200 rounded-2xl text-xs space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-stone-900 flex items-center gap-1.5">
                            <Truck className="w-3.5 h-3.5 text-[#701238]" />
                            <span>Kolay İade Kodu & Durum</span>
                          </span>
                          <span className={`px-2 py-0.5 rounded-full border text-[11px] font-bold ${(RETURN_STATUS_LABELS[order.returnRequest.status] || RETURN_STATUS_LABELS.requested).className}`}>
                            {(RETURN_STATUS_LABELS[order.returnRequest.status] || RETURN_STATUS_LABELS.requested).label}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-amber-200 rounded-xl px-3 py-2">
                          <div>
                            <span className="text-[10px] text-stone-500 block">Anlaşmalı Kargo İade Kodu</span>
                            <span className="font-mono font-bold text-sm text-[#701238]">
                              {order.returnRequest.returnCarrier}: {order.returnRequest.returnShippingCode}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopyReturnCode(order.orderNumber, order.returnRequest!.returnShippingCode)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-stone-100 hover:bg-stone-200 rounded-lg text-[11px] font-bold text-stone-800 cursor-pointer"
                          >
                            <Copy className="w-3 h-3" />
                            <span>{copiedCodeOrder === order.orderNumber ? "Kopyalandı" : "Kodu Kopyala"}</span>
                          </button>
                        </div>
                        <div className="text-[11px] text-stone-600 flex flex-wrap justify-between gap-2">
                          <span>Neden: <strong>{order.returnRequest.reason}</strong></span>
                          <span>Talep Tutarı: <strong>{order.returnRequest.requestedAmount} ₺</strong></span>
                        </div>
                      </div>
                    )}

                    {isEligibleForEasyReturn(order) && (
                      <div className="pt-2 border-t border-stone-100 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-stone-500">
                          6502 Sayılı Tüketici Kanunu kapsamında 14 gün cayma hakkı
                        </span>
                        <button
                          type="button"
                          onClick={() => openReturnModal(order)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-stone-900 hover:bg-[#701238] text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Kolay İade Talebi Oluştur</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </section>
          </>
        )}
      </main>

      {/* Easy Return Modal */}
      {returnTargetOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-stone-200">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <h3 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-[#d82b7d]" />
                <span>Kolay İade Talebi ({returnTargetOrder.orderNumber})</span>
              </h3>
              <button
                type="button"
                onClick={() => setReturnTargetOrder(null)}
                className="p-1 text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {returnError && (
              <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700">
                {returnError}
              </div>
            )}

            <form onSubmit={handleSubmitReturnRequest} className="space-y-4 text-xs">
              <div className="space-y-1.5">
                <label className="font-bold text-stone-700 block">İade Edilecek Ürünler</label>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {returnTargetOrder.items.map((item) => (
                    <label
                      key={item.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-stone-200 bg-stone-50 cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={returnItemIds.includes(item.id)}
                          onChange={() => toggleReturnItem(item.id)}
                          className="rounded text-[#701238]"
                        />
                        <span className="font-semibold text-stone-900">
                          {item.productTitle} ({item.size}/{item.color}) × {item.quantity}
                        </span>
                      </span>
                      <span className="font-bold text-stone-700">{item.subtotal} ₺</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="font-bold text-stone-700 block mb-1">İade Nedeni</label>
                <select
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900"
                >
                  {RETURN_REASONS.map((reason) => (
                    <option key={reason} value={reason}>
                      {reason}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-stone-700 block mb-1">Ek Açıklama (İsteğe Bağlı)</label>
                <textarea
                  rows={2}
                  value={returnNote}
                  onChange={(e) => setReturnNote(e.target.value)}
                  placeholder="Kısa not ekleyebilirsiniz..."
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setReturnTargetOrder(null)}
                  className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl font-bold cursor-pointer"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingReturn}
                  className="px-4 py-2 bg-[#701238] hover:bg-[#590e2c] text-white rounded-xl font-bold cursor-pointer disabled:opacity-50"
                >
                  {isSubmittingReturn ? "Oluşturuluyor..." : "Kargo İade Kodu Al"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* KVKK Beni Unut Modal */}
      {isDeleteModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-rose-200">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <h3 className="text-sm font-bold text-rose-700 flex items-center gap-2">
                <Trash2 className="w-4 h-4" />
                <span>KVKK Hesap Silme (Beni Unut)</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(false)}
                className="p-1 text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-stone-600 leading-relaxed">
              Hesabınızı sildiğinizde hesabınız, kayıtlı adresleriniz ve iletişim bilgileriniz kalıcı olarak anonimleştirilir. Geçmiş siparişlerinizin fatura ve teslimat bilgileri yalnızca yasal saklama süresi (10 yıl) boyunca, hesabınızdan ayrı ve telefon numaranız silinmiş olarak tutulur. Bu işlem geri alınamaz.
            </p>

            {deleteError && (
              <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700">
                {deleteError}
              </div>
            )}

            <form onSubmit={handleDeleteAccount} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-stone-700 block mb-1">Güvenlik Onayı İçin Mevcut Şifreniz</label>
                <input
                  type="password"
                  required
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setIsDeleteModalOpen(false)}
                  className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl font-bold cursor-pointer"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  disabled={isDeletingAccount}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold cursor-pointer disabled:opacity-50"
                >
                  {isDeletingAccount ? "Siliniyor..." : "Hesabımı Kalıcı Olarak Sil"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
