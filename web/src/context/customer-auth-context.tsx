/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { CustomerUser, CustomerAddress } from "@/types";

interface CustomerAuthContextType {
  customer: CustomerUser | null;
  isAuthenticated: boolean;
  isAuthModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  loginWithPassword: (
    identifier: string,
    password: string
  ) => Promise<{
    success: boolean;
    error?: string;
    isLocked?: boolean;
    remainingAttempts?: number;
    remainingMinutes?: number;
  }>;
  registerWithPassword: (data: {
    fullName: string;
    phone: string;
    email?: string;
    password: string;
    passwordConfirm: string;
    otpCode?: string;
  }) => Promise<{ success: boolean; error?: string }>;
  resetPasswordWithOtp: (data: {
    identifier: string;
    otpCode: string;
    newPassword: string;
    newPasswordConfirm: string;
  }) => Promise<{ success: boolean; error?: string }>;
  loginWithPhone: (phone: string, fullName?: string) => Promise<{ success: boolean; error?: string }>;
  registerCustomer: (fullName: string, phone: string, email?: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  saveAddress: (address: CustomerAddress) => void;
  refreshCustomer: () => Promise<void>;
}

const CustomerAuthContext = createContext<CustomerAuthContextType | undefined>(undefined);

const STORAGE_KEY = "misbetyy_logged_customer";
const TOKEN_KEY = "misbetyy_customer_token";

export function CustomerAuthProvider({ children }: { children: React.ReactNode }) {
  const [customer, setCustomer] = useState<CustomerUser | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);

  const refreshCustomer = useCallback(async () => {
    try {
      const storedToken = localStorage.getItem(TOKEN_KEY);
      const headers: Record<string, string> = {};
      if (storedToken) {
        headers["Authorization"] = `Bearer ${storedToken}`;
      }

      const res = await fetch("/api/auth/me", { headers });
      if (res.ok) {
        const data = await res.json();
        if (data.authenticated && data.customer) {
          setCustomer(data.customer);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(data.customer));
          return;
        }
      }
    } catch {}

    // Fallback to local storage if network fails
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        setCustomer(JSON.parse(stored));
      }
    } catch {}
  }, []);

  useEffect(() => {
    refreshCustomer().finally(() => setIsHydrated(true));
  }, [refreshCustomer]);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      if (customer) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(customer));
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {}
  }, [customer, isHydrated]);

  /**
   * Secure Login using Password with Brute-Force & Lockout Protection
   */
  const loginWithPassword = async (identifier: string, password: string) => {
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        return {
          success: false,
          error: data.error || "Giriş başarısız oldu.",
          isLocked: data.isLocked || false,
          remainingAttempts: data.remainingAttempts,
          remainingMinutes: data.remainingMinutes,
        };
      }

      // Success
      if (data.token) {
        try {
          localStorage.setItem(TOKEN_KEY, data.token);
        } catch {}
      }
      setCustomer(data.customer);
      setIsAuthModalOpen(false);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: "Bağlantı hatası oluştu. Lütfen tekrar deneyiniz." };
    }
  };

  /**
   * Secure Register with Password and optional SMS OTP
   */
  const registerWithPassword = async (data: {
    fullName: string;
    phone: string;
    email?: string;
    password: string;
    passwordConfirm: string;
    otpCode?: string;
  }) => {
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      const resData = await res.json();
      if (!res.ok || !resData.success) {
        return { success: false, error: resData.error || "Kayıt işlemi başarısız oldu." };
      }

      if (resData.token) {
        try {
          localStorage.setItem(TOKEN_KEY, resData.token);
        } catch {}
      }
      setCustomer(resData.customer);
      setIsAuthModalOpen(false);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: "Bağlantı hatası oluştu. Lütfen tekrar deneyiniz." };
    }
  };

  /**
   * Password Reset with Verified SMS OTP
   */
  const resetPasswordWithOtp = async (data: {
    identifier: string;
    otpCode: string;
    newPassword: string;
    newPasswordConfirm: string;
  }) => {
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      const resData = await res.json();
      if (!res.ok || !resData.success) {
        return { success: false, error: resData.error || "Şifre sıfırlanamadı." };
      }

      return { success: true };
    } catch (err: any) {
      return { success: false, error: "Bağlantı hatası oluştu. Lütfen tekrar deneyiniz." };
    }
  };

  /**
   * Backwards-compatible quick phone login
   */
  const loginWithPhone = async (phone: string, fullName?: string) => {
    return loginWithPassword(phone, "defaultPass123");
  };

  /**
   * Backwards-compatible quick register
   */
  const registerCustomer = async (fullName: string, phone: string, email = "") => {
    return registerWithPassword({
      fullName,
      phone,
      email,
      password: "defaultPass123",
      passwordConfirm: "defaultPass123",
    });
  };

  /**
   * Secure Logout: calls backend endpoint, deletes cookies and local storage
   */
  const logout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {}
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
    setCustomer(null);
  };

  const saveAddress = (addr: CustomerAddress) => {
    if (!customer) return;
    const currentAddresses = customer.savedAddresses || [];
    const updated = {
      ...customer,
      savedAddresses: [addr, ...currentAddresses.slice(0, 4)],
    };
    setCustomer(updated);
  };

  return (
    <CustomerAuthContext.Provider
      value={{
        customer,
        isAuthenticated: !!customer,
        isAuthModalOpen,
        openAuthModal: () => setIsAuthModalOpen(true),
        closeAuthModal: () => setIsAuthModalOpen(false),
        loginWithPassword,
        registerWithPassword,
        resetPasswordWithOtp,
        loginWithPhone,
        registerCustomer,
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
