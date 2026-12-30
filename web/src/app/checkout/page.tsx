/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ShieldCheck,
  ArrowLeft,
  ShoppingBag,
  Lock,
  CheckCircle2,
  User,
  Phone,
  Mail,
  MapPin,
  FileText,
  AlertCircle,
  Building,
  Tag,
  X,
} from "lucide-react";
import { useCart } from "@/context/cart-context";
import { useCustomerAuth } from "@/context/customer-auth-context";
import { sanitizeInput } from "@/lib/security";
import { toOptimizedImageUrl } from "@/lib/image-url";
import ThreeDSecureModal from "@/components/three-d-secure-modal";
import { PaytrCheckoutModal } from "@/components/paytr-checkout-modal";
import LegalModal, { LegalModalType } from "@/components/legal-modal";

function CheckoutContent() {
  const searchParams = useSearchParams();
  const { items, totalPrice, shippingFee, clearCart, isShippingLoaded } = useCart();
  const { customer, isAuthenticated, openAuthModal, saveAddress } = useCustomerAuth();

  // Coupon State
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    description?: string;
    discountAmount: number;
    shippingFee: number;
    totalAmount: number;
  } | null>(null);
  const [couponError, setCouponError] = useState("");
  const [isValidatingCoupon, setIsValidatingCoupon] = useState(false);

  const effectiveShippingFee = appliedCoupon ? appliedCoupon.shippingFee : shippingFee;
  const couponDiscount = appliedCoupon ? appliedCoupon.discountAmount : 0;
  const grandTotal = Math.round((appliedCoupon ? appliedCoupon.totalAmount : totalPrice + shippingFee) * 100) / 100;
  const [paytrTotalAmount, setPaytrTotalAmount] = useState<number | null>(null);

  // A coupon total was computed for the cart it was validated against, so any cart change drops it.
  useEffect(() => {
    setAppliedCoupon(null);
  }, [items]);

  // Form Fields
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [identityNumber, setIdentityNumber] = useState("");
  const [city, setCity] = useState("Konya");
  const [district, setDistrict] = useState("Karatay");
  const [address, setAddress] = useState("");
  const [orderNote, setOrderNote] = useState("");
  // Unchecked by default: consent must be an explicit act, not a pre-ticked box.
  const [termsAccepted, setTermsAccepted] = useState(false);

  // Separate Billing Address
  const [sameBillingAddress, setSameBillingAddress] = useState(true);
  const [billingContactName, setBillingContactName] = useState("");
  const [billingCity, setBillingCity] = useState("Konya");
  const [billingDistrict, setBillingDistrict] = useState("Karatay");
  const [billingAddress, setBillingAddress] = useState("");

  // UI States
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [orderSuccess, setOrderSuccess] = useState<any>(null);

  // Modals
  const [is3DModalOpen, setIs3DModalOpen] = useState(false);
  const [pendingOrderPayload, setPendingOrderPayload] = useState<any>(null);
  const [tempOrderNumber, setTempOrderNumber] = useState("");

  const [legalModalType, setLegalModalType] = useState<LegalModalType>(null);

  // PayTR iFrame Modal
  const [isPaytrModalOpen, setIsPaytrModalOpen] = useState(false);
  const [paytrToken, setPaytrToken] = useState("");
  const [paytrIframeUrl, setPaytrIframeUrl] = useState("");
  const [activeCheckoutTicket, setActiveCheckoutTicket] = useState("");

  const handleCancelPaytrModal = () => {
    setIsPaytrModalOpen(false);
    if (activeCheckoutTicket) {
      fetch("/api/payment/token", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ checkoutTicket: activeCheckoutTicket }),
        keepalive: true,
      }).catch(() => {});
      setActiveCheckoutTicket("");
    }
  };

  // Handle Return from PayTR merchant_ok_url / merchant_fail_url (verified against D1)
  useEffect(() => {
    const callbackOrderNo = searchParams.get("orderNumber");
    const callbackPaymentStatus = searchParams.get("paymentStatus");
    const callbackError = searchParams.get("error");

    if ((callbackPaymentStatus === "paid" || callbackPaymentStatus === "failed") && typeof window !== "undefined" && window.top && window.top !== window.self) {
      try {
        window.top.location.replace(window.location.href);
        return;
      } catch {}
    }

    if (callbackPaymentStatus === "paid" && callbackOrderNo) {
      let cancelled = false;
      setIsPaytrModalOpen(false);
      setIsSubmitting(true);

      (async () => {
        for (let attempt = 0; attempt < 5; attempt++) {
          if (cancelled) return;
          try {
            const res = await fetch(
              `/api/orders?verifyOrderNumber=${encodeURIComponent(callbackOrderNo)}`,
              { cache: "no-store" }
            );
            if (res.ok) {
              const data = await res.json();
              if (data.paymentStatus === "paid") {
                if (cancelled) return;
                let savedReceipt: {
                  orderNumber?: string;
                  customerName?: string;
                  customerPhone?: string;
                  shippingAddress?: string;
                  totalAmount?: number;
                } | null = null;
                try {
                  const rawReceipt = sessionStorage.getItem("mb_last_checkout_receipt");
                  if (rawReceipt) {
                    const parsed = JSON.parse(rawReceipt);
                    if (parsed && parsed.orderNumber === (data.orderNumber || callbackOrderNo)) {
                      savedReceipt = parsed;
                    }
                  }
                  sessionStorage.removeItem("mb_last_checkout_receipt");
                  sessionStorage.removeItem("mb_checkout_draft");
                } catch {}

                setOrderSuccess({
                  orderNumber: data.orderNumber || callbackOrderNo,
                  customerName: savedReceipt?.customerName || fullName || "Değerli Müşterimiz",
                  customerPhone: savedReceipt?.customerPhone || phone || "",
                  shippingAddress: savedReceipt?.shippingAddress || address || "Teslimat Adresi",
                  totalAmount:
                    typeof data.totalAmount === "number"
                      ? data.totalAmount
                      : typeof savedReceipt?.totalAmount === "number"
                        ? savedReceipt.totalAmount
                        : grandTotal,
                  paymentStatus: "paid",
                });
                clearCart();
                setIsSubmitting(false);
                return;
              }
              if (data.paymentStatus === "failed") {
                if (cancelled) return;
                setErrorMessage("Ödeme banka tarafından onaylanmadı. Lütfen tekrar deneyiniz.");
                setIsSubmitting(false);
                return;
              }
            }
          } catch {
            // Retry shortly while async PayTR webhook settles
          }
          await new Promise((r) => setTimeout(r, 1200));
        }

        if (!cancelled) {
          setErrorMessage(
            `Sipariş (${callbackOrderNo}) için ödeme onayı banka tarafından henüz doğrulanmadı. Siparişlerim sayfasından durumu kontrol edebilirsiniz.`
          );
          setIsSubmitting(false);
        }
      })();

      return () => {
        cancelled = true;
      };
    } else if (callbackPaymentStatus === "failed") {
      setIsPaytrModalOpen(false);
      // Restore non-sensitive draft form fields so failed PayTR top-frame redirect does not wipe guest entry.
      try {
        const rawDraft = sessionStorage.getItem("mb_checkout_draft");
        if (rawDraft) {
          const draft = JSON.parse(rawDraft);
          if (typeof draft.fullName === "string" && draft.fullName) setFullName(draft.fullName);
          if (typeof draft.phone === "string" && draft.phone) setPhone(draft.phone);
          if (typeof draft.email === "string" && draft.email) setEmail(draft.email);
          if (typeof draft.city === "string" && draft.city) setCity(draft.city);
          if (typeof draft.district === "string" && draft.district) setDistrict(draft.district);
          if (typeof draft.address === "string" && draft.address) setAddress(draft.address);
          if (typeof draft.orderNote === "string") setOrderNote(draft.orderNote);
          if (draft.appliedCoupon) setAppliedCoupon(draft.appliedCoupon);
        }
      } catch {}
      let decodedCallbackError = "";
      if (callbackError) {
        try {
          decodedCallbackError = decodeURIComponent(callbackError);
        } catch {
          decodedCallbackError = callbackError;
        }
      }
      setErrorMessage(
        decodedCallbackError ||
          "PayTR üzerinden ödeme işleminiz onaylanamadı veya iptal edildi. Lütfen bilgilerinizi kontrol ederek tekrar deneyiniz."
      );
    }
  }, [searchParams]);

  useEffect(() => {
    if (customer) {
      if (customer.fullName) setFullName(customer.fullName);
      if (customer.email) setEmail(customer.email);
      if (customer.phone) setPhone(customer.phone);
      if (customer.savedAddresses && customer.savedAddresses.length > 0) {
        const last = customer.savedAddresses[0];
        if (last.phone) setPhone(last.phone);
        // The account API returns a masked TCKN; a masked value is not prefilled because the order needs the real one.
        if (last.identityNumber && !last.identityNumber.includes("*")) setIdentityNumber(last.identityNumber);
        if (last.city) setCity(last.city);
        if (last.district) setDistrict(last.district);
        if (last.address) setAddress(last.address);
      }
    }
  }, [customer]);

  const handleApplyCoupon = async () => {
    const trimmed = couponInput.trim().toUpperCase();
    if (!trimmed) {
      setCouponError("Lütfen bir kupon kodu giriniz.");
      return;
    }
    setCouponError("");
    setIsValidatingCoupon(true);
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((item) => ({
            productId: item.productId,
            title: item.title,
            size: item.size,
            color: item.color,
            price: item.price,
            quantity: item.quantity,
          })),
          couponCode: trimmed,
          email,
          phone,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.valid) {
        setAppliedCoupon(null);
        setCouponError(data.error || "Kupon kodu geçersiz.");
        return;
      }
      setAppliedCoupon({
        code: data.couponCode || trimmed,
        description: data.description,
        discountAmount: data.discountAmount,
        shippingFee: data.shippingFee,
        totalAmount: data.totalAmount,
      });
      setCouponInput(data.couponCode || trimmed);
    } catch {
      setCouponError("Kupon doğrulanırken bağlantı hatası oluştu.");
    } finally {
      setIsValidatingCoupon(false);
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");

    const cleanPhone = phone.trim();
    const cleanEmail = email.trim();
    if (!fullName.trim() || !cleanPhone || !cleanEmail || !address.trim()) {
      setErrorMessage("Lütfen Ad Soyad, Telefon Numarası, E-posta Adresi ve Teslimat Adresi alanlarını eksiksiz doldurunuz.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMessage("Lütfen sipariş bilgilendirmesi için geçerli bir e-posta adresi giriniz.");
      return;
    }

    if (!/^[0-9+\s()-]{10,20}$/.test(cleanPhone)) {
      setErrorMessage("Lütfen sipariş ve kargo bilgilendirmesi için geçerli bir telefon numarası giriniz (Örn: 0532 000 00 00).");
      return;
    }

    if (!sameBillingAddress && (!billingContactName.trim() || !billingAddress.trim())) {
      setErrorMessage("Fatura adresi alanlarını eksiksiz doldurunuz veya 'Fatura adresim teslimat adresim ile aynıdır' seçeneğini işaretleyiniz.");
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
        phone: sanitizeInput(cleanPhone),
        email: sanitizeInput(email),
        identityNumber: sanitizeInput(identityNumber),
        city: sanitizeInput(city),
        district: sanitizeInput(district),
        address: sanitizeInput(address),
      };

      const cartItemsPayload = items.map((item) => ({
        productId: item.productId,
        title: item.title,
        size: item.size,
        color: item.color,
        price: item.price,
        quantity: item.quantity,
      }));

      const billingPayload = sameBillingAddress
        ? {
            contactName: customerData.fullName,
            city: customerData.city,
            district: customerData.district,
            address: customerData.address,
          }
        : {
            contactName: sanitizeInput(billingContactName),
            city: sanitizeInput(billingCity),
            district: sanitizeInput(billingDistrict),
            address: sanitizeInput(billingAddress),
          };

      // 1. Initiate PayTR Payment Session (Server-side price verification + PayTR iFrame get-token)
      const tokenRes = await fetch("/api/payment/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: customerData.email,
          fullName: customerData.fullName,
          phone: customerData.phone,
          identityNumber: customerData.identityNumber,
          address: customerData.address,
          city: customerData.city,
          district: customerData.district,
          billingAddress: billingPayload,
          couponCode: appliedCoupon?.code,
          items: cartItemsPayload,
        }),
      });

      const tokenData = await tokenRes.json();
      if (!tokenRes.ok || !tokenData.success) {
        throw new Error(tokenData.error || "Sepet tutarı doğrulanamadı.");
      }

      const authoritativeOrderNo = String(tokenData.orderNumber || "").trim();
      const authoritativeTotal = typeof tokenData.totalAmount === "number" ? tokenData.totalAmount : grandTotal;
      setPaytrTotalAmount(authoritativeTotal);
      const payload = {
        ...(authoritativeOrderNo ? { orderNumber: authoritativeOrderNo } : {}),
        ...(typeof tokenData.checkoutTicket === "string" && tokenData.checkoutTicket
          ? { checkoutTicket: tokenData.checkoutTicket }
          : {}),
        customerName: customerData.fullName,
        customerEmail: customerData.email,
        customerPhone: customerData.phone,
        ...(customerData.identityNumber ? { identityNumber: customerData.identityNumber } : {}),
        shippingAddress: customerData.address,
        shippingCity: customerData.city,
        shippingDistrict: customerData.district,
        // Sent only for a separate billing address, so the server stores NULL when it matches shipping.
        ...(sameBillingAddress
          ? {}
          : {
              billingContactName: billingPayload.contactName,
              billingAddress: billingPayload.address,
              billingCity: billingPayload.city,
              billingDistrict: billingPayload.district,
            }),
        notes: sanitizeInput(orderNote),
        paymentMethod: "credit_card",
        couponCode: appliedCoupon?.code,
        items: cartItemsPayload,
        totalAmount: authoritativeTotal,
        shippingFee: effectiveShippingFee,
        discountAmount: couponDiscount,
        paymentStatus: "pending",
        // The server records the acceptance time and text version, so only the explicit yes is sent.
        consent: { accepted: true },
      };

      setTempOrderNumber(authoritativeOrderNo);
      setPendingOrderPayload(payload);

      // Handle PayTR Official iFrame Mode
      if (tokenData.mode === "paytr_iframe" && tokenData.token) {
        // Pre-create pending order so PayTR Step 2 Bildirim URL callback can mark it paid
        const preOrderRes = await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const preOrderData = await preOrderRes.json().catch(() => ({} as { success?: boolean; error?: string }));
        if (!preOrderRes.ok || !preOrderData.success) {
          throw new Error(preOrderData.error || "Sipariş kaydı oluşturulamadı, ödeme başlatılmadı.");
        }

        // Persist non-TCKN draft & summary right before PayTR redirect so top-frame reload never blanks receipt/form.
        try {
          sessionStorage.setItem(
            "mb_checkout_draft",
            JSON.stringify({
              fullName: customerData.fullName,
              phone: customerData.phone,
              email: customerData.email,
              city: customerData.city,
              district: customerData.district,
              address: customerData.address,
              orderNote: sanitizeInput(orderNote),
              appliedCoupon,
            })
          );
          sessionStorage.setItem(
            "mb_last_checkout_receipt",
            JSON.stringify({
              orderNumber: authoritativeOrderNo,
              customerName: customerData.fullName,
              customerPhone: customerData.phone,
              shippingAddress: `${customerData.address}, ${customerData.district} / ${customerData.city}`,
              totalAmount: authoritativeTotal,
            })
          );
        } catch {}

        if (customer) {
          await saveAddress({
            fullName: customerData.fullName,
            phone: customerData.phone,
            email: customer.email || customerData.email,
            identityNumber: customerData.identityNumber,
            city: customerData.city,
            district: customerData.district,
            address: customerData.address,
            orderNote: sanitizeInput(orderNote),
          });
        }

        setActiveCheckoutTicket(String(tokenData.checkoutTicket || ""));
        setPaytrToken(tokenData.token);
        setPaytrIframeUrl(tokenData.iframeUrl || `https://www.paytr.com/odeme/guvenli/${tokenData.token}`);
        setIsPaytrModalOpen(true);
        return;
      }

      // Default 3D Secure simulation modal (when PayTR keys are not yet entered)
      setIs3DModalOpen(true);
    } catch (err: any) {
      setErrorMessage(err.message || "Ödeme başlatılırken bir bağlantı hatası oluştu. Lütfen tekrar deneyiniz.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handle3DSuccess = async () => {
    if (!pendingOrderPayload) return;
    setIsSubmitting(true);
    setIs3DModalOpen(false);

    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(pendingOrderPayload),
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Sipariş işlenirken bir hata oluştu.");
      }

      setOrderSuccess(data.order);
      clearCart();
    } catch (err: any) {
      setErrorMessage(err.message || "Sipariş kaydedilirken bir hata oluştu.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (orderSuccess) {
    return (
      <div className="min-h-screen bg-stone-50 text-stone-900 py-12 px-4 sm:px-6 font-sans">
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
              <span className="font-medium text-stone-800 text-right max-w-xs">{orderSuccess.shippingAddress}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-stone-200">
              <span className="text-stone-500">Ödenen Tutar:</span>
              <span className="font-bold text-[#d82b7d] text-sm">{orderSuccess.totalAmount} ₺</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500">Ödeme Durumu:</span>
              <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                PayTR 3D Secure ile Ödendi
              </span>
            </div>
          </div>

          <div className="text-xs text-stone-500 space-y-2">
            <p>Sipariş detaylarınız kayıt altına alınmıştır. Sipariş onayınız ve kargo takip numaranız e-posta adresiniz üzerinden iletilecektir.</p>
            <p>Konya Karatay Sarıyakup mağazamızdan sevgilerle.</p>
          </div>

          <div className="pt-2">
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#d82b7d] hover:bg-[#c2256b] text-white text-xs font-bold rounded-xl transition-all shadow-md"
            >
              <span>Alışverişe Devam Et</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-stone-50 flex flex-col items-center justify-center p-4 text-center">
        <div className="bg-white rounded-3xl p-8 max-w-md w-full border border-stone-200 shadow-lg space-y-5">
          <div className="w-16 h-16 bg-pink-50 text-[#d82b7d] rounded-full flex items-center justify-center mx-auto">
            <ShoppingBag className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-bold text-stone-900 font-serif">Sepetiniz Şu Anda Boş</h1>
            <p className="text-xs text-stone-500 leading-relaxed">
              Ödeme adımına geçebilmek için vitrinden beğendiğiniz ürünleri sepetinize ekleyiniz.
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#d82b7d] hover:bg-[#c2256b] text-white text-xs font-bold rounded-xl transition-all shadow-md"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Vitrine Dön</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50 text-stone-800 flex flex-col font-sans">
      {/* Top Banner */}
      <div className="bg-[#701238] text-white text-xs py-2 px-4 text-center font-medium">
        Miss Betyy Butik • PayTR Lisanslı 256-Bit SSL 3D Secure Güvenli Ödeme
      </div>

      {/* Header */}
      <header className="bg-white border-b border-stone-200 sticky top-0 z-20 shadow-xs">
        <div className="max-w-5xl mx-auto px-3 sm:px-6 py-3 sm:py-3.5 flex items-center justify-between gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 sm:gap-2 text-xs font-bold text-stone-600 hover:text-[#d82b7d] transition-colors shrink-0 whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Alışverişe Dön</span>
            <span className="sm:hidden">Geri</span>
          </Link>

          <Link href="/" className="flex items-center gap-1.5 text-base sm:text-xl font-bold tracking-tight text-stone-900 shrink-0 whitespace-nowrap">
            <span className="text-[#d82b7d]">miss betyy</span>
            <span className="text-[10px] bg-pink-100 text-[#d82b7d] font-bold px-1.5 py-0.5 rounded">BUTİK</span>
          </Link>

          <div className="flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 sm:px-2.5 py-1 rounded-full border border-emerald-200 shrink-0 whitespace-nowrap">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">PayTR 256-Bit SSL</span>
            <span className="sm:hidden">PayTR SSL</span>
          </div>
        </div>
      </header>

      {/* Main Form Content */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left: Customer & Address Form */}
          <div className="lg:col-span-7 space-y-6">
            {/* Customer Authentication Notice */}
            {!isAuthenticated ? (
              <div className="bg-white rounded-3xl p-5 border border-stone-200 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-[#d82b7d]" />
                    <span className="text-xs font-bold text-stone-900">Müşteri Hesabı</span>
                  </div>
                  <button
                    onClick={() => openAuthModal()}
                    className="text-xs font-bold text-[#d82b7d] hover:underline cursor-pointer"
                  >
                    Giriş Yap
                  </button>
                </div>
                <p className="text-xs text-stone-500">
                  Dilerseniz üye girişi yapabilir veya <strong>hızlı misafir</strong> olarak siparişinizi hemen tamamlayabilirsiniz.
                </p>
              </div>
            ) : (
              <div className="bg-pink-50/60 rounded-3xl p-4 border border-pink-100 flex items-center justify-between text-xs">
                <div>
                  <span className="font-bold text-stone-900">{customer?.fullName}</span>
                  <span className="text-stone-500 block text-[11px]">{customer?.email}</span>
                </div>
                <span className="text-[11px] bg-white px-2 py-0.5 rounded-full text-[#d82b7d] font-bold border border-pink-200">
                  Oturum Açık
                </span>
              </div>
            )}

            {/* Checkout Form */}
            <div className="bg-white rounded-3xl p-6 border border-stone-200/80 shadow-xs space-y-4">
              <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2 pb-3 border-b border-stone-100">
                <MapPin className="w-4 h-4 text-[#d82b7d]" />
                <span>Teslimat ve Fatura Bilgileri</span>
              </h2>

              {errorMessage && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2 text-xs text-red-700">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <form id="checkout-form" onSubmit={handleSubmitOrder} className="space-y-4">
                <div>
                  <label htmlFor="checkout-full-name" className="block text-xs font-semibold text-stone-700 mb-1">
                    Ad Soyad *
                  </label>
                  <input id="checkout-full-name" autoComplete="name"
                    maxLength={80}
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Örn: Ayşe Yılmaz"
                    className="scroll-mt-28 w-full px-3.5 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-xl outline-none focus:border-[#d82b7d] focus:bg-white transition-all text-stone-900"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="checkout-phone" className="block text-xs font-semibold text-stone-700 mb-1 flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-stone-400" />
                      <span>Telefon Numarası *</span>
                    </label>
                    <input id="checkout-phone" autoComplete="tel"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="05XX XXX XX XX"
                      className="scroll-mt-28 w-full px-3.5 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-xl outline-none focus:border-[#d82b7d] focus:bg-white transition-all text-stone-900 font-mono"
                    />
                  </div>

                  <div>
                    <label htmlFor="checkout-email" className="block text-xs font-semibold text-stone-700 mb-1 flex items-center gap-1">
                      <Mail className="w-3.5 h-3.5 text-stone-400" />
                      <span>E-posta Adresi *</span>
                    </label>
                    <input id="checkout-email" autoComplete="email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="adiniz@example.com"
                      className="scroll-mt-28 w-full px-3.5 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-xl outline-none focus:border-[#d82b7d] focus:bg-white transition-all text-stone-900"
                    />
                  </div>
                </div>

                {/* TCKN Field (E-Invoice & Consumer Legislation Compliance) */}
                <div>
                  <label htmlFor="checkout-identity" className="block text-xs font-semibold text-stone-700 mb-1 flex items-center gap-1">
                    <FileText className="w-3.5 h-3.5 text-stone-400" />
                    <span>T.C. Kimlik Numarası (E-Fatura &amp; Yasal Zorunluluk)</span>
                  </label>
                  <input id="checkout-identity" autoComplete="off"
                    type="text"
                    maxLength={11}
                    value={identityNumber}
                    onChange={(e) => setIdentityNumber(e.target.value.replace(/[^0-9]/g, ""))}
                    placeholder="11 haneli T.C. Kimlik No (Opsiyonel / Bireysel)"
                    className="w-full px-3.5 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-xl outline-none focus:border-[#d82b7d] focus:bg-white transition-all text-stone-900 font-mono"
                  />
                  <p className="text-[10px] text-stone-400 mt-1">
                    Boş bırakılması durumunda Vergi Usul Kanunu ve Tüketici Mevzuatı kapsamında nihai tüketici olarak faturalandırılır.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="checkout-city" className="block text-xs font-semibold text-stone-700 mb-1">
                      İl *
                    </label>
                    <input id="checkout-city" autoComplete="address-level1"
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="scroll-mt-28 w-full px-3.5 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-xl outline-none focus:border-[#d82b7d] focus:bg-white transition-all text-stone-900"
                    />
                  </div>

                  <div>
                    <label htmlFor="checkout-district" className="block text-xs font-semibold text-stone-700 mb-1">
                      İlçe *
                    </label>
                    <input id="checkout-district" autoComplete="address-level2"
                      type="text"
                      required
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      className="scroll-mt-28 w-full px-3.5 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-xl outline-none focus:border-[#d82b7d] focus:bg-white transition-all text-stone-900"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="checkout-address" className="block text-xs font-semibold text-stone-700 mb-1 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-stone-400" />
                    <span>Açık Teslimat Adresi *</span>
                  </label>
                  <textarea id="checkout-address" autoComplete="street-address"
                    maxLength={300}
                    required
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Mahalle, Cadde/Sokak, Bina No, Daire No"
                    className="scroll-mt-28 w-full px-3.5 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-xl outline-none focus:border-[#d82b7d] focus:bg-white transition-all text-stone-900"
                  />
                </div>

                {/* Separate Billing Address Toggle */}
                <div className="pt-1">
                  <label className="flex items-center gap-2 cursor-pointer text-xs text-stone-700 font-medium">
                    <input
                      type="checkbox"
                      checked={sameBillingAddress}
                      onChange={(e) => setSameBillingAddress(e.target.checked)}
                      className="rounded text-[#d82b7d] focus:ring-[#d82b7d]"
                    />
                    <span>Fatura adresim teslimat adresim ile aynıdır</span>
                  </label>

                  {!sameBillingAddress && (
                    <div className="mt-3 p-4 bg-stone-50 rounded-2xl border border-stone-200 space-y-3 animate-in fade-in">
                      <h3 className="text-xs font-bold text-stone-900 flex items-center gap-1.5">
                        <Building className="w-3.5 h-3.5 text-[#d82b7d]" />
                        <span>Fatura Adresi Bilgileri</span>
                      </h3>
                      <div>
                        <label htmlFor="checkout-billing-name" className="block text-[11px] font-semibold text-stone-700 mb-1">Fatura Edilecek Kişi / Kurum *</label>
                        <input id="checkout-billing-name" autoComplete="off"
                          maxLength={80}
                          type="text"
                          value={billingContactName}
                          onChange={(e) => setBillingContactName(e.target.value)}
                          placeholder="Fatura unvanı veya ad soyad"
                          className="w-full px-3 py-2 text-xs bg-white border border-stone-200 rounded-xl outline-none"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label htmlFor="checkout-billing-city" className="block text-[11px] font-semibold text-stone-700 mb-1">Fatura İli *</label>
                          <input id="checkout-billing-city" autoComplete="off"
                            type="text"
                            value={billingCity}
                            onChange={(e) => setBillingCity(e.target.value)}
                            className="w-full px-3 py-2 text-xs bg-white border border-stone-200 rounded-xl outline-none"
                          />
                        </div>
                        <div>
                          <label htmlFor="checkout-billing-district" className="block text-[11px] font-semibold text-stone-700 mb-1">Fatura İlçesi *</label>
                          <input id="checkout-billing-district" autoComplete="off"
                            type="text"
                            value={billingDistrict}
                            onChange={(e) => setBillingDistrict(e.target.value)}
                            className="w-full px-3 py-2 text-xs bg-white border border-stone-200 rounded-xl outline-none"
                          />
                        </div>
                      </div>
                      <div>
                        <label htmlFor="checkout-billing-address" className="block text-[11px] font-semibold text-stone-700 mb-1">Açık Fatura Adresi *</label>
                        <textarea id="checkout-billing-address" autoComplete="off"
                          maxLength={300}
                          rows={2}
                          value={billingAddress}
                          onChange={(e) => setBillingAddress(e.target.value)}
                          placeholder="Açık fatura adresi"
                          className="w-full px-3 py-2 text-xs bg-white border border-stone-200 rounded-xl outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label htmlFor="checkout-order-note" className="block text-xs font-semibold text-stone-700 mb-1 flex items-center gap-1">
                    <FileText className="w-3.5 h-3.5 text-stone-400" />
                    <span>Sipariş Notu (İsteğe Bağlı)</span>
                  </label>
                  <input id="checkout-order-note" autoComplete="off"
                    maxLength={500}
                    type="text"
                    value={orderNote}
                    onChange={(e) => setOrderNote(e.target.value)}
                    placeholder="Kargo görevlisine not, hediye paketi isteği vb."
                    className="w-full px-3.5 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-xl outline-none focus:border-[#d82b7d] focus:bg-white transition-all text-stone-900"
                  />
                </div>

                {/* Mandatory Agreements Checkbox with Clickable Modals */}
                <div className="pt-2 border-t border-stone-100">
                  <label className="flex items-start gap-2.5 cursor-pointer text-xs text-stone-600">
                    <input
                      type="checkbox"
                      checked={termsAccepted}
                      onChange={(e) => setTermsAccepted(e.target.checked)}
                      className="mt-0.5 rounded text-[#d82b7d] focus:ring-[#d82b7d]"
                    />
                    <span>
                      <button
                        type="button"
                        onClick={(e) => { e.preventDefault(); setLegalModalType("pre_information"); }}
                        className="underline text-stone-900 font-bold hover:text-[#d82b7d] cursor-pointer"
                      >
                        Ön Bilgilendirme Formu
                      </button>{" "}
                      ve{" "}
                      <button
                        type="button"
                        onClick={(e) => { e.preventDefault(); setLegalModalType("distance_selling"); }}
                        className="underline text-stone-900 font-bold hover:text-[#d82b7d] cursor-pointer"
                      >
                        Mesafeli Satış Sözleşmesi
                      </button>
                      &apos;ni okudum, onaylıyorum.
                    </span>
                  </label>
                  <p className="mt-2 text-[11px] text-stone-500 leading-relaxed">
                    Sipariş için verdiğiniz kişisel veriler{" "}
                    <a href="/sozlesmeler/kvkk-ve-cerez-politikasi" target="_blank" rel="noopener" className="underline text-stone-700 hover:text-[#d82b7d]">
                      KVKK Aydınlatma Metni
                    </a>{" "}
                    kapsamında işlenir.
                  </p>
                </div>
              </form>
            </div>

            {/* PayTR Trust & PCI-DSS Badge Card */}
            <div className="bg-white rounded-3xl p-5 border border-stone-200/80 shadow-xs flex items-start gap-3.5">
              <div className="px-2.5 h-9 rounded-2xl bg-blue-50 text-[#0f2b5b] flex items-center justify-center shrink-0 mt-0.5 border border-blue-100 font-black text-xs tracking-tight">
                PayTR
              </div>
              <div className="text-xs text-stone-600 leading-relaxed space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-stone-900">TCMB Lisanslı PayTR Sanal POS Güvencesi</h3>
                  <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.5 rounded">256-BIT SSL</span>
                </div>
                <p>
                  Kart bilgileriniz sistemlerimizde <strong>asla saklanmaz</strong>; kart bilgileri PCI-DSS sertifikalı PayTR altyapısında işlenir.
                  Ödeme adımı PayTR güvenli iFrame ve 3D Secure onay ekranı ile bankanız üzerinden güvenle tamamlanır.
                </p>
              </div>
            </div>
          </div>

          {/* Right: Order Summary */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white rounded-3xl p-6 border border-stone-200/80 shadow-xs space-y-4 sticky top-6">
              <h2 className="text-sm font-bold text-stone-900 flex items-center justify-between pb-3 border-b border-stone-100">
                <span>Sipariş Özeti</span>
                <span className="text-xs text-stone-500 font-normal">{items.length} çeşit ürün</span>
              </h2>

              <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                {items.map((item) => (
                  <div key={item.id} className="flex items-center gap-3 text-xs">
                    {item.imageUrl ? (
                      <img
                        src={toOptimizedImageUrl(item.imageUrl)}
                        alt={item.title}
                        width={48}
                        height={56}
                        loading="lazy"
                        decoding="async"
                        className="w-12 h-14 object-cover rounded-lg border border-stone-100 shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-14 bg-stone-100 rounded-lg flex items-center justify-center shrink-0 text-stone-400">
                        <ShoppingBag className="w-4 h-4" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <h4 className="font-semibold text-stone-900 truncate">{item.title}</h4>
                      <p className="text-[11px] text-stone-500">
                        {item.size} / {item.color}
                      </p>
                      <p className="text-stone-500 mt-0.5">
                        {item.quantity} adet × <span className="font-bold text-stone-900">{item.price} ₺</span>
                      </p>
                    </div>
                    <div className="font-bold text-stone-900 shrink-0">
                      {item.price * item.quantity} ₺
                    </div>
                  </div>
                ))}
              </div>

              {/* Discount Coupon Box */}
              <div className="pt-3 border-t border-stone-100 space-y-2">
                <label className="text-[11px] font-bold text-stone-700 flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-[#d82b7d]" />
                  <span>İndirim Kuponu</span>
                </label>
                {appliedCoupon ? (
                  <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 text-xs">
                    <div>
                      <span className="font-bold text-emerald-800">{appliedCoupon.code}</span>
                      <span className="text-emerald-700 ml-1.5">(-{appliedCoupon.discountAmount} ₺)</span>
                      {appliedCoupon.description && (
                        <p className="text-[10px] text-emerald-600">{appliedCoupon.description}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedCoupon(null);
                        setCouponInput("");
                        setCouponError("");
                      }}
                      className="p-1 text-emerald-700 hover:text-red-600 cursor-pointer"
                      aria-label="Kuponu Kaldır"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="Örn: BETYY10"
                      className="flex-1 px-3 py-2 text-xs uppercase bg-stone-50 border border-stone-200 rounded-xl outline-none focus:border-[#d82b7d] text-stone-900"
                    />
                    <button
                      type="button"
                      disabled={isValidatingCoupon}
                      onClick={handleApplyCoupon}
                      className="px-3.5 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {isValidatingCoupon ? "..." : "Uygula"}
                    </button>
                  </div>
                )}
                {couponError && (
                  <p className="text-[11px] text-red-600 font-medium">{couponError}</p>
                )}
              </div>

              <div className="pt-3 border-t border-stone-100 space-y-2 text-xs">
                <div className="flex justify-between text-stone-600">
                  <span>Ara Toplam:</span>
                  <span className="font-semibold text-stone-900">{totalPrice} ₺</span>
                </div>
                {couponDiscount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Kupon İndirimi ({appliedCoupon?.code}):</span>
                    <span className="font-bold">-{couponDiscount} ₺</span>
                  </div>
                )}
                <div className="flex justify-between text-stone-600">
                  <span>Kargo Ücreti:</span>
                  <span className="font-semibold text-stone-900">
                    {!isShippingLoaded && !appliedCoupon ? (
                      <span className="text-stone-400 font-medium">Hesaplanıyor...</span>
                    ) : effectiveShippingFee === 0 ? (
                      <span className="text-emerald-700 font-bold">Ücretsiz</span>
                    ) : (
                      `${effectiveShippingFee} ₺`
                    )}
                  </span>
                </div>
                <div className="flex justify-between text-base font-extrabold text-stone-950 pt-2 border-t border-stone-200">
                  <span>Genel Toplam:</span>
                  <span className="text-xl text-[#d82b7d]">
                    {!isShippingLoaded && !appliedCoupon ? "..." : `${grandTotal} ₺`}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                form="checkout-form"
                disabled={isSubmitting || (!isShippingLoaded && !appliedCoupon)}
                className="w-full py-3.5 bg-[#d82b7d] hover:bg-[#c2256b] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? (
                  <span>Ödeme Hazırlanıyor...</span>
                ) : !isShippingLoaded && !appliedCoupon ? (
                  <span>Tutar Hesaplanıyor...</span>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>PayTR ile Güvenli Öde ({grandTotal} ₺)</span>
                  </>
                )}
              </button>

              <div className="text-[10px] text-stone-400 text-center flex items-center justify-center gap-1">
                <Lock className="w-3 h-3 text-emerald-600" />
                <span>PayTR 256-Bit SSL sertifikası ile korunan güvenli alışveriş</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3D Secure Simulation Modal */}
      <ThreeDSecureModal
        isOpen={is3DModalOpen}
        onClose={() => setIs3DModalOpen(false)}
        onSuccess={handle3DSuccess}
        orderNumber={tempOrderNumber}
        totalAmount={grandTotal}
        phone={phone}
      />

      {/* PayTR Official iFrame Checkout Modal */}
      {isPaytrModalOpen && paytrToken && (
        <PaytrCheckoutModal
          token={paytrToken}
          iframeUrl={paytrIframeUrl}
          totalAmount={paytrTotalAmount ?? grandTotal}
          orderNumber={tempOrderNumber}
          onCancel={handleCancelPaytrModal}
        />
      )}

      {/* Legal Agreements Modal */}
      <LegalModal
        type={legalModalType}
        onClose={() => setLegalModalType(null)}
        orderSummary={{
          customerName: fullName,
          customerPhone: phone,
          customerEmail: email,
          shippingAddress: [address, district, city].filter(Boolean).join(", "),
          totalAmount: grandTotal,
          shippingFee: effectiveShippingFee,
          itemsCount: items.length,
        }}
      />
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-stone-50 flex items-center justify-center text-xs text-stone-500">Yükleniyor...</div>}>
      <CheckoutContent />
    </Suspense>
  );
}
