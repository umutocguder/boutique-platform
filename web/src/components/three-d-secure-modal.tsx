/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

"use client";

import React, { useState, useEffect } from "react";
import { ShieldCheck, Lock, Smartphone, AlertCircle, CheckCircle2, ArrowRight } from "lucide-react";

interface ThreeDSecureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  orderNumber: string;
  totalAmount: number;
  phone: string;
}

export default function ThreeDSecureModal({
  isOpen,
  onClose,
  onSuccess,
  orderNumber,
  totalAmount,
  phone
}: ThreeDSecureModalProps) {
  const [smsCode, setSmsCode] = useState("");
  const [expectedCode, setExpectedCode] = useState("");
  const [timeLeft, setTimeLeft] = useState(180); // 3 minutes
  const [isVerifying, setIsVerifying] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // Mask phone number for security display (e.g., 0532 *** ** 85)
  const maskedPhone = phone.length >= 10
    ? `${phone.slice(0, 4)} *** ** ${phone.slice(-2)}`
    : "05** *** ** **";

  useEffect(() => {
    if (!isOpen) return;

    // Generate simulated bank 3D secure code
    const mockBankOtp = String(Math.floor(100000 + Math.random() * 900000));
    setExpectedCode(mockBankOtp);
    setTimeLeft(180);
    setSmsCode("");
    setErrorMessage("");

    const timer = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(timer);
  }, [isOpen]);

  if (!isOpen) return null;

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");

    if (smsCode.trim() !== expectedCode) {
      setErrorMessage("Girdiğiniz 3D Secure onay şifresi hatalıdır. Lütfen kontrol ediniz.");
      return;
    }

    setIsVerifying(true);
    setTimeout(() => {
      setIsVerifying(false);
      onSuccess();
    }, 1200);
  };

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/70 backdrop-blur-xs" />

      {/* 3D Secure Bank Gateway Simulation Box */}
      <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-stone-200 overflow-hidden z-10 animate-in fade-in zoom-in-95">
        {/* Bank Header Bar */}
        <div className="bg-[#1e293b] text-white p-5 flex items-center justify-between border-b border-slate-700">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold tracking-tight">3D Secure Doğrulama</h3>
              <p className="text-[10px] text-slate-400">BKM Express / Banka Onay Ekranı</p>
            </div>
          </div>
          <span className="text-xs font-mono font-bold bg-slate-800 text-slate-300 px-2 py-1 rounded">
            {orderNumber}
          </span>
        </div>

        {/* Merchant & Payment Info */}
        <div className="bg-slate-50 p-4 border-b border-slate-200 text-xs text-slate-700 space-y-1">
          <div className="flex justify-between">
            <span className="text-slate-500">İşyeri Adı:</span>
            <strong className="text-slate-900">Miss Betyy Butik</strong>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">İşlem Tutarı:</span>
            <strong className="text-[#d82b7d] font-bold text-sm">{totalAmount.toLocaleString("tr-TR")},00 ₺</strong>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Kart Sahibi Telefonu:</span>
            <span className="font-mono text-slate-800">{maskedPhone}</span>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleVerify} className="p-6 space-y-5">
          <div className="text-center space-y-1">
            <div className="w-12 h-12 bg-pink-100 text-[#d82b7d] rounded-2xl flex items-center justify-center mx-auto mb-2">
              <Smartphone className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-bold text-slate-900">SMS Şifrenizi Giriniz</h4>
            <p className="text-xs text-slate-500 max-w-xs mx-auto">
              Bankanız tarafından <strong>{maskedPhone}</strong> nolu cep telefonunuza gönderilen 6 haneli onay kodunu giriniz.
            </p>
          </div>

          {/* Test & Simulation Notice Banner */}
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 text-center space-y-1">
            <span className="font-bold block">🔐 Banka 3D Test SMS Kodu:</span>
            <span className="font-mono text-lg font-black tracking-widest text-amber-700 bg-white px-3 py-0.5 rounded border border-amber-300 inline-block">
              {expectedCode}
            </span>
            <p className="text-[10px] text-amber-700">
              (Gerçek Sanal POS API anahtarları tanımlandığında doğrudan bankanızın kendi iFrame ekranı açılır.)
            </p>
          </div>

          {errorMessage && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1 text-center">
              6 Haneli Doğrulama Kodu
            </label>
            <input
              type="text"
              required
              maxLength={6}
              value={smsCode}
              onChange={(e) => setSmsCode(e.target.value.replace(/\D/g, ""))}
              placeholder="000000"
              className="w-full text-center text-2xl font-mono tracking-widest font-bold py-2.5 bg-slate-50 border-2 border-slate-300 rounded-xl outline-none focus:border-[#d82b7d] focus:bg-white text-slate-900"
            />
          </div>

          {/* Timer & Buttons */}
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Kalan Süre:</span>
            <span className="font-mono font-bold text-rose-600">
              {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
            </span>
          </div>

          <div className="space-y-2 pt-2">
            <button
              type="submit"
              disabled={isVerifying || smsCode.length < 6}
              className="w-full py-3 bg-[#1e293b] hover:bg-slate-800 disabled:bg-slate-300 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer"
            >
              {isVerifying ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>3D Secure Doğrulanıyor...</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4 text-emerald-400" />
                  <span>Onayla ve Ödemeyi Tamamla</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              disabled={isVerifying}
              className="w-full py-2 text-xs text-slate-500 hover:text-slate-800 transition-colors"
            >
              İptal Et ve Alışverişe Dön
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
