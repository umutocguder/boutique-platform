/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  X,
  User,
  Mail,
  CheckCircle2,
  ShieldCheck,
  ShieldAlert,
  LogIn,
  KeyRound,
  Eye,
  EyeOff,
  Lock,
  RefreshCw,
  AlertTriangle,
} from "lucide-react";
import { useCustomerAuth, CaptchaChallenge } from "@/context/customer-auth-context";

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
    fetchCaptcha,
    loginWithPassword,
    registerWithPassword,
    verifyEmailCode,
    resendVerificationCode,
    requestPasswordReset,
    resetPasswordWithOtp,
  } = useCustomerAuth();

  const [tab, setTab] = useState<"login" | "register" | "forgot">("login");
  const [registerStep, setRegisterStep] = useState<"form" | "otp">("form");
  const [forgotStep, setForgotStep] = useState<"request" | "reset">("request");

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [demoReceivedCode, setDemoReceivedCode] = useState("");
  const [websiteHoneypot, setWebsiteHoneypot] = useState("");

  const [captcha, setCaptcha] = useState<CaptchaChallenge | null>(null);
  const [captchaAnswer, setCaptchaAnswer] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordConfirm, setShowPasswordConfirm] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [lockoutMinutes, setLockoutMinutes] = useState<number | undefined>(undefined);
  const [remainingAttempts, setRemainingAttempts] = useState<number | undefined>(undefined);

  const reloadCaptcha = useCallback(async () => {
    setCaptchaAnswer("");
    const challenge = await fetchCaptcha();
    setCaptcha(challenge);
  }, [fetchCaptcha]);

  useEffect(() => {
    if (isAuthModalOpen) {
      reloadCaptcha();
    }
  }, [isAuthModalOpen, tab, registerStep, forgotStep, reloadCaptcha]);

  if (!isAuthModalOpen) return null;

  const resetMessages = () => {
    setErrorMsg("");
    setSuccessMsg("");
    setIsLocked(false);
    setLockoutMinutes(undefined);
    setRemainingAttempts(undefined);
  };

  const handleTabChange = (newTab: "login" | "register" | "forgot") => {
    resetMessages();
    setOtpCode("");
    setDemoReceivedCode("");
    setTab(newTab);
    setRegisterStep("form");
    setForgotStep("request");
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setErrorMsg("Lütfen geçerli bir e-posta adresi giriniz.");
      return;
    }
    if (!password) {
      setErrorMsg("Lütfen şifrenizi giriniz.");
      return;
    }
    if (!captcha || !captchaAnswer.trim()) {
      setErrorMsg("Lütfen güvenlik sorusunu yanıtlayınız.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await loginWithPassword({
        email: cleanEmail,
        password,
        captchaToken: captcha.token,
        captchaAnswer: captchaAnswer.trim(),
        website: websiteHoneypot,
      });

      if (!result.success) {
        await reloadCaptcha();
        if (result.needsVerification) {
          setEmail(result.email || cleanEmail);
          setDemoReceivedCode(result.demoCode || "");
          setTab("register");
          setRegisterStep("otp");
          setErrorMsg(result.error || "Hesabınızı etkinleştirmek için e-posta doğrulama kodunu giriniz.");
          return;
        }
        setErrorMsg(result.error || "Giriş başarısız oldu.");
        if (result.isLocked) {
          setIsLocked(true);
          setLockoutMinutes(result.remainingMinutes || 15);
        } else if (result.remainingAttempts !== undefined) {
          setRemainingAttempts(result.remainingAttempts);
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegisterSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    if (!fullName.trim() || fullName.trim().length < 2) {
      setErrorMsg("Lütfen adınızı ve soyadınızı giriniz.");
      return;
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setErrorMsg("Lütfen geçerli bir e-posta adresi giriniz.");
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
    if (!captcha || !captchaAnswer.trim()) {
      setErrorMsg("Lütfen güvenlik sorusunu yanıtlayınız.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await registerWithPassword({
        fullName: fullName.trim(),
        email: cleanEmail,
        password,
        passwordConfirm,
        captchaToken: captcha.token,
        captchaAnswer: captchaAnswer.trim(),
        website: websiteHoneypot,
      });

      if (!result.success) {
        await reloadCaptcha();
        setErrorMsg(result.error || "Kayıt işlemi başlatılamadı.");
        return;
      }

      setDemoReceivedCode(result.demoCode || "");
      setOtpCode("");
      setRegisterStep("otp");
      setSuccessMsg("6 haneli doğrulama kodu e-posta adresinize gönderildi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegisterVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    if (otpCode.trim().length !== 6) {
      setErrorMsg("Lütfen e-posta adresinize gelen 6 haneli doğrulama kodunu giriniz.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await verifyEmailCode({
        email: email.trim().toLowerCase(),
        code: otpCode.trim(),
      });

      if (!result.success) {
        setErrorMsg(result.error || "Doğrulama kodu geçersiz veya süresi dolmuş.");
        if (result.isLocked) {
          setIsLocked(true);
          setLockoutMinutes(result.remainingMinutes || 15);
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendRegisterCode = async () => {
    resetMessages();
    const freshCaptcha = await fetchCaptcha();
    if (!freshCaptcha) {
      setErrorMsg("Güvenlik sorusu yüklenemedi. Lütfen tekrar deneyin.");
      return;
    }
    setCaptcha(freshCaptcha);
    if (!captchaAnswer.trim()) {
      setErrorMsg("Yeni kod istemek için aşağıdaki güvenlik sorusunu yanıtlayıp tekrar tıklayınız.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await resendVerificationCode({
        email: email.trim().toLowerCase(),
        captchaToken: captcha?.token || freshCaptcha.token,
        captchaAnswer: captchaAnswer.trim(),
        website: websiteHoneypot,
      });
      await reloadCaptcha();
      if (!result.success) {
        setErrorMsg(result.error || "Yeni kod gönderilemedi.");
      } else {
        if (result.demoCode) setDemoReceivedCode(result.demoCode);
        setSuccessMsg(result.message || "Yeni doğrulama kodu e-posta adresinize gönderildi.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setErrorMsg("Lütfen kayıtlı e-posta adresinizi giriniz.");
      return;
    }
    if (!captcha || !captchaAnswer.trim()) {
      setErrorMsg("Lütfen güvenlik sorusunu yanıtlayınız.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await requestPasswordReset({
        email: cleanEmail,
        captchaToken: captcha.token,
        captchaAnswer: captchaAnswer.trim(),
        website: websiteHoneypot,
      });

      await reloadCaptcha();

      if (!result.success) {
        setErrorMsg(result.error || "Şifre sıfırlama kodu gönderilemedi.");
        return;
      }

      setDemoReceivedCode(result.demoCode || "");
      setOtpCode("");
      setPassword("");
      setPasswordConfirm("");
      setForgotStep("reset");
      setSuccessMsg(result.message || "E-posta adresinize 6 haneli şifre sıfırlama kodu gönderildi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    if (otpCode.trim().length !== 6) {
      setErrorMsg("Lütfen e-posta adresinize gelen 6 haneli kodu giriniz.");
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
      setErrorMsg("Yeni şifreler birbiriyle eşleşmiyor.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await resetPasswordWithOtp({
        email: email.trim().toLowerCase(),
        code: otpCode.trim(),
        newPassword: password,
        newPasswordConfirm: passwordConfirm,
      });

      if (!result.success) {
        setErrorMsg(result.error || "Şifre güncellenemedi.");
        if (result.isLocked) {
          setIsLocked(true);
          setLockoutMinutes(result.remainingMinutes || 15);
        }
        return;
      }

      setDemoReceivedCode("");
      setOtpCode("");
      setPassword("");
      setPasswordConfirm("");
      setTab("login");
      setForgotStep("request");
      setSuccessMsg("Şifreniz başarıyla güncellendi ve hesap kilidiniz kaldırıldı. Yeni şifrenizle giriş yapabilirsiniz.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const strength = getPasswordStrength(password);

  const renderCaptchaField = () => (
    <div className="bg-stone-50 border border-stone-200 rounded-xl p-3 space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-xs font-bold text-stone-700 flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#701238]" />
          <span>Güvenlik Doğrulaması</span>
        </label>
        <button
          type="button"
          onClick={reloadCaptcha}
          className="text-[11px] text-stone-500 hover:text-[#701238] flex items-center gap-1 cursor-pointer"
        >
          <RefreshCw className="w-3 h-3" />
          <span>Yenile</span>
        </button>
      </div>
      <div className="flex items-center gap-2">
        <div className="px-3 py-2 bg-white border border-stone-200 rounded-lg font-mono font-bold text-sm text-[#701238] select-none shrink-0">
          {captcha ? `${captcha.question} = ?` : "..."}
        </div>
        <input
          type="text"
          inputMode="numeric"
          required
          value={captchaAnswer}
          onChange={(e) => setCaptchaAnswer(e.target.value.replace(/[^0-9-]/g, ""))}
          placeholder="Sonucu yazınız"
          className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-xs text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#701238]"
        />
      </div>
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        value={websiteHoneypot}
        onChange={(e) => setWebsiteHoneypot(e.target.value)}
        className="hidden"
        aria-hidden="true"
      />
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        onClick={closeAuthModal}
        className="absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
      />

      <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-stone-200 overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-200 max-h-[92vh] overflow-y-auto">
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
              ? "E-posta ile Güvenli Üye Girişi"
              : tab === "register"
              ? registerStep === "otp"
                ? "E-posta Adresi Doğrulama"
                : "Yeni Müşteri Hesabı Oluşturma"
              : "E-posta ile Şifre Sıfırlama"}
          </p>
        </div>

        {tab !== "forgot" && (
          <div className="grid grid-cols-2 bg-stone-100 p-1 border-b border-stone-200 text-sm font-semibold">
            <button
              type="button"
              onClick={() => handleTabChange("login")}
              className={`py-2.5 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                tab === "login" ? "bg-white text-stone-900 shadow-xs" : "text-stone-500 hover:text-stone-800"
              }`}
            >
              <LogIn className="w-4 h-4" />
              Giriş Yap
            </button>
            <button
              type="button"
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

        <div className="p-6">
          {isLocked && (
            <div className="mb-4 bg-rose-50 border border-rose-300 rounded-2xl p-4 text-rose-800 flex items-start gap-3">
              <ShieldAlert className="w-6 h-6 text-rose-600 shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <p className="font-bold text-rose-900">Güvenlik Koruması Devrede (Hesap Kilitlendi)</p>
                <p>
                  5 kez art arda hatalı deneme yapıldığı için erişim{" "}
                  <strong>{lockoutMinutes || 15} dakika süreyle kilitlenmiştir</strong>.
                </p>
                <button
                  type="button"
                  onClick={() => handleTabChange("forgot")}
                  className="font-bold underline text-rose-700 hover:text-rose-900 mt-1 cursor-pointer block"
                >
                  Şifrenizi hemen e-posta kodu ile sıfırlayın &rarr;
                </button>
              </div>
            </div>
          )}

          {!isLocked && remainingAttempts !== undefined && remainingAttempts > 0 && remainingAttempts < 5 && (
            <div className="mb-4 bg-amber-50 border border-amber-300 rounded-2xl p-3 text-amber-900 flex items-center gap-2.5 text-xs">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
              <span>
                <strong>Dikkat:</strong> Hatalı giriş denemesi. Kalan hakkınız: <strong>{remainingAttempts}</strong>. 5
                hatalı denemede hesabınız 15 dakika kilitlenecektir.
              </span>
            </div>
          )}

          {errorMsg && !isLocked && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {demoReceivedCode && (
            <div className="mb-4 bg-emerald-50 border border-emerald-200 rounded-2xl p-3 text-emerald-900 text-xs flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  E-posta Doğrulama Kodu: <strong className="text-base tracking-widest font-mono">{demoReceivedCode}</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setOtpCode(demoReceivedCode)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer"
              >
                Kodu Doldur
              </button>
            </div>
          )}

          {tab === "login" && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1.5">E-posta Adresi</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ornek@mail.com"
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

              {renderCaptchaField()}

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
                <label className="block text-xs font-bold text-stone-700 mb-1">E-posta Adresi</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ornek@mail.com"
                    className="w-full pl-10 pr-4 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#701238]"
                  />
                </div>
              </div>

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
                {password && (
                  <div className="w-full bg-stone-200 h-1.5 rounded-full mt-1.5 overflow-hidden">
                    <div
                      className={`h-full ${strength.barColor} transition-all duration-300`}
                      style={{ width: `${strength.percentage}%` }}
                    />
                  </div>
                )}
              </div>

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

              {renderCaptchaField()}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-[#701238] hover:bg-[#590e2c] disabled:opacity-50 text-white font-bold py-2.5 rounded-xl text-xs transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer mt-2"
              >
                {isSubmitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Doğrulama Kodu Gönderiliyor...</span>
                  </>
                ) : (
                  <>
                    <Mail className="w-4 h-4" />
                    <span>E-posta Doğrulama Kodu Gönder</span>
                  </>
                )}
              </button>
            </form>
          )}

          {tab === "register" && registerStep === "otp" && (
            <form onSubmit={handleRegisterVerifyOtp} className="space-y-4">
              <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4 text-center">
                <Mail className="w-8 h-8 text-[#701238] mx-auto mb-2" />
                <p className="text-xs font-bold text-stone-800">
                  {email.trim()} adresine 6 haneli doğrulama kodu gönderildi.
                </p>
                <p className="text-[11px] text-stone-500 mt-0.5">
                  Hesabınızı etkinleştirmek için lütfen gelen 6 haneli kodu giriniz.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1 text-center">
                  6 Haneli E-posta Doğrulama Kodu
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="000000"
                  className="w-full py-3 bg-stone-50 border border-stone-200 rounded-xl text-center text-xl tracking-widest font-mono font-bold text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#701238]"
                />
              </div>

              {renderCaptchaField()}

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => setRegisterStep("form")}
                  className="text-stone-500 hover:text-stone-800 font-semibold cursor-pointer"
                >
                  &larr; Bilgileri Düzenle
                </button>
                <button
                  type="button"
                  onClick={handleResendRegisterCode}
                  disabled={isSubmitting}
                  className="text-[#701238] hover:underline font-bold cursor-pointer"
                >
                  Tekrar Kod Gönder
                </button>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || otpCode.length !== 6}
                className="w-full bg-[#701238] hover:bg-[#590e2c] disabled:opacity-50 text-white font-bold py-2.5 rounded-xl text-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Doğrulanıyor...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>E-postayı Doğrula ve Hesabı Aç</span>
                  </>
                )}
              </button>
            </form>
          )}

          {tab === "forgot" && forgotStep === "request" && (
            <form onSubmit={handleForgotSendOtp} className="space-y-4">
              <div className="text-center mb-2">
                <h4 className="font-bold text-stone-800 text-sm">Şifrenizi mi Unuttunuz?</h4>
                <p className="text-xs text-stone-500 mt-1">
                  Kayıtlı e-posta adresinizi girin, size 6 haneli tek kullanımlık şifre sıfırlama kodu gönderelim.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Kayıtlı E-posta Adresi</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ornek@mail.com"
                    className="w-full pl-10 pr-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#701238]"
                  />
                </div>
              </div>

              {renderCaptchaField()}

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
                      <Mail className="w-4 h-4" />
                      <span>Sıfırlama Kodu Gönder</span>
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
                  {email.trim()} adresine güvenlik kodu iletildi.
                </p>
                <p className="text-[11px] text-stone-500 mt-0.5">
                  6 haneli kodu ve yeni şifrenizi girerek hesabınızı hemen kurtarın.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1 text-center">
                  6 Haneli Doğrulama Kodu
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="000000"
                  className="w-full py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-center text-lg tracking-widest font-mono font-bold text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#701238]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-stone-700">Yeni Şifre</label>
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
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Yeni Şifre Tekrarı</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showPasswordConfirm ? "text" : "password"}
                    required
                    value={passwordConfirm}
                    onChange={(e) => setPasswordConfirm(e.target.value)}
                    placeholder="Yeni şifrenizi tekrar giriniz"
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
                  disabled={isSubmitting || otpCode.length !== 6}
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
                      <span>Şifreyi Güncelle</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>

        <div className="bg-stone-50 px-6 py-3 border-t border-stone-200 flex items-center justify-between text-[11px] text-stone-500">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>PBKDF2 Şifreleme & Brute-Force Koruması</span>
          </div>
          <span className="font-semibold text-stone-600">256-Bit SSL</span>
        </div>
      </div>
    </div>
  );
}
