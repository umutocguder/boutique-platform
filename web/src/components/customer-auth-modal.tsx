/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

"use client";

import React, { useState } from "react";
import {
  X,
  User,
  Phone,
  Mail,
  CheckCircle2,
  ShieldCheck,
  ShieldAlert,
  LogIn,
  KeyRound,
  Smartphone,
  Eye,
  EyeOff,
  Lock,
  RefreshCw,
  AlertTriangle,
} from "lucide-react";
import { useCustomerAuth } from "@/context/customer-auth-context";

// Helper to determine password strength
function getPasswordStrength(pass: string): {
  score: number;
  label: string;
  color: string;
  barColor: string;
  percentage: number;
} {
  if (!pass) return { score: 0, label: "Girilmedi", color: "text-stone-400", barColor: "bg-stone-200", percentage: 0 };
  let score = 0;
  if (pass.length >= 8) score++;
  if (pass.length >= 10) score++;
  if (/[a-z]/.test(pass) && /[A-Z]/.test(pass)) score++;
  if (/[0-9]/.test(pass)) score++;
  if (/[^a-zA-Z0-9]/.test(pass)) score++;

  if (score <= 1) {
    return { score: 1, label: "Zayıf", color: "text-rose-600", barColor: "bg-rose-500", percentage: 25 };
  } else if (score === 2) {
    return { score: 2, label: "Orta", color: "text-amber-600", barColor: "bg-amber-500", percentage: 50 };
  } else if (score === 3) {
    return { score: 3, label: "Güçlü", color: "text-emerald-600", barColor: "bg-emerald-500", percentage: 75 };
  } else {
    return { score: 4, label: "Çok Güçlü", color: "text-emerald-700", barColor: "bg-emerald-600", percentage: 100 };
  }
}

