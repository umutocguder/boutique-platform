/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { CustomerUser, CustomerAddress } from "@/types";

export interface CaptchaChallenge {
  token: string;
  question: string;
}

export interface AuthActionResponse {
  success: boolean;
  error?: string;
  message?: string;
  isLocked?: boolean;
  remainingAttempts?: number;
  remainingMinutes?: number;
  needsVerification?: boolean;
  email?: string;
  captchaRequired?: boolean;
}

interface CustomerAuthContextType {
  customer: CustomerUser | null;
  isAuthenticated: boolean;
  isAuthModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  fetchCaptcha: () => Promise<CaptchaChallenge | null>;
  loginWithPassword: (input: {
    email: string;
    password: string;
    captchaToken?: string;
    captchaAnswer?: string;
    website?: string;
  }) => Promise<AuthActionResponse>;
  registerWithPassword: (input: {
    fullName: string;
    email: string;
    password: string;
    passwordConfirm: string;
    captchaToken?: string;
    captchaAnswer?: string;
    website?: string;
  }) => Promise<AuthActionResponse>;
  verifyEmailCode: (input: { email: string; code: string }) => Promise<AuthActionResponse>;
  resendVerificationCode: (input: {
    email: string;
    captchaToken?: string;
    captchaAnswer?: string;
    website?: string;
  }) => Promise<AuthActionResponse>;
  requestPasswordReset: (input: {
    email: string;
    captchaToken?: string;
    captchaAnswer?: string;
    website?: string;
  }) => Promise<AuthActionResponse>;
  resetPasswordWithOtp: (input: {
    email: string;
    code: string;
    newPassword: string;
    newPasswordConfirm: string;
  }) => Promise<AuthActionResponse>;
  logout: () => Promise<void>;
  saveAddress: (address: CustomerAddress) => Promise<{ success: boolean; error?: string }>;
  refreshCustomer: () => Promise<void>;
}

const CustomerAuthContext = createContext<CustomerAuthContextType | undefined>(undefined);

