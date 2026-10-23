/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { 
  ShieldCheck, 
  ArrowLeft, 
  ShoppingBag, 
  Truck, 
  Lock, 
  CreditCard, 
  CheckCircle2, 
  User, 
  Phone, 
  Mail, 
  MapPin, 
  FileText,
  AlertCircle
} from "lucide-react";
import { useCart } from "@/context/cart-context";
import { useCustomerAuth } from "@/context/customer-auth-context";
import { sanitizeInput } from "@/lib/security";
import ThreeDSecureModal from "@/components/three-d-secure-modal";

export default function CheckoutPage() {
  const { items, totalPrice, shippingFee, clearCart } = useCart();
  const { customer, isAuthenticated, openAuthModal, saveAddress } = useCustomerAuth();
  const grandTotal = totalPrice + shippingFee;

  // Checkout form state
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("Konya");
  const [district, setDistrict] = useState("Karatay");
  const [address, setAddress] = useState("");
  const [orderNote, setOrderNote] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(true);
  const [authMode, setAuthMode] = useState<"guest" | "member">("guest");
  
  // Submission & status
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [orderSuccess, setOrderSuccess] = useState<any>(null);

  // 3D Secure State
  const [is3DModalOpen, setIs3DModalOpen] = useState(false);
  const [pendingOrderPayload, setPendingOrderPayload] = useState<any>(null);
  const [tempOrderNumber, setTempOrderNumber] = useState("");

  // Auto-fill from logged in customer
  useEffect(() => {
    if (customer) {
      if (customer.fullName) setFullName(customer.fullName);
      if (customer.phone) setPhone(customer.phone);
      if (customer.email) setEmail(customer.email);
      if (customer.savedAddresses && customer.savedAddresses.length > 0) {
        const last = customer.savedAddresses[0];
        if (last.city) setCity(last.city);
        if (last.district) setDistrict(last.district);
        if (last.address) setAddress(last.address);
      }
      return;
    }

    try {
      const savedUser = localStorage.getItem("misbetyy_customer");
      if (savedUser) {
        const parsed = JSON.parse(savedUser);
        if (parsed.fullName) setFullName(parsed.fullName);
        if (parsed.phone) setPhone(parsed.phone);
        if (parsed.email) setEmail(parsed.email);
        if (parsed.city) setCity(parsed.city);
        if (parsed.district) setDistrict(parsed.district);
        if (parsed.address) setAddress(parsed.address);
      }
    } catch {}
  }, [customer]);

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");

    if (!fullName.trim() || !phone.trim() || !address.trim()) {
      setErrorMessage("Lütfen Ad Soyad, Telefon ve Teslimat Adresi alanlarını eksiksiz doldurunuz.");
      return;
    }

    if (!termsAccepted) {
      setErrorMessage("Lütfen Mesafeli Satış Sözleşmesi ve Ön Bilgilendirme Formunu onaylayınız.");
      return;
    }

    if (items.length === 0) {
      setErrorMessage("Sepetinizde ürün bulunmamaktadır.");
      return;
    }

    setIsSubmitting(true);

    try {
      const customerData = {
        fullName: sanitizeInput(fullName),
        phone: sanitizeInput(phone),
        email: sanitizeInput(email),
        city: sanitizeInput(city),
        district: sanitizeInput(district),
        address: sanitizeInput(address),
      };
      try {
        localStorage.setItem("misbetyy_customer", JSON.stringify(customerData));
      } catch {}

      // Prepare payload and trigger 3D Secure Verification Gateway
      const payload = {
        boutiqueId: "b_misbetyy",
        customerName: customerData.fullName,
        customerEmail: customerData.email,
        customerPhone: customerData.phone,
        shippingAddress: customerData.address,
        shippingCity: customerData.city,
        shippingDistrict: customerData.district,
        notes: sanitizeInput(orderNote),
        paymentMethod: "credit_card",
        items: items.map(item => ({
          productId: item.productId,
          title: item.title,
          size: item.size,
          color: item.color,
          price: item.price,
          quantity: item.quantity,
        })),
        totalAmount: grandTotal,
        shippingFee: shippingFee,
        discountAmount: 0
      };

      const randOrderNo = `MB-2026-${Math.floor(1000 + Math.random() * 9000)}`;
      setTempOrderNumber(randOrderNo);
      setPendingOrderPayload(payload);
      setIs3DModalOpen(true);
    } catch (err: any) {
      setErrorMessage(err.message || "Ödeme başlatılırken bir bağlantı hatası oluştu. Lütfen tekrar deneyiniz.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Called when 3D Secure bank OTP is verified
  const handle3DSuccess = async () => {
    if (!pendingOrderPayload) return;
    setIsSubmitting(true);
    setIs3DModalOpen(false);

    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(pendingOrderPayload)
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Sipariş işlenirken bir hata oluştu.");
      }

      setOrderSuccess(data.order);
      if (customer && saveAddress) {
        saveAddress({
          fullName,
          phone,
          email,
          city,
          district,
          address,
          orderNote,
        });
      }
      clearCart();
    } catch (err: any) {
      setErrorMessage(err.message || "Sipariş kaydedilirken bir hata oluştu.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // SUCCESS STATE
  if (orderSuccess) {
    return (
      <div className="min-h-screen bg-stone-50 text-stone-900 py-12 px-4 sm:px-6">
        <div className="max-w-xl mx-auto bg-white rounded-3xl p-8 border border-stone-200 shadow-xl text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center">
            <CheckCircle2 className="w-10 h-10" />
          </div>

          <div>
            <span className="text-xs font-bold text-[#d82b7d] uppercase tracking-widest">Siparişiniz Alındı</span>
            <h1 className="text-2xl font-bold font-serif text-stone-900 mt-1">Teşekkür Ederiz!</h1>
            <p className="text-sm text-stone-600 mt-2">
              Sipariş Numaranız: <strong className="text-stone-950 font-mono text-base">{orderSuccess.orderNumber}</strong>
            </p>
          </div>

          <div className="bg-stone-50 rounded-2xl p-4 text-left border border-stone-200 text-xs space-y-2">
            <div className="flex justify-between">
              <span className="text-stone-500">Müşteri:</span>
              <span className="font-bold text-stone-900">{orderSuccess.customerName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500">Telefon:</span>
              <span className="font-bold text-stone-900">{orderSuccess.customerPhone}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500">Teslimat Adresi:</span>
              <span className="font-medium text-stone-800 text-right max-w-xs">{orderSuccess.shippingAddress}, {orderSuccess.shippingDistrict}/{orderSuccess.shippingCity}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-stone-200 text-sm font-extrabold text-[#d82b7d]">
              <span>Toplam Tutar:</span>
              <span>{orderSuccess.totalAmount} ₺</span>
            </div>
          </div>

          <p className="text-xs text-stone-500">
            Siparişiniz mağazamız tarafından özenle hazırlanıp kargoya teslim edilecektir. Bilgiler WhatsApp hattımız üzerinden de teyit edilmektedir.
          </p>

          <div className="pt-2">
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#d82b7d] hover:bg-[#c2256b] text-white text-xs font-bold rounded-xl shadow-md transition-all"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Alışverişe Devam Et</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // EMPTY CART STATE
  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-stone-50 text-stone-900 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-stone-200 shadow-xl text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-pink-100 text-[#d82b7d] mx-auto flex items-center justify-center">
            <ShoppingBag className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold font-serif text-stone-900">Alışveriş Sepetiniz Boş</h2>
          <p className="text-xs text-stone-500">
            Sipariş verebilmek için vitrinden beğendiğiniz parçaları sepetinize ekleyiniz.
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#d82b7d] text-white text-xs font-bold rounded-xl shadow-xs hover:bg-[#c2256b] transition-all"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Koleksiyonu İncele</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-6 border-b border-stone-200">
          <Link href="/" className="flex items-center gap-1.5 text-stone-600 hover:text-[#d82b7d] text-xs font-bold transition-colors">
            <ArrowLeft className="w-4 h-4" />
            <span>Mağazaya Dön</span>
          </Link>

          <div className="text-center">
            <h1 className="text-xl font-serif font-black text-stone-900 tracking-tight">
              miss betyy <span className="text-[10px] bg-pink-100 text-[#d82b7d] px-1.5 py-0.5 rounded font-sans">GÜVENLİ ÖDEME</span>
            </h1>
          </div>

          <div className="flex items-center gap-1.5 text-emerald-700 text-xs font-semibold">
            <ShieldCheck className="w-4 h-4" />
            <span className="hidden sm:inline">256-Bit SSL Koruma</span>
          </div>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div className="mt-4 p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mt-6">
          {/* Left Form: Customer Details */}
          <div className="lg:col-span-7 space-y-6">
            {/* Guest / Member toggle */}
            <div className="bg-white rounded-3xl p-6 border border-stone-200/80 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                  <User className="w-4 h-4 text-[#d82b7d]" />
                  <span>İletişim & Teslimat Bilgileri</span>
                </h2>

                <div className="flex items-center gap-2 text-xs">
                  {isAuthenticated && customer ? (
                    <div className="flex items-center gap-1.5 text-xs text-stone-700 bg-pink-50 border border-pink-200 px-3 py-1 rounded-full font-bold">
                      <span className="text-[#d82b7d]">Üye: {customer.fullName}</span>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setAuthMode("guest")}
                        className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                          authMode === "guest"
                            ? "bg-[#d82b7d] text-white shadow-xs"
                            : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                        }`}
                      >
                        Hızlı Sipariş (Misafir)
                      </button>
                      <button
                        type="button"
                        onClick={openAuthModal}
                        className="px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer bg-stone-900 text-white hover:bg-stone-800"
                      >
                        Giriş Yap / Üye Ol
                      </button>
                    </>
                  )}
                </div>
              </div>

              {authMode === "member" && (
                <div className="bg-pink-50/60 border border-pink-200 rounded-2xl p-3 text-xs text-pink-900">
                  Kayıtlı telefonunuza tek kullanımlık SMS onay kodu ile hızlıca giriş yapabilirsiniz.
                </div>
              )}

              <form onSubmit={handleSubmitOrder} id="checkout-form" className="space-y-4 pt-2">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Ad Soyad *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Örn: Ayşe Yılmaz"
                    className="w-full px-3.5 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-xl outline-none focus:border-[#d82b7d] focus:bg-white transition-all text-stone-900"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1 flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-stone-400" />
                      <span>Telefon Numarası *</span>
                    </label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="05XX XXX XX XX"
                      className="w-full px-3.5 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-xl outline-none focus:border-[#d82b7d] focus:bg-white transition-all text-stone-900 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1 flex items-center gap-1">
                      <Mail className="w-3.5 h-3.5 text-stone-400" />
                      <span>E-posta Adresi (İsteğe Bağlı)</span>
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="adiniz@example.com"
                      className="w-full px-3.5 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-xl outline-none focus:border-[#d82b7d] focus:bg-white transition-all text-stone-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      İl *
                    </label>
                    <input
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-xl outline-none focus:border-[#d82b7d] focus:bg-white transition-all text-stone-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      İlçe *
                    </label>
                    <input
                      type="text"
                      required
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-xl outline-none focus:border-[#d82b7d] focus:bg-white transition-all text-stone-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-stone-400" />
                    <span>Açık Teslimat Adresi *</span>
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Mahalle, Cadde/Sokak, Bina No, Daire No"
                    className="w-full px-3.5 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-xl outline-none focus:border-[#d82b7d] focus:bg-white transition-all text-stone-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1 flex items-center gap-1">
                    <FileText className="w-3.5 h-3.5 text-stone-400" />
                    <span>Sipariş Notu (İsteğe Bağlı)</span>
                  </label>
                  <input
                    type="text"
                    value={orderNote}
                    onChange={(e) => setOrderNote(e.target.value)}
                    placeholder="Kargo görevlisine not, hediye paketi isteği vb."
                    className="w-full px-3.5 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-xl outline-none focus:border-[#d82b7d] focus:bg-white transition-all text-stone-900"
                  />
                </div>

                {/* Legal compliance checkboxes */}
                <div className="pt-2">
                  <label className="flex items-start gap-2.5 cursor-pointer text-xs text-stone-600">
                    <input
                      type="checkbox"
                      checked={termsAccepted}
                      onChange={(e) => setTermsAccepted(e.target.checked)}
                      className="mt-0.5 rounded text-[#d82b7d] focus:ring-[#d82b7d]"
                    />
                    <span>
                      <strong className="underline text-stone-800">Ön Bilgilendirme Formu</strong> ve{" "}
                      <strong className="underline text-stone-800">Mesafeli Satış Sözleşmesi</strong>'ni okudum, kabul ediyorum.
                    </span>
                  </label>
                </div>
              </form>
            </div>

            {/* Payment Info Note */}
            <div className="bg-white rounded-3xl p-5 border border-stone-200/80 shadow-xs flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                <CreditCard className="w-4 h-4" />
              </div>
              <div className="text-xs text-stone-600 leading-relaxed">
                <h3 className="font-bold text-stone-900">TCMB / BDDK Lisanslı Sanal POS Güvencesi</h3>
                <p className="mt-0.5">
                  Kart bilgileriniz sitemizde <strong>asla saklanmaz</strong>. Ödeme butonuna bastığınızda lisanslı 3D Secure banka onay ekranı üzerinden işleminiz güvenle tamamlanır.
                </p>
              </div>
            </div>
          </div>

          {/* Right Summary: Cart Items & Pay Button */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white rounded-3xl p-6 border border-stone-200/80 shadow-xs space-y-4 sticky top-6">
              <h2 className="text-sm font-bold text-stone-900 flex items-center justify-between pb-3 border-b border-stone-100">
                <span>Sipariş Özeti</span>
                <span className="text-xs text-stone-500 font-normal">{items.length} çeşit ürün</span>
              </h2>

              {/* Items List */}
              <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                {items.map((item) => (
                  <div key={item.id} className="flex items-center gap-3 text-xs">
                    <div className="w-12 h-14 bg-stone-100 rounded-lg overflow-hidden shrink-0 border border-stone-200 flex items-center justify-center">
                      {item.imageUrl ? (
                        <img src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
                      ) : (
                        <ShoppingBag className="w-5 h-5 opacity-30 text-stone-600" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-bold text-stone-900 truncate">{item.title}</h4>
                      <div className="text-[11px] text-stone-500">
                        {item.size} • {item.color} • {item.quantity} adet
                      </div>
                    </div>
                    <span className="font-extrabold text-stone-950">
                      {item.price * item.quantity} ₺
                    </span>
                  </div>
                ))}
              </div>

              {/* Totals */}
              <div className="pt-3 border-t border-stone-100 space-y-2 text-xs">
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
                <div className="flex justify-between text-base font-extrabold text-stone-950 pt-2 border-t border-stone-200">
                  <span>Genel Toplam:</span>
                  <span className="text-xl text-[#d82b7d]">{grandTotal} ₺</span>
                </div>
              </div>

              {/* Pay Action Button */}
              <button
                type="submit"
                form="checkout-form"
                disabled={isSubmitting}
                className="w-full py-3.5 bg-[#d82b7d] hover:bg-[#c2256b] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? (
                  <span>Sipariş Hazırlanıyor...</span>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>Güvenli Ödeme Yap ({grandTotal} ₺)</span>
                  </>
                )}
              </button>

              <div className="text-[10px] text-stone-400 text-center flex items-center justify-center gap-1">
                <Lock className="w-3 h-3" />
                <span>256-Bit SSL sertifikası ile korunan güvenli alışveriş</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bank 3D Secure Simulation Gateway */}
      <ThreeDSecureModal
        isOpen={is3DModalOpen}
        onClose={() => setIs3DModalOpen(false)}
        onSuccess={handle3DSuccess}
        orderNumber={tempOrderNumber}
        totalAmount={grandTotal}
        phone={phone}
      />
    </div>
  );
}