export default function CustomerAuthModal() {
  const {
    isAuthModalOpen,
    closeAuthModal,
    loginWithPassword,
    registerWithPassword,
    resetPasswordWithOtp,
  } = useCustomerAuth();

  const [tab, setTab] = useState<"login" | "register" | "forgot">("login");
  const [registerStep, setRegisterStep] = useState<"form" | "otp">("form");
  const [forgotStep, setForgotStep] = useState<"request" | "reset">("request");

  // Input states
  const [identifier, setIdentifier] = useState("");
  const [phone, setPhone] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [demoReceivedCode, setDemoReceivedCode] = useState("");

  // UI state
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordConfirm, setShowPasswordConfirm] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [lockoutMinutes, setLockoutMinutes] = useState<number | undefined>(undefined);
  const [remainingAttempts, setRemainingAttempts] = useState<number | undefined>(undefined);

  if (!isAuthModalOpen) return null;

  const resetAllFields = () => {
    setErrorMsg("");
    setSuccessMsg("");
    setOtpCode("");
    setDemoReceivedCode("");
    setIsLocked(false);
    setLockoutMinutes(undefined);
    setRemainingAttempts(undefined);
  };

  const handleTabChange = (newTab: "login" | "register" | "forgot") => {
    resetAllFields();
    setTab(newTab);
    setRegisterStep("form");
    setForgotStep("request");
  };

  // 1. LOGIN SUBMIT
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetAllFields();

    if (!identifier.trim()) {
      setErrorMsg("Lütfen telefon numaranızı veya e-posta adresinizi giriniz.");
      return;
    }
    if (!password) {
      setErrorMsg("Lütfen şifrenizi giriniz.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await loginWithPassword(identifier.trim(), password);
      if (!result.success) {
        setErrorMsg(result.error || "Giriş başarısız oldu.");
        if (result.isLocked) {
          setIsLocked(true);
          setLockoutMinutes(result.remainingMinutes || 15);
        } else if (result.remainingAttempts !== undefined) {
          setRemainingAttempts(result.remainingAttempts);
        }
      } else {
        closeAuthModal();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // 2. REGISTER STEP 1 -> SEND SMS OTP
  const handleRegisterSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    resetAllFields();

    if (!fullName.trim()) {
      setErrorMsg("Lütfen adınızı ve soyadınızı giriniz.");
      return;
    }

    const cleanPhone = phone.trim().replace(/\s+/g, "");
    if (!cleanPhone || cleanPhone.length < 10) {
      setErrorMsg("Lütfen geçerli bir telefon numarası giriniz (Örn: 0532 000 00 00).");
      return;
    }

    if (password.length < 8) {
      setErrorMsg("Şifreniz en az 8 karakter olmalıdır.");
      return;
    }
    if (!/[a-zA-ZğüşıöçĞÜŞİÖÇ]/.test(password) || !/[0-9]/.test(password)) {
      setErrorMsg("Şifreniz hem harf hem de rakam içermelidir.");
      return;
    }
    if (password !== passwordConfirm) {
      setErrorMsg("Girdiğiniz şifreler birbiriyle eşleşmiyor.");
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
          phone: cleanPhone,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Doğrulama kodu gönderilemedi.");
      }

      setDemoReceivedCode(data.demoCode || "");
      setRegisterStep("otp");
    } catch (err: any) {
      setErrorMsg(err.message || "Bağlantı hatası oluştu.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // 3. REGISTER STEP 2 -> COMPLETE REGISTRATION
  const handleRegisterFinalize = async (e: React.FormEvent) => {
    e.preventDefault();
    resetAllFields();

    if (otpCode.trim().length !== 6) {
      setErrorMsg("Lütfen telefonunuza gelen 6 haneli doğrulama kodunu giriniz.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await registerWithPassword({
        fullName: fullName.trim(),
        phone: phone.trim().replace(/\s+/g, ""),
        email: email.trim(),
        password,
        passwordConfirm,
        otpCode: otpCode.trim(),
      });

      if (!result.success) {
        setErrorMsg(result.error || "Kayıt tamamlanamadı.");
      } else {
        closeAuthModal();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // 4. FORGOT PASSWORD STEP 1 -> SEND OTP
  const handleForgotSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    resetAllFields();

    const cleanTarget = identifier.trim().replace(/\s+/g, "");
    if (!cleanTarget) {
      setErrorMsg("Lütfen kayıtlı telefon numaranızı veya e-posta adresinizi giriniz.");
      return;
    }

    setIsSubmitting(true);
    try {
      const isEmail = cleanTarget.includes("@");
      const res = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send",
          type: isEmail ? "email" : "sms",
          [isEmail ? "email" : "phone"]: cleanTarget,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Doğrulama kodu gönderilemedi.");
      }

      setDemoReceivedCode(data.demoCode || "");
      setForgotStep("reset");
    } catch (err: any) {
      setErrorMsg(err.message || "Bağlantı hatası oluştu.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // 5. FORGOT PASSWORD STEP 2 -> CONFIRM NEW PASSWORD
  const handleForgotResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    resetAllFields();

    if (otpCode.trim().length !== 6) {
      setErrorMsg("Lütfen gelen 6 haneli kodu giriniz.");
      return;
    }
    if (password.length < 8) {
      setErrorMsg("Yeni şifreniz en az 8 karakter olmalıdır.");
      return;
    }
    if (!/[a-zA-ZğüşıöçĞÜŞİÖÇ]/.test(password) || !/[0-9]/.test(password)) {
      setErrorMsg("Yeni şifreniz hem harf hem de rakam içermelidir.");
      return;
    }
    if (password !== passwordConfirm) {
      setErrorMsg("Yeni şifreler eşleşmiyor.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await resetPasswordWithOtp({
        identifier: identifier.trim(),
        otpCode: otpCode.trim(),
        newPassword: password,
        newPasswordConfirm: passwordConfirm,
      });

      if (!result.success) {
        setErrorMsg(result.error || "Şifre güncellenemedi.");
      } else {
        setSuccessMsg("Şifreniz başarıyla yenilendi! Yeni şifrenizle hemen giriş yapabilirsiniz.");
        setTimeout(() => {
          handleTabChange("login");
        }, 1800);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const strength = getPasswordStrength(password);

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
            title="Kapat"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center text-[#d82b7d] mb-3">
            <User className="w-6 h-6 text-white" />
          </div>

          <h3 className="text-xl font-bold font-serif tracking-tight">Miss Betyy Butik</h3>
          <p className="text-xs text-pink-200 mt-1">
            {tab === "login"
              ? "Güvenli Üye Girişi & Hesap Koruması"
              : tab === "register"
              ? "Yeni Müşteri Hesabı Oluşturma"
              : "Şifre Sıfırlama & Güvenlik Doğrulaması"}
          </p>
        </div>

        {/* Tab Switcher */}
        {tab !== "forgot" && (
          <div className="grid grid-cols-2 bg-stone-100 p-1 border-b border-stone-200 text-sm font-semibold">
            <button
              onClick={() => handleTabChange("login")}
              className={`py-2.5 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                tab === "login" ? "bg-white text-stone-900 shadow-xs" : "text-stone-500 hover:text-stone-800"
              }`}
            >
              <LogIn className="w-4 h-4" />
              Giriş Yap
            </button>
            <button
              onClick={() => handleTabChange("register")}
              className={`py-2.5 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                tab === "register" ? "bg-white text-stone-900 shadow-xs" : "text-stone-500 hover:text-stone-800"
              }`}
            >
              <KeyRound className="w-4 h-4" />
              Kayıt Ol
            </button>
          </div>
        )}

        {/* Body Content */}
        <div className="p-6">
          {/* Lockout / Attack Warning Box */}
          {isLocked && (
            <div className="mb-4 bg-rose-50 border border-rose-300 rounded-2xl p-4 text-rose-800 flex items-start gap-3">
              <ShieldAlert className="w-6 h-6 text-rose-600 shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <p className="font-bold text-rose-900">Güvenlik Koruması Devrede (Hesap Kilitlendi)</p>
                <p>
                  5 kez art arda hatalı şifre girildiği için hesabınız{" "}
                  <strong>{lockoutMinutes || 15} dakika süreyle kilitlenmiştir</strong>.
                </p>
                <button
                  type="button"
                  onClick={() => handleTabChange("forgot")}
                  className="font-bold underline text-rose-700 hover:text-rose-900 mt-1 cursor-pointer block"
                >
                  Şifrenizi hemen SMS kodu ile sıfırlayın &rarr;
                </button>
              </div>
            </div>
          )}

          {/* Remaining Attempts Warning */}
          {!isLocked && remainingAttempts !== undefined && remainingAttempts > 0 && remainingAttempts < 5 && (
            <div className="mb-4 bg-amber-50 border border-amber-300 rounded-2xl p-3 text-amber-900 flex items-center gap-2.5 text-xs">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
              <span>
                <strong>Dikkat:</strong> Hatalı şifre. Kalan deneme hakkınız: <strong>{remainingAttempts}</strong>. 5
                hatalı denemede hesabınız 15 dakika kilitlenecektir.
              </span>
            </div>
          )}

          {/* Error Message */}
          {errorMsg && !isLocked && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Success Message */}
          {successMsg && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Demo OTP Banner */}
          {demoReceivedCode && (
            <div className="mb-4 bg-emerald-50 border border-emerald-200 rounded-2xl p-3 text-emerald-900 text-xs flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  SMS Doğrulama Kodu: <strong className="text-base tracking-widest">{demoReceivedCode}</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setOtpCode(demoReceivedCode)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer"
              >
                Kodu Doldur
              </button>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 1: LOGIN FORM */}
          {/* ========================================================= */}
          {tab === "login" && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1.5">
                  Telefon Numarası veya E-posta
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                    <User className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="0532 000 00 00 veya ornek@mail.com"
                    className="w-full pl-10 pr-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#701238] focus:border-transparent transition-all"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-stone-700">Şifre</label>
                  <button
                    type="button"
                    onClick={() => handleTabChange("forgot")}
                    className="text-[11px] text-[#701238] hover:underline font-semibold cursor-pointer"
                  >
                    Şifremi Unuttum?
                  </button>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-10 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#701238] focus:border-transparent transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-stone-400 hover:text-stone-700 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || isLocked}
                className="w-full bg-[#701238] hover:bg-[#590e2c] disabled:opacity-50 text-white font-bold py-3 rounded-xl text-xs transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Güvenli Giriş Yapılıyor...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Güvenli Giriş Yap</span>
                  </>
                )}
              </button>

              <div className="pt-2 text-center text-xs text-stone-500">
                Hesabınız yok mu?{" "}
                <button
                  type="button"
                  onClick={() => handleTabChange("register")}
                  className="font-bold text-[#701238] hover:underline cursor-pointer"
                >
                  Hemen Üye Olun
                </button>
              </div>
            </form>
          )}

          {/* ========================================================= */}
          {/* TAB 2: REGISTER FORM */}
          {/* ========================================================= */}
          {tab === "register" && registerStep === "form" && (
            <form onSubmit={handleRegisterSendOtp} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Ad Soyad</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                    <User className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Adınız Soyadınız"
                    className="w-full pl-10 pr-4 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#701238]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Telefon Numarası</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                    <Phone className="w-4 h-4" />
                  </div>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0532 000 00 00"
                    className="w-full pl-10 pr-4 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#701238]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  E-posta Adresi <span className="text-stone-400 font-normal">(İsteğe bağlı)</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ornek@mail.com"
                    className="w-full pl-10 pr-4 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#701238]"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-stone-700">Şifre Oluştur</label>
                  {password && (
                    <span className={`text-[10px] font-bold ${strength.color}`}>Güç: {strength.label}</span>
                  )}
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="En az 8 karakter, harf ve rakam"
                    className="w-full pl-10 pr-10 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#701238]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-stone-400 hover:text-stone-700 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {/* Strength Bar */}
                {password && (
                  <div className="w-full bg-stone-200 h-1.5 rounded-full mt-1.5 overflow-hidden">
                    <div
                      className={`h-full ${strength.barColor} transition-all duration-300`}
                      style={{ width: `${strength.percentage}%` }}
                    />
                  </div>
                )}
              </div>

              {/* Password Confirm */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-stone-700">Şifre Tekrarı</label>
                  {passwordConfirm && (
                    <span
                      className={`text-[10px] font-bold ${
                        password === passwordConfirm ? "text-emerald-600" : "text-rose-600"
                      }`}
                    >
                      {password === passwordConfirm ? "✓ Eşleşiyor" : "✕ Eşleşmiyor"}
                    </span>
                  )}
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showPasswordConfirm ? "text" : "password"}
                    required
                    value={passwordConfirm}
                    onChange={(e) => setPasswordConfirm(e.target.value)}
                    placeholder="Şifrenizi tekrar giriniz"
                    className="w-full pl-10 pr-10 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#701238]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasswordConfirm(!showPasswordConfirm)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-stone-400 hover:text-stone-700 cursor-pointer"
                  >
                    {showPasswordConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-[#701238] hover:bg-[#590e2c] disabled:opacity-50 text-white font-bold py-2.5 rounded-xl text-xs transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer mt-2"
              >
                {isSubmitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Kod Gönderiliyor...</span>
                  </>
                ) : (
                  <>
                    <Smartphone className="w-4 h-4" />
                    <span>SMS Doğrulama Kodu Al</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* REGISTER STEP 2: SMS OTP */}
          {tab === "register" && registerStep === "otp" && (
            <form onSubmit={handleRegisterFinalize} className="space-y-4">
              <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4 text-center">
                <Smartphone className="w-8 h-8 text-[#701238] mx-auto mb-2" />
                <p className="text-xs font-bold text-stone-800">
                  {phone.trim()} numaralı telefonunuza 6 haneli güvenlik kodu gönderildi.
                </p>
                <p className="text-[11px] text-stone-500 mt-0.5">
                  Hesabınızı güvenceye almak için lütfen gelen kodu giriniz.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1 text-center">
                  6 Haneli Doğrulama Kodu
                </label>
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="••••••"
                  className="w-full py-3 bg-stone-50 border border-stone-200 rounded-xl text-center text-xl tracking-widest font-mono font-bold text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#701238]"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setRegisterStep("form")}
                  className="w-1/3 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold py-2.5 rounded-xl text-xs transition-all cursor-pointer"
                >
                  Geri Dön
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || otpCode.length !== 6}
                  className="w-2/3 bg-[#701238] hover:bg-[#590e2c] disabled:opacity-50 text-white font-bold py-2.5 rounded-xl text-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Kaydediliyor...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Kaydı Tamamla</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* ========================================================= */}
          {/* TAB 3: FORGOT PASSWORD */}
          {/* ========================================================= */}
          {tab === "forgot" && forgotStep === "request" && (
            <form onSubmit={handleForgotSendOtp} className="space-y-4">
              <div className="text-center mb-2">
                <h4 className="font-bold text-stone-800 text-sm">Şifrenizi mi Unuttunuz?</h4>
                <p className="text-xs text-stone-500 mt-1">
                  Kayıtlı telefon numaranızı veya e-postanızı girin, size tek kullanımlık güvenlik kodu gönderelim.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Telefon Numarası veya E-posta
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                    <User className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="0532 000 00 00 veya ornek@mail.com"
                    className="w-full pl-10 pr-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#701238]"
                  />
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleTabChange("login")}
                  className="w-1/3 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold py-2.5 rounded-xl text-xs transition-all cursor-pointer"
                >
                  Geri
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-2/3 bg-[#701238] hover:bg-[#590e2c] disabled:opacity-50 text-white font-bold py-2.5 rounded-xl text-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Gönderiliyor...</span>
                    </>
                  ) : (
                    <>
                      <Smartphone className="w-4 h-4" />
                      <span>Kod Gönder</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {tab === "forgot" && forgotStep === "reset" && (
            <form onSubmit={handleForgotResetPassword} className="space-y-3.5">
              <div className="bg-stone-50 border border-stone-200 rounded-2xl p-3 text-center">
                <p className="text-xs font-bold text-stone-800">
                  {identifier} adresine güvenlik kodu iletildi.
                </p>
                <p className="text-[11px] text-stone-500 mt-0.5">
                  Kodu ve yeni şifrenizi girerek hesabınızı hemen kurtarın.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">6 Haneli Doğrulama Kodu</label>
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="••••••"
                  className="w-full py-2 bg-stone-50 border border-stone-200 rounded-xl text-center text-lg tracking-widest font-mono font-bold text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#701238]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Yeni Şifre</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="En az 8 karakter, harf ve rakam"
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#701238]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Yeni Şifre Tekrarı</label>
                <input
                  type="password"
                  required
                  value={passwordConfirm}
                  onChange={(e) => setPasswordConfirm(e.target.value)}
                  placeholder="Yeni şifrenizi tekrar giriniz"
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#701238]"
                />
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setForgotStep("request")}
                  className="w-1/3 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold py-2.5 rounded-xl text-xs transition-all cursor-pointer"
                >
                  Geri
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-2/3 bg-[#701238] hover:bg-[#590e2c] disabled:opacity-50 text-white font-bold py-2.5 rounded-xl text-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Güncelleniyor...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Şifreyi Yenile & Aç</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* Security Assurance Badge */}
          <div className="mt-5 pt-4 border-t border-stone-100 flex items-center justify-center gap-2 text-stone-500 text-[11px]">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>256-Bit SSL Şifreleme & Brute-Force Saldırı Koruması</span>
          </div>
        </div>
      </div>
    </div>
  );
}