export function CustomerAuthProvider({ children }: { children: React.ReactNode }) {
  const [customer, setCustomer] = useState<CustomerUser | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  const refreshCustomer = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        if (data.authenticated && data.customer) {
          setCustomer(data.customer);
          return;
        }
      }
      setCustomer(null);
    } catch {
      setCustomer(null);
    }
  }, []);

  useEffect(() => {
    refreshCustomer();
  }, [refreshCustomer]);

  const fetchCaptcha = useCallback(async (): Promise<CaptchaChallenge | null> => {
    try {
      const res = await fetch("/api/auth/captcha", {
        method: "GET",
        cache: "no-store",
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (typeof data.token === "string" && typeof data.question === "string") {
        return { token: data.token, question: data.question };
      }
      return null;
    } catch {
      return null;
    }
  }, []);

  const loginWithPassword = async (input: {
    email: string;
    password: string;
    captchaToken?: string;
    captchaAnswer?: string;
    website?: string;
  }): Promise<AuthActionResponse> => {
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(input),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return {
          success: false,
          error: data.error || "Giriş başarısız oldu.",
          isLocked: data.isLocked || false,
          remainingAttempts: data.remainingAttempts,
          remainingMinutes: data.remainingMinutes,
          needsVerification: data.needsVerification || false,
          email: data.email || input.email,
          captchaRequired: data.captchaRequired || false,
        };
      }
      setCustomer(data.customer);
      setIsAuthModalOpen(false);
      return { success: true };
    } catch {
      return { success: false, error: "Bağlantı hatası oluştu. Lütfen tekrar deneyiniz." };
    }
  };

  const registerWithPassword = async (input: {
    fullName: string;
    email: string;
    password: string;
    passwordConfirm: string;
    captchaToken?: string;
    captchaAnswer?: string;
    website?: string;
  }): Promise<AuthActionResponse> => {
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(input),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return {
          success: false,
          error: data.error || "Kayıt işlemi başarısız oldu.",
          isLocked: data.isLocked || false,
          captchaRequired: data.captchaRequired || false,
        };
      }
      if (data.customer && data.needsVerification === false) {
        setCustomer(data.customer);
        setIsAuthModalOpen(false);
      }
      return {
        success: true,
        needsVerification: data.needsVerification !== false,
        email: data.email || input.email,
        message: data.message,
      };
    } catch {
      return { success: false, error: "Bağlantı hatası oluştu. Lütfen tekrar deneyiniz." };
    }
  };

  const verifyEmailCode = async (input: { email: string; code: string }): Promise<AuthActionResponse> => {
    try {
      const res = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(input),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return {
          success: false,
          error: data.error || "Doğrulama kodu geçersiz.",
          isLocked: data.isLocked || false,
          remainingMinutes: data.remainingMinutes,
        };
      }
      setCustomer(data.customer);
      setIsAuthModalOpen(false);
      return { success: true };
    } catch {
      return { success: false, error: "Bağlantı hatası oluştu. Lütfen tekrar deneyiniz." };
    }
  };

  const resendVerificationCode = async (input: {
    email: string;
    captchaToken?: string;
    captchaAnswer?: string;
    website?: string;
  }): Promise<AuthActionResponse> => {
    try {
      const res = await fetch("/api/auth/resend-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(input),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return {
          success: false,
          error: data.error || "Doğrulama kodu gönderilemedi.",
          captchaRequired: data.captchaRequired || false,
        };
      }
      return {
        success: true,
        message: data.message || "Yeni doğrulama kodu gönderildi.",
      };
    } catch {
      return { success: false, error: "Bağlantı hatası oluştu. Lütfen tekrar deneyiniz." };
    }
  };

  const requestPasswordReset = async (input: {
    email: string;
    captchaToken?: string;
    captchaAnswer?: string;
    website?: string;
  }): Promise<AuthActionResponse> => {
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(input),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return {
          success: false,
          error: data.error || "Şifre sıfırlama kodu gönderilemedi.",
          captchaRequired: data.captchaRequired || false,
        };
      }
      return {
        success: true,
        message: data.message || "Şifre sıfırlama kodu e-posta adresinize gönderildi.",
      };
    } catch {
      return { success: false, error: "Bağlantı hatası oluştu. Lütfen tekrar deneyiniz." };
    }
  };

  const resetPasswordWithOtp = async (input: {
    email: string;
    code: string;
    newPassword: string;
    newPasswordConfirm: string;
  }): Promise<AuthActionResponse> => {
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(input),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return {
          success: false,
          error: data.error || "Şifre sıfırlanamadı.",
          isLocked: data.isLocked || false,
          remainingMinutes: data.remainingMinutes,
        };
      }
      return {
        success: true,
        message: data.message || "Şifreniz güncellendi.",
      };
    } catch {
      return { success: false, error: "Bağlantı hatası oluştu. Lütfen tekrar deneyiniz." };
    }
  };

  const logout = async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });
    } catch {}
    setCustomer(null);
  };

  const saveAddress = async (addr: CustomerAddress): Promise<{ success: boolean; error?: string }> => {
    try {
      const res = await fetch("/api/auth/address", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(addr),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (data.customer) {
          setCustomer(data.customer);
        }
        return { success: true };
      }
      return { success: false, error: data.error || "Adres kaydedilemedi." };
    } catch {
      return { success: false, error: "Bağlantı hatası oluştu. Lütfen tekrar deneyiniz." };
    }
  };

  return (
    <CustomerAuthContext.Provider
      value={{
        customer,
        isAuthenticated: !!customer,
        isAuthModalOpen,
        openAuthModal: () => setIsAuthModalOpen(true),
        closeAuthModal: () => setIsAuthModalOpen(false),
        fetchCaptcha,
        loginWithPassword,
        registerWithPassword,
        verifyEmailCode,
        resendVerificationCode,
        requestPasswordReset,
        resetPasswordWithOtp,
        logout,
        saveAddress,
        refreshCustomer,
      }}
    >
      {children}
    </CustomerAuthContext.Provider>
  );
}

export function useCustomerAuth() {
  const context = useContext(CustomerAuthContext);
  if (!context) {
    throw new Error("useCustomerAuth must be used within a CustomerAuthProvider");
  }
  return context;
}
