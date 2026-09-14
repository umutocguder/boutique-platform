/**
 * Created by 11hopem (11 Hopem Software Ltd. Şti.)
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11 Hopem Software Proprietary License.
 */

"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { 
  ArrowLeft, 
  ShoppingBag, 
  ShieldCheck, 
  CreditCard, 
  Building2, 
  Truck, 
  CheckCircle2, 
  Phone, 
  MapPin, 
  Lock,
  MessageCircle,
  Clock,
  Sparkles
} from "lucide-react";
import { useCart } from "@/context/cart-context";
import { PaymentMethod, Order } from "@/types";

export default function CheckoutPage() {
  const params = useParams();
  const router = useRouter();
  const slug = (params?.slug as string) || "misbetyy";

  const { items, totalPrice, shippingFee, clearCart } = useCart();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("Konya");
  const [district, setDistrict] = useState("Karatay");
  const [address, setAddress] = useState("");
  const [orderNote, setOrderNote] = useState("");

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("credit_card");

  // Card details state
  const [cardNumber, setCardNumber] = useState("");
  const [cardHolder, setCardHolder] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");

  const [agreementChecked, setAgreementChecked] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);

  const grandTotal = totalPrice + shippingFee;

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!fullName.trim() || !phone.trim() || !address.trim()) {
      alert("Lütfen zorunlu alanları (Ad Soyad, Telefon, Adres) doldurunuz.");
      return;
    }

    if (!agreementChecked) {
      alert("Lütfen mesafeli satış sözleşmesini onaylayınız.");
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        boutiqueId: "b_misbetyy",
        customerName: fullName,
        customerEmail: email,
        customerPhone: phone,
        shippingAddress: address,
        shippingCity: city,
        shippingDistrict: district,
        shippingPostalCode: "42000",
        notes: orderNote,
        paymentMethod,
        items,
        totalAmount: grandTotal,
        shippingFee,
        discountAmount: 0
      };

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = await res.json();

      if (res.ok && data.order) {
        setCompletedOrder(data.order);
        clearCart();
      } else {
        alert(data.error || "Sipariş oluşturulamadı. Lütfen tekrar deneyiniz.");
      }
    } catch (err) {
      console.error(err);
      alert("Sipariş işlenirken bir hata oluştu. Lütfen bağlantınızı kontrol ediniz.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // WhatsApp verification message generator
  const getWhatsAppConfirmationUrl = (order: Order) => {
    const text = `Merhaba Miss Betyy Butik! 👋\n\nWeb sitenizden ${order.orderNumber} numaralı siparişimi oluşturdum.\nToplam Tutar: ${order.totalAmount} ₺\nÖdeme Yöntemi: ${
      order.paymentMethod === "credit_card" ? "Kredi Kartı (Online)" :
      order.paymentMethod === "bank_transfer" ? "Havale / EFT" :
      order.paymentMethod === "cash_on_delivery" ? "Kapıda Ödeme" : "Shopier"
    }\n\nSipariş durumumu teyit etmek istiyorum.`;
    return `https://wa.me/905320532085?text=${encodeURIComponent(text)}`;
  };

  // SUCCESS SCREEN
  if (completedOrder) {
    return (
      <div className="min-h-screen bg-stone-50 text-stone-900 py-12 px-4">
        <div className="max-w-2xl mx-auto bg-white rounded-3xl p-8 border border-stone-200 shadow-xl text-center">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-9 h-9" />
          </div>

          <span className="text-xs font-bold uppercase tracking-widest text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
            Siparişiniz Başarıyla Alındı!
          </span>

          <h1 className="text-2xl sm:text-3xl font-bold font-serif text-stone-900 mt-3">
            Teşekkür Ederiz, {completedOrder.customerName}!
          </h1>

          <p className="text-xs sm:text-sm text-stone-600 mt-2">
            Siparişiniz Miss Betyy Butik Konya Karatay mağazamıza iletildi. Hazırlık sürecini buradan takip edebilirsiniz.
          </p>

          <div className="my-6 p-4 bg-stone-50 rounded-2xl border border-stone-200 inline-block text-left w-full">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
              <div>
                <span className="text-[11px] text-stone-500 font-medium block">Sipariş Numarası:</span>
                <span className="font-extrabold text-base text-stone-950 font-mono">
                  {completedOrder.orderNumber}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-stone-500 font-medium block">Ödeme & Tutar:</span>
                <span className="font-extrabold text-base text-emerald-700">
                  {completedOrder.totalAmount} ₺
                </span>
              </div>
              <div>
                <span className="text-[11px] text-stone-500 font-medium block">Durum:</span>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full">
                  <Clock className="w-3 h-3" /> Hazırlanıyor
                </span>
              </div>
            </div>

            {/* Order Items List */}
            <div className="mt-3 space-y-2">
              <span className="text-[11px] font-bold text-stone-700 uppercase tracking-wider block">
                Sipariş Edilen Ürünler:
              </span>
              {completedOrder.items.map((it) => (
                <div key={it.id} className="flex items-center justify-between text-xs py-1 border-b border-stone-100 last:border-0">
                  <div>
                    <span className="font-bold text-stone-900">{it.productTitle}</span>
                    <span className="text-stone-500 ml-2">({it.size} / {it.color})</span>
                  </div>
                  <span className="font-semibold text-stone-800">{it.quantity} x {it.unitPrice} ₺</span>
                </div>
              ))}
            </div>

            {/* Address */}
            <div className="mt-3 pt-3 border-t border-stone-200 text-xs text-stone-600">
              <strong className="text-stone-800">Teslimat Adresi:</strong> {completedOrder.shippingAddress}, {completedOrder.shippingDistrict} / {completedOrder.shippingCity}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <a
              href={getWhatsAppConfirmationUrl(completedOrder)}
              target="_blank"
              rel="noreferrer"
              className="w-full sm:w-auto px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-md transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp ile Butiğe Onay Bildir
            </a>

            <Link
              href={`/store/${slug}`}
              className="w-full sm:w-auto px-6 py-3 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors"
            >
              Alışverişe Devam Et
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // EMPTY CART CHECK
  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl p-8 max-w-md w-full text-center border border-stone-200 shadow-sm">
          <div className="w-14 h-14 rounded-full bg-stone-100 flex items-center justify-center mx-auto mb-3 text-stone-400">
            <ShoppingBag className="w-7 h-7 text-stone-600" />
          </div>
          <h2 className="text-xl font-bold text-stone-900">Sepetinizde Ürün Bulunmuyor</h2>
          <p className="text-xs text-stone-500 mt-1 mb-5">
            Sipariş vermek için lütfen vitrinden beğendiğiniz parçaları sepetinize ekleyin.
          </p>
          <Link
            href={`/store/${slug}`}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-stone-900 text-white text-xs font-bold rounded-xl hover:bg-stone-800 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Mağazaya Geri Dön
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 pb-20">
      {/* Top Header */}
      <header className="bg-white border-b border-stone-200 sticky top-0 z-30 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link
            href={`/store/${slug}`}
            className="flex items-center gap-2 text-xs font-bold text-stone-600 hover:text-stone-950 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Alışverişe Dön</span>
          </Link>

          <div className="text-center">
            <h1 className="font-serif font-bold text-base sm:text-lg text-stone-900">
              Miss Betyy Butik Güvenli Ödeme
            </h1>
          </div>

          <div className="flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
            <Lock className="w-3 h-3" />
            256-bit SSL Güvenli
          </div>
        </div>
      </header>

      {/* Main Checkout Container */}
      <main className="max-w-6xl mx-auto px-4 py-8">
        <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Column: Forms */}
          <div className="lg:col-span-7 space-y-6">
            {/* Step 1: Contact & Delivery */}
            <div className="bg-white rounded-3xl p-6 sm:p-7 border border-stone-200 shadow-sm space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-stone-100">
                <span className="w-6 h-6 rounded-full bg-stone-900 text-amber-400 text-xs font-bold flex items-center justify-center">
                  1
                </span>
                <h2 className="text-base font-bold text-stone-900">
                  Teslimat ve İletişim Bilgileri
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Ad Soyad <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Örn: Ayşe Yılmaz"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full text-xs p-3 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-stone-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Telefon Numarası <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="05XX XXX XX XX"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full text-xs p-3 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-stone-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    E-posta Adresi (İsteğe Bağlı)
                  </label>
                  <input
                    type="email"
                    placeholder="ornek@mail.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full text-xs p-3 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-stone-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Şehir</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full text-xs p-3 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-stone-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">İlçe</label>
                  <input
                    type="text"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full text-xs p-3 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-stone-900"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Açık Teslimat Adresi <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={3}
                    required
                    placeholder="Mahalle, cadde, sokak, bina ve daire numarası..."
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full text-xs p-3 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-stone-900"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Sipariş / Kurye Notu (İsteğe Bağlı)
                  </label>
                  <input
                    type="text"
                    placeholder="Örn: Zili çalmayın, kapıya bırakın..."
                    value={orderNote}
                    onChange={(e) => setOrderNote(e.target.value)}
                    className="w-full text-xs p-3 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-stone-900"
                  />
                </div>
              </div>
            </div>

            {/* Step 2: Payment Method */}
            <div className="bg-white rounded-3xl p-6 sm:p-7 border border-stone-200 shadow-sm space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-stone-100">
                <span className="w-6 h-6 rounded-full bg-stone-900 text-amber-400 text-xs font-bold flex items-center justify-center">
                  2
                </span>
                <h2 className="text-base font-bold text-stone-900">
                  Ödeme Yöntemini Seçin
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Credit Card Option */}
                <button
                  type="button"
                  onClick={() => setPaymentMethod("credit_card")}
                  className={`p-4 rounded-2xl border text-left transition-all flex items-start gap-3 ${
                    paymentMethod === "credit_card"
                      ? "border-stone-900 bg-stone-50 ring-1 ring-stone-900"
                      : "border-stone-200 hover:border-stone-300"
                  }`}
                >
                  <CreditCard className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-xs font-bold text-stone-900 block">Kredi / Banka Kartı</span>
                    <span className="text-[11px] text-stone-500">3D Secure ile anında güvenli ödeme</span>
                  </div>
                </button>

                {/* Bank Transfer / EFT */}
                <button
                  type="button"
                  onClick={() => setPaymentMethod("bank_transfer")}
                  className={`p-4 rounded-2xl border text-left transition-all flex items-start gap-3 ${
                    paymentMethod === "bank_transfer"
                      ? "border-stone-900 bg-stone-50 ring-1 ring-stone-900"
                      : "border-stone-200 hover:border-stone-300"
                  }`}
                >
                  <Building2 className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-xs font-bold text-stone-900 block">Havale / EFT</span>
                    <span className="text-[11px] text-stone-500">Banka hesap numaramıza transfer</span>
                  </div>
                </button>

                {/* Cash on Delivery */}
                <button
                  type="button"
                  onClick={() => setPaymentMethod("cash_on_delivery")}
                  className={`p-4 rounded-2xl border text-left transition-all flex items-start gap-3 ${
                    paymentMethod === "cash_on_delivery"
                      ? "border-stone-900 bg-stone-50 ring-1 ring-stone-900"
                      : "border-stone-200 hover:border-stone-300"
                  }`}
                >
                  <Truck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-xs font-bold text-stone-900 block">Kapıda Ödeme</span>
                    <span className="text-[11px] text-stone-500">Kargo tesliminde nakit veya kartla</span>
                  </div>
                </button>

                {/* Shopier Direct Option */}
                <button
                  type="button"
                  onClick={() => setPaymentMethod("shopier")}
                  className={`p-4 rounded-2xl border text-left transition-all flex items-start gap-3 ${
                    paymentMethod === "shopier"
                      ? "border-stone-900 bg-stone-50 ring-1 ring-stone-900"
                      : "border-stone-200 hover:border-stone-300"
                  }`}
                >
                  <ShoppingBag className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-xs font-bold text-stone-900 block">Shopier ile Öde</span>
                    <span className="text-[11px] text-stone-500">Resmi Shopier mağazamız üzerinden</span>
                  </div>
                </button>
              </div>

              {/* Sub-form depending on payment method */}
              {paymentMethod === "credit_card" && (
                <div className="p-4 bg-stone-50 rounded-2xl border border-stone-200 space-y-3 mt-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-stone-800">Kart Bilgileri</span>
                    <span className="text-[10px] text-stone-500 flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                      3D Secure Korumalı
                    </span>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-stone-600 mb-1">Kart Sahibi Ad Soyad</label>
                    <input
                      type="text"
                      placeholder="Kart üzerindeki isim"
                      value={cardHolder}
                      onChange={(e) => setCardHolder(e.target.value)}
                      className="w-full text-xs p-2.5 rounded-xl border border-stone-200 bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-stone-600 mb-1">Kart Numarası</label>
                    <input
                      type="text"
                      maxLength={19}
                      placeholder="XXXX XXXX XXXX XXXX"
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value)}
                      className="w-full text-xs p-2.5 rounded-xl border border-stone-200 bg-white font-mono"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-stone-600 mb-1">Son Kullanma (AA/YY)</label>
                      <input
                        type="text"
                        maxLength={5}
                        placeholder="MM/YY"
                        value={cardExpiry}
                        onChange={(e) => setCardExpiry(e.target.value)}
                        className="w-full text-xs p-2.5 rounded-xl border border-stone-200 bg-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-stone-600 mb-1">Güvenlik Kodu (CVV)</label>
                      <input
                        type="password"
                        maxLength={4}
                        placeholder="CVV"
                        value={cardCvv}
                        onChange={(e) => setCardCvv(e.target.value)}
                        className="w-full text-xs p-2.5 rounded-xl border border-stone-200 bg-white font-mono"
                      />
                    </div>
                  </div>
                </div>
              )}

              {paymentMethod === "bank_transfer" && (
                <div className="p-4 bg-amber-50/70 rounded-2xl border border-amber-200/80 text-xs text-amber-950 space-y-2 mt-4">
                  <p className="font-bold">Banka Hesap Bilgilerimiz:</p>
                  <p><strong>Banka:</strong> Garanti BBVA</p>
                  <p><strong>Alıcı:</strong> Miss Betyy Butik</p>
                  <p><strong>IBAN:</strong> <span className="font-mono font-bold">TR42 0006 2000 0001 2345 6789 01</span></p>
                  <p className="text-[11px] text-amber-800 pt-1">
                    * Lütfen transfer açıklamasına sipariş sonrasında alacağınız <strong>Sipariş Kodunu</strong> yazınız.
                  </p>
                </div>
              )}

              {paymentMethod === "cash_on_delivery" && (
                <div className="p-4 bg-emerald-50/70 rounded-2xl border border-emerald-200/80 text-xs text-emerald-950 space-y-1 mt-4">
                  <p className="font-bold">Kapıda Ödeme Şartları:</p>
                  <p>Paketiniz kapınıza geldiğinde nakit veya kredi kartınızla kargo kuryesine ödeme yapabilirsiniz.</p>
                </div>
              )}

              {paymentMethod === "shopier" && (
                <div className="p-4 bg-pink-50/70 rounded-2xl border border-pink-200/80 text-xs text-pink-950 space-y-1 mt-4">
                  <p className="font-bold">Shopier Entegrasyonu:</p>
                  <p>Siparişinizi tamamladıktan sonra resmi Shopier mağazamıza güvenle yönlendirileceksiniz.</p>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Order Summary */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white rounded-3xl p-6 border border-stone-200 shadow-sm space-y-4 sticky top-24">
              <h3 className="text-base font-bold text-stone-900 pb-3 border-b border-stone-100 flex items-center justify-between">
                <span>Sipariş Özeti</span>
                <span className="text-xs font-normal text-stone-500">{items.length} çeşit ürün</span>
              </h3>

              {/* Items */}
              <div className="max-h-60 overflow-y-auto space-y-3 pr-1">
                {items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between text-xs py-1 border-b border-stone-100 last:border-0">
                    <div className="flex-1 pr-2">
                      <p className="font-bold text-stone-900 truncate">{item.title}</p>
                      <p className="text-[11px] text-stone-500">
                        Beden: {item.size} • Renk: {item.color} • {item.quantity} adet
                      </p>
                    </div>
                    <span className="font-bold text-stone-900 shrink-0">
                      {item.price * item.quantity} ₺
                    </span>
                  </div>
                ))}
              </div>

              {/* Pricing Breakdown */}
              <div className="space-y-2 pt-3 border-t border-stone-200 text-xs">
                <div className="flex justify-between text-stone-600">
                  <span>Ara Toplam:</span>
                  <span className="font-semibold text-stone-900">{totalPrice} ₺</span>
                </div>
                <div className="flex justify-between text-stone-600">
                  <span>Kargo Ücreti:</span>
                  <span className="font-semibold text-stone-900">
                    {shippingFee === 0 ? (
                      <span className="text-emerald-700 font-bold">Ücretsiz Kargo</span>
                    ) : (
                      `${shippingFee} ₺`
                    )}
                  </span>
                </div>
                <div className="flex justify-between text-base font-extrabold text-stone-950 pt-2 border-t border-stone-200">
                  <span>Toplam Tutar:</span>
                  <span className="text-xl text-stone-950">{grandTotal} ₺</span>
                </div>
              </div>

              {/* Agreement */}
              <div className="pt-2">
                <label className="flex items-start gap-2 text-[11px] text-stone-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreementChecked}
                    onChange={(e) => setAgreementChecked(e.target.checked)}
                    className="mt-0.5 rounded text-stone-900 focus:ring-stone-900"
                  />
                  <span>
                    <strong>Mesafeli Satış Sözleşmesi</strong> ve <strong>Ön Bilgilendirme Koşullarını</strong> okudum, kabul ediyorum.
                  </span>
                </label>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3.5 bg-stone-950 hover:bg-stone-800 disabled:bg-stone-400 text-white rounded-xl text-xs font-bold shadow-lg transition-all flex items-center justify-center gap-2"
              >
                {isSubmitting ? (
                  <span>Siparişiniz İşleniyor...</span>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <span>Siparişi Güvenle Tamamla ({grandTotal} ₺)</span>
                  </>
                )}
              </button>

              <div className="text-[10px] text-stone-400 text-center space-y-1 pt-1">
                <p>Miss Betyy Butik • Sarıyakup Karaman Cd. Karatay / Konya</p>
                <p>Sorularınız için: 0532 053 20 85</p>
              </div>
            </div>
          </div>
        </form>
      </main>
    </div>
  );
}
