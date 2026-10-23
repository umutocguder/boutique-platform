/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

"use client";

import React, { useState } from "react";
import { X, User, Phone, Mail, CheckCircle2, ShieldCheck, LogIn, KeyRound, Smartphone } from "lucide-react";
import { useCustomerAuth } from "@/context/customer-auth-context";

export default function CustomerAuthModal() {
  const { isAuthModalOpen, closeAuthModal, registerCustomer, loginWithPhone } = useCustomerAuth();
  const [tab, setTab] = useState<"login" | "register">("login");

  // Step 1: Input details
  // Step 2: SMS Verification OTP
  const [step, setStep] = useState<"form" | "otp">("form");

  // Form states
  const [phone, setPhone] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [demoReceivedCode, setDemoReceivedCode] = useState("");
  
  const [errorMsg, setErrorMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isAuthModalOpen) return null;

  // Request SMS verification code
  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    const cleanPhone = phone.trim().replace(/\s+/g, "");
    if (!cleanPhone || cleanPhone.length < 10) {
      setErrorMsg("Lütfen geçerli bir telefon numarası giriniz (Örn: 0532 000 00 00).");
      return;
    }

    if (tab === "register" && !fullName.trim()) {
      setErrorMsg("Lütfen adınızı ve soyadınızı giriniz.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send",
          type: "sms",
          phone: cleanPhone
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Doğrulama kodu gönderilemedi.");
      }

      setDemoReceivedCode(data.demoCode || "");
      setStep("otp");
    } catch (err: any) {
      setErrorMsg(err.message || "Bağlantı hatası oluştu.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Verify OTP Code and Complete Login/Register
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (otpCode.trim().length !== 6) {
      setErrorMsg("Lütfen telefonunuza gelen 6 haneli kodu giriniz.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify",
          type: "sms",
          phone: phone.trim().replace(/\s+/g, ""),
          code: otpCode.trim()
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Doğrulama kodu geçersiz.");
      }

      // Verification successful, register or login user
      if (tab === "register") {
        await registerCustomer(fullName, phone, email);
      } else {
        await loginWithPhone(phone, fullName);
      }

      // Reset and close
      setStep("form");
      setOtpCode("");
      closeAuthModal();
    } catch (err: any) {
      setErrorMsg(err.message || "Kod doğrulanamadı.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div 
        onClick={closeAuthModal} 
        className="absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity" 
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-stone-200 overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-200">
        {/* Top Header */}
        <div className="bg-[#701238] text-white p-6 relative">
          <button
            onClick={closeAuthModal}
            className="absolute right-4 top-4 text-white/70 hover:text-white p-1 rounded-full hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center text-[#d82b7d] mb-3">
            <User className="w-6 h-6 text-white" />
          </div>

          <h3 className="text-xl font-bold font-serif tracking-tight">
            Miss Betyy Butik
          </h3>
          <p className="text-xs text-pink-200 mt-1">
            {step === "otp" ? "SMS Doğrulama Adımı" : "Güvenli Üye Girişi & Kayıt"}
          </p>
        </div>

        {/* Tab switch (only in form step) */}
        {step === "form" && (
          <div className="flex border-b border-stone-100 text-xs font-bold">
            <button
              type="button"
              onClick={() => { setTab("login"); setErrorMsg(""); }}
              className={`flex-1 py-3.5 text-center transition-colors cursor-pointer ${
                tab === "login"
                  ? "text-[#d82b7d] border-b-2 border-[#d82b7d] bg-pink-50/40"
                  : "text-stone-500 hover:text-stone-900"
              }`}
            >
              Giriş Yap
            </button>
            <button
              type="button"
              onClick={() => { setTab("register"); setErrorMsg(""); }}
              className={`flex-1 py-3.5 text-center transition-colors cursor-pointer ${
                tab === "register"
                  ? "text-[#d82b7d] border-b-2 border-[#d82b7d] bg-pink-50/40"
                  : "text-stone-500 hover:text-stone-900"
              }`}
            >
              Yeni Üye Ol
            </button>
          </div>
        )}

        {/* STEP 1: FORM */}
        {step === "form" && (
          <form onSubmit={handleRequestOtp} className="p-6 space-y-4">
            {errorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl">
                {errorMsg}
              </div>
            )}

            {tab === "register" && (
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-stone-400" />
                  <span>Adınız Soyadınız *</span>
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Örn: Ayşe Yılmaz"
                  className="w-full px-3.5 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-xl outline-none focus:border-[#d82b7d] focus:bg-white text-stone-900"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-stone-400" />
                <span>Telefon Numaranız (SMS ile doğrulanır) *</span>
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="05XX XXX XX XX"
                className="w-full px-3.5 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-xl outline-none focus:border-[#d82b7d] focus:bg-white text-stone-900 font-mono"
              />
            </div>

            {tab === "register" && (
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-stone-400" />
                  <span>E-posta Adresi (İsteğe bağlı)</span>
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ornek@email.com"
                  className="w-full px-3.5 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-xl outline-none focus:border-[#d82b7d] focus:bg-white text-stone-900"
                />
              </div>
            )}

            <div className="bg-stone-50 rounded-xl p-3 border border-stone-200/60 text-[11px] text-stone-500 leading-relaxed flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Güvenliğiniz için telefonunuza tek kullanımlık 6 haneli SMS onay şifresi gönderilir.</span>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 bg-[#d82b7d] hover:bg-[#c2256b] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? (
                <span>Kod Gönderiliyor...</span>
              ) : (
                <>
                  <Smartphone className="w-4 h-4" />
                  <span>SMS Doğrulama Kodu Gönder</span>
                </>
              )}
            </button>
          </form>
        )}

        {/* STEP 2: OTP VERIFICATION */}
        {step === "otp" && (
          <form onSubmit={handleVerifyOtp} className="p-6 space-y-4">
            <div className="text-center space-y-1">
              <div className="w-10 h-10 bg-pink-100 text-[#d82b7d] rounded-2xl flex items-center justify-center mx-auto mb-2">
                <KeyRound className="w-5 h-5" />
              </div>
              <h4 className="text-sm font-bold text-stone-900">SMS Kodunu Giriniz</h4>
              <p className="text-xs text-stone-500">
                <strong>{phone}</strong> nolu cep telefonunuza gönderilen 6 haneli kodu giriniz.
              </p>
            </div>

            {demoReceivedCode && (
              <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 text-center space-y-0.5">
                <span className="font-semibold block">📱 Gelen SMS Onay Kodu:</span>
                <span className="font-mono text-base font-black tracking-widest text-emerald-900 bg-white px-3 py-0.5 rounded border border-emerald-300 inline-block">
                  {demoReceivedCode}
                </span>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl text-center">
                {errorMsg}
              </div>
            )}

            <div>
              <input
                type="text"
                required
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                placeholder="000000"
                className="w-full text-center text-2xl font-mono tracking-widest font-bold py-2 bg-stone-50 border-2 border-stone-300 rounded-xl outline-none focus:border-[#d82b7d] focus:bg-white text-stone-900"
              />
            </div>

            <div className="space-y-2 pt-2">
              <button
                type="submit"
                disabled={isSubmitting || otpCode.length < 6}
                className="w-full py-3 bg-[#d82b7d] hover:bg-[#c2256b] disabled:bg-stone-300 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer"
              >
                {isSubmitting ? (
                  <span>Doğrulanıyor...</span>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Doğrula ve Hesabımı Aç</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => { setStep("form"); setOtpCode(""); }}
                className="w-full text-center text-xs text-stone-500 hover:text-stone-800 py-1"
              >
                ← Numarayı Değiştir
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
