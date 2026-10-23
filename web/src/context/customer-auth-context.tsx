/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { CustomerUser, CustomerAddress } from "@/types";

interface CustomerAuthContextType {
  customer: CustomerUser | null;
  isAuthenticated: boolean;
  isAuthModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  loginWithPhone: (phone: string, fullName?: string) => Promise<{ success: boolean; error?: string }>;
  registerCustomer: (fullName: string, phone: string, email?: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  saveAddress: (address: CustomerAddress) => void;
}

const CustomerAuthContext = createContext<CustomerAuthContextType | undefined>(undefined);

const STORAGE_KEY = "misbetyy_logged_customer";

export function CustomerAuthProvider({ children }: { children: React.ReactNode }) {
  const [customer, setCustomer] = useState<CustomerUser | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        setCustomer(JSON.parse(stored));
      }
    } catch {}
    setIsHydrated(true);
  }, []);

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

  const loginWithPhone = async (phone: string, fullName?: string) => {
    const cleanPhone = phone.trim().replace(/\s+/g, "");
    if (!cleanPhone || cleanPhone.length < 10) {
      return { success: false, error: "Lütfen geçerli bir telefon numarası giriniz." };
    }

    // Try finding existing users from localStorage DB
    let existingUsers: CustomerUser[] = [];
    try {
      existingUsers = JSON.parse(localStorage.getItem("misbetyy_all_users") || "[]");
    } catch {}

    const found = existingUsers.find((u) => u.phone.replace(/\s+/g, "") === cleanPhone);

    if (found) {
      setCustomer(found);
      setIsAuthModalOpen(false);
      return { success: true };
    }

    // If new phone, create quick account
    const newUser: CustomerUser = {
      id: `usr-${Date.now()}`,
      fullName: fullName?.trim() || "Değerli Müşterimiz",
      phone: cleanPhone,
      email: "",
      savedAddresses: [],
      createdAt: new Date().toISOString()
    };

    existingUsers.push(newUser);
    try {
      localStorage.setItem("misbetyy_all_users", JSON.stringify(existingUsers));
    } catch {}

    setCustomer(newUser);
    setIsAuthModalOpen(false);
    return { success: true };
  };

  const registerCustomer = async (fullName: string, phone: string, email = "") => {
    const cleanPhone = phone.trim().replace(/\s+/g, "");
    if (!fullName.trim()) {
      return { success: false, error: "Lütfen adınızı ve soyadınızı giriniz." };
    }
    if (!cleanPhone || cleanPhone.length < 10) {
      return { success: false, error: "Lütfen geçerli bir telefon numarası giriniz." };
    }

    let existingUsers: CustomerUser[] = [];
    try {
      existingUsers = JSON.parse(localStorage.getItem("misbetyy_all_users") || "[]");
    } catch {}

    const exists = existingUsers.some((u) => u.phone.replace(/\s+/g, "") === cleanPhone);
    if (exists) {
      return loginWithPhone(cleanPhone, fullName);
    }

    const newUser: CustomerUser = {
      id: `usr-${Date.now()}`,
      fullName: fullName.trim(),
      phone: cleanPhone,
      email: email.trim(),
      savedAddresses: [],
      createdAt: new Date().toISOString()
    };

    existingUsers.push(newUser);
    try {
      localStorage.setItem("misbetyy_all_users", JSON.stringify(existingUsers));
    } catch {}

    setCustomer(newUser);
    setIsAuthModalOpen(false);
    return { success: true };
  };

  const logout = () => {
    setCustomer(null);
  };

  const saveAddress = (addr: CustomerAddress) => {
    if (!customer) return;
    const currentAddresses = customer.savedAddresses || [];
    const updated = {
      ...customer,
      savedAddresses: [addr, ...currentAddresses.slice(0, 4)]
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
        loginWithPhone,
        registerCustomer,
        logout,
        saveAddress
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
