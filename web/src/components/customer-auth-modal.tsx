/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

"use client";

import React, { useState } from "react";
import { X, User, Phone, Mail, CheckCircle2, ArrowRight, ShieldCheck, LogIn } from "lucide-react";
import { useCustomerAuth } from "@/context/customer-auth-context";

export default function CustomerAuthModal() {
  const { isAuthModalOpen, closeAuthModal, loginWithPhone, registerCustomer } = useCustomerAuth();
  const [tab, setTab] = useState<"login" | "register">("login");

  // Form states
  const [phone, setPhone] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isAuthModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setIsSubmitting(true);

    try {
      if (tab === "login") {
        const res = await loginWithPhone(phone, fullName);
        if (!res.success) {
          setErrorMsg(res.error || "Giriş yapılamadı.");
        }
      } else {
        const res = await registerCustomer(fullName, phone, email);
        if (!res.success) {
          setErrorMsg(res.error || "Kayıt oluşturulamadı.");
        }
      }
    } catch {
      setErrorMsg("Bir bağlantı hatası oluştu. Lütfen tekrar deneyiniz.");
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
            className="absolute right-4 top-4 text-white/70 hover:text-white p-1 rounded-full hover:bg-white/10 transition-colors"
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
            Üye Girişi & Hızlı Kayıt
          </p>
        </div>

        {/* Tab switch */}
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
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
              <span>Telefon Numaranız *</span>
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
            <span>Şifre ezberlemenize gerek yok. Telefon numaranız ile tek tıkla güvenle giriş yapabilirsiniz.</span>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 bg-[#d82b7d] hover:bg-[#c2256b] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer disabled:opacity-50"
          >
            {isSubmitting ? (
              <span>İşleniyor...</span>
            ) : tab === "login" ? (
              <>
                <LogIn className="w-4 h-4" />
                <span>Giriş Yap</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Üyeliğimi Tamamla</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
