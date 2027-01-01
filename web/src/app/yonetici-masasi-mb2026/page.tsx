/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

"use client";

import { HopemLogo } from "@/components/hopem-logo";
import { useState, useEffect, Fragment } from "react";
import { 
  ShoppingBag, 
  Sparkles, 
  Plus, 
  Clock, 
  ExternalLink,
  CheckCircle2,
  MapPin,
  Phone,
  Lock,
  LogOut,
  Sliders,
  Settings,
  Package,
  Activity,
  Trash2,
  Edit,
  Save,
  RotateCcw,
  AlertTriangle,
  FileText,
  ShieldCheck,
  Eye,
  EyeOff,
  Upload,
  Image as ImageIcon,
  Link as LinkIcon,
  X,
  Check,
  Layers,
  Palette,
  User,
  CreditCard,
  ArrowLeftRight,
  Undo2,
  Filter,
  KeyRound,
  Truck,
  ArrowUp,
  ArrowDown,
  Tag,
  Star,
  Search
} from "lucide-react";
import Link from "next/link";
import { 
  getBoutiqueSettings, 
  getBoutiqueSettingsAsync,
  saveBoutiqueSettingsAsync,
  getStoreProducts, 
  getStoreProductsAsync,
  saveStoreProductsAsync,
  computeStockDeltas,
  resetStoreToDefaultsAsync, 
  BoutiqueSettings, 
  StoreProduct, 
  DEFAULT_BOUTIQUE_SETTINGS,
  DEFAULT_PRODUCT_CATEGORIES,
  DEFAULT_SIZE_PRESETS,
  MAX_PRODUCT_CATEGORIES,
  MAX_CATEGORY_NAME_LENGTH,
  MAX_SHOWCASE_PRODUCTS,
  MAX_SIZE_PRESETS,
  MAX_PRESET_SIZES,
  MAX_COMMON_PRESETS,
  normalizeProductCategories,
  normalizeFeaturedProductIds,
  resolveVitrinProducts,
  normalizeSizePresets,
  normalizePresetTokens,
  sanitizeCategoryName,
  sanitizePresetToken,
  isReservedCategoryName,
  compressImageFile,
  isValidProductImageUrl,
  COMMON_BOUTIQUE_SIZES,
  COMMON_BOUTIQUE_COLORS,
  getProductImages
} from "@/lib/store-service";
import type { ColorVariant } from "@/types";
import { logger, LogEntry } from "@/telemetry/logger";
import { sanitizeInput } from "@/lib/security";
import { findMissingStockCells } from "@/lib/catalog-validation";
import { TurnstileWidget } from "@/components/turnstile-widget";

export default function AdminPage() {
  // Gatekeeper state
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [adminEmailInput, setAdminEmailInput] = useState<string>("");
  const [adminPasswordInput, setAdminPasswordInput] = useState<string>("");
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string>("");
  const [isSubmittingAuth, setIsSubmittingAuth] = useState<boolean>(false);
  const [loginCaptchaToken, setLoginCaptchaToken] = useState<string>("");
  const [loginCaptchaKey, setLoginCaptchaKey] = useState<number>(0);
  // Forgot-password flow on the login screen: request a code, then set a new password with it.
  const [isResetMode, setIsResetMode] = useState<boolean>(false);
  const [resetStep, setResetStep] = useState<"request" | "confirm">("request");
  const [resetCodeInput, setResetCodeInput] = useState<string>("");
  const [resetNewPasswordInput, setResetNewPasswordInput] = useState<string>("");
  const [resetNewPasswordConfirmInput, setResetNewPasswordConfirmInput] = useState<string>("");
  const [resetInfo, setResetInfo] = useState<string>("");
  const [resetError, setResetError] = useState<string>("");
  const [isResetting, setIsResetting] = useState<boolean>(false);
  const [resetCaptchaToken, setResetCaptchaToken] = useState<string>("");
  const [resetCaptchaKey, setResetCaptchaKey] = useState<number>(0);
  // Second factor: after a correct password the server emails a code and hands back a pending token.
  const [adminPendingToken, setAdminPendingToken] = useState<string>("");
  const [loginCodeInput, setLoginCodeInput] = useState<string>("");
  const [loginInfo, setLoginInfo] = useState<string>("");

  // Active Tab
  const [activeTab, setActiveTab] = useState<"storefront" | "contact" | "products" | "orders" | "payments" | "telemetry">("orders");
  const [paymentAudit, setPaymentAudit] = useState<any[]>([]);
  const [pendingRefunds, setPendingRefunds] = useState<any[]>([]);
  const [paymentRecordsError, setPaymentRecordsError] = useState<string>("");
  const [resolvingRefundId, setResolvingRefundId] = useState<string | null>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [ordersTotal, setOrdersTotal] = useState<number>(0);
  const [ordersPage, setOrdersPage] = useState<number>(1);
  const [hasMoreOrders, setHasMoreOrders] = useState<boolean>(false);
  const [isLoadingOrders, setIsLoadingOrders] = useState<boolean>(false);
  const [orderFilter, setOrderFilter] = useState<"all" | "paid" | "returns" | "refunded" | "pending" | "cancelled">("all");
  const [orderSearchInput, setOrderSearchInput] = useState<string>("");
  const [trackingDrafts, setTrackingDrafts] = useState<Record<string, string>>({});

  // PayTR Refund Modal state
  const [selectedOrderForRefund, setSelectedOrderForRefund] = useState<any | null>(null);
  const [refundAmountInput, setRefundAmountInput] = useState<string>("");
  const [refundReasonInput, setRefundReasonInput] = useState<string>("Müşteri iade talebi");
  const [isProcessingRefund, setIsProcessingRefund] = useState<boolean>(false);
  const [refundError, setRefundError] = useState<string>("");

  // Admin Password Change Modal state
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState<boolean>(false);
  const [currentPasswordInput, setCurrentPasswordInput] = useState<string>("");
  const [newPasswordInput, setNewPasswordInput] = useState<string>("");
  const [newPasswordConfirmInput, setNewPasswordConfirmInput] = useState<string>("");
  const [passwordChangeError, setPasswordChangeError] = useState<string>("");
  const [isChangingPassword, setIsChangingPassword] = useState<boolean>(false);

  // Boutique settings & products state
  const [settings, setSettings] = useState<BoutiqueSettings>(DEFAULT_BOUTIQUE_SETTINGS);
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string>("");
  const [settingsErrorMsg, setSettingsErrorMsg] = useState<string>("");
  const [isSavingSettings, setIsSavingSettings] = useState<boolean>(false);
  const [isUploadingHero, setIsUploadingHero] = useState<boolean>(false);
  const [uploadingShowcaseIdx, setUploadingShowcaseIdx] = useState<number | null>(null);
  const [newCategoryInput, setNewCategoryInput] = useState<string>("");
  const [editingCategoryIdx, setEditingCategoryIdx] = useState<number | null>(null);
  const [editingCategoryDraft, setEditingCategoryDraft] = useState<string>("");
  const [categoryFormError, setCategoryFormError] = useState<string>("");
  const [newPresetLabelInput, setNewPresetLabelInput] = useState<string>("");
  const [newPresetSizesInput, setNewPresetSizesInput] = useState<string>("");
  const [newCommonSizeInput, setNewCommonSizeInput] = useState<string>("");
  const [newCommonColorInput, setNewCommonColorInput] = useState<string>("");
  const [presetFormError, setPresetFormError] = useState<string>("");
  const [showInlinePresetForm, setShowInlinePresetForm] = useState<boolean>(false);
  const [vitrinSearchQuery, setVitrinSearchQuery] = useState<string>("");
  const [vitrinCategoryFilter, setVitrinCategoryFilter] = useState<string>("all");

  // Product modal / editing
  const [editingProduct, setEditingProduct] = useState<StoreProduct | null>(null);
  const [isCreatingProduct, setIsCreatingProduct] = useState<boolean>(false);
  const [sizesInput, setSizesInput] = useState<string>("");
  const [colorsInput, setColorsInput] = useState<string>("");
  const [productImages, setProductImages] = useState<string[]>([]);
  const [colorVariants, setColorVariants] = useState<ColorVariant[]>([]);
  const [sizeStocks, setSizeStocks] = useState<Record<string, number>>({});
  const [customImageUrl, setCustomImageUrl] = useState<string>("");
  const [imageInputMode, setImageInputMode] = useState<"upload" | "url">("upload");
  const [isUploadingImage, setIsUploadingImage] = useState<boolean>(false);
  const [imageUploadError, setImageUploadError] = useState<string>("");

  const handleCloseModal = () => {
    setEditingProduct(null);
    setIsCreatingProduct(false);
    setSizesInput("");
    setColorsInput("");
    setColorVariants([]);
    setSizeStocks({});
    setProductImages([]);
    setImageUploadError("");
    setCustomImageUrl("");
  };

  const uploadImageToR2 = async (dataUrl: string, folder: "products" | "banners"): Promise<string> => {
    const res = await fetch("/api/admin/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dataUrl, folder }),
    });
    const data = await res.json().catch(() => ({} as { success?: boolean; url?: string; error?: string }));
    if (!res.ok || !data.success || !data.url) {
      throw new Error(data.error || "Görsel R2 depolama alanına yüklenemedi.");
    }
    return data.url;
  };

  const handleImageFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const remainingSlots = Math.max(0, 5 - productImages.length);
    if (remainingSlots === 0) {
      setImageUploadError("Maksimum 5 görsel eklenebilir. Yeni görsel eklemek için mevcutlardan birini siliniz.");
      e.target.value = "";
      return;
    }

    const filesToProcess = files.slice(0, remainingSlots);
    setIsUploadingImage(true);
    setImageUploadError("");
    try {
      const uploadedUrls: string[] = [];
      for (const file of filesToProcess) {
        if (!file.type.startsWith("image/")) {
          setImageUploadError("Lütfen yalnızca geçerli görsel dosyaları seçin (JPG, PNG, WebP).");
          continue;
        }
        const compressed = await compressImageFile(file);
        const uploadedUrl = await uploadImageToR2(compressed, "products");
        uploadedUrls.push(uploadedUrl);
      }
      if (uploadedUrls.length > 0) {
        setProductImages((prev) => {
          const updated = [...prev, ...uploadedUrls].slice(0, 5);
          if (editingProduct) {
            setEditingProduct({ ...editingProduct, imageUrl: updated[0] || "", images: updated });
          }
          return updated;
        });
        showSuccessToast(
          uploadedUrls.length > 1
            ? `${uploadedUrls.length} fotoğraf R2 CDN üzerine yüklendi!`
            : "Fotoğraf R2 CDN üzerine yüklendi!"
        );
      }
    } catch (err: any) {
      setImageUploadError(err?.message || "Görsel yüklenirken bir hata oluştu.");
    } finally {
      setIsUploadingImage(false);
      e.target.value = "";
    }
  };

  const handleClearAllProductImages = () => {
    setProductImages([]);
    setImageUploadError("");
    if (editingProduct) {
      setEditingProduct({ ...editingProduct, imageUrl: "", images: [] });
    }
  };

  const handleAddCustomImageUrl = () => {
    const trimmed = customImageUrl.trim();
    if (!trimmed) return;
    if (!isValidProductImageUrl(trimmed)) {
      setImageUploadError("Lütfen geçerli bir görsel URL'si girin (/products/..., data:image/..., veya https://...).");
      return;
    }
    if (productImages.includes(trimmed)) {
      setImageUploadError("Bu görsel URL'si zaten galeriye eklenmiş.");
      return;
    }
    if (productImages.length >= 5) {
      setImageUploadError("Maksimum 5 görsel eklenebilir. Mevcut görsellerden birini kaldırın.");
      return;
    }
    setImageUploadError("");
    setProductImages((prev) => {
      const updated = [...prev, trimmed];
      if (editingProduct) {
        setEditingProduct({ ...editingProduct, imageUrl: updated[0], images: updated });
      }
      return updated;
    });
    setCustomImageUrl("");
    showSuccessToast("Görsel URL'si galeriye eklendi!");
  };

  const handleSetCoverImage = (index: number) => {
    setProductImages((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      const updated = [item, ...copy];
      if (editingProduct) {
        setEditingProduct({ ...editingProduct, imageUrl: item, images: updated });
      }
      return updated;
    });
    showSuccessToast("Kapak görseli güncellendi!");
  };

  const handleRemoveImage = (index: number) => {
    setProductImages((prev) => {
      const updated = prev.filter((_, i) => i !== index);
      if (editingProduct) {
        setEditingProduct({
          ...editingProduct,
          imageUrl: updated[0] || "",
          images: updated
        });
      }
      return updated;
    });
  };

  // Hero and Showcase Banner image upload helpers
  const handleUploadHeroImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setSettingsErrorMsg("Lütfen geçerli bir görsel dosyası seçin (JPG, PNG, WebP).");
      return;
    }
    setIsUploadingHero(true);
    setSettingsErrorMsg("");
    try {
      const compressed = await compressImageFile(file, 960, 600, 0.74);
      const uploadedUrl = await uploadImageToR2(compressed, "banners");
      const nextSettings: BoutiqueSettings = {
        ...settings,
        heroBanner: {
          ...(settings.heroBanner || DEFAULT_BOUTIQUE_SETTINGS.heroBanner!),
          imageUrl: uploadedUrl
        }
      };
      setSettings(nextSettings);
      await handleSaveSettings("Ana sezon banner görseli R2'ye yüklendi ve vitrine kaydedildi!", nextSettings);
    } catch (err: any) {
      const message = err?.message || "Banner görseli yüklenirken bir hata oluştu.";
      setSettingsErrorMsg(message);
      alert(message);
    } finally {
      setIsUploadingHero(false);
      e.target.value = "";
    }
  };

  const handleUploadShowcaseImage = async (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setSettingsErrorMsg("Lütfen geçerli bir görsel dosyası seçin (JPG, PNG, WebP).");
      return;
    }
    setUploadingShowcaseIdx(index);
    setSettingsErrorMsg("");
    try {
      const compressed = await compressImageFile(file, 720, 540, 0.72);
      const uploadedUrl = await uploadImageToR2(compressed, "banners");
      const scList = [...(settings.showcases || DEFAULT_BOUTIQUE_SETTINGS.showcases)];
      if (scList[index]) {
        scList[index] = { ...scList[index], imageUrl: uploadedUrl };
      }
      const nextSettings: BoutiqueSettings = { ...settings, showcases: scList };
      setSettings(nextSettings);
      await handleSaveSettings(`Vitrin kartı ${index + 1} görseli R2'ye yüklendi ve vitrine kaydedildi!`, nextSettings);
    } catch (err: any) {
      const message = err?.message || "Vitrin kartı görseli yüklenirken bir hata oluştu.";
      setSettingsErrorMsg(message);
      alert(message);
    } finally {
      setUploadingShowcaseIdx(null);
      e.target.value = "";
    }
  };

  // Color variants management helpers
  const handleAddColorVariant = () => {
    setColorVariants((prev) => [
      ...prev,
      { color: `Renk ${prev.length + 1}`, sizes: ["36", "38", "40"] }
    ]);
  };

  const handleUpdateVariantColor = (index: number, newColor: string) => {
    setColorVariants((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], color: newColor };
      return copy;
    });
  };

  const handleToggleVariantSize = (index: number, size: string) => {
    setColorVariants((prev) => {
      const copy = [...prev];
      const currentSizes = copy[index].sizes;
      const isRemoving = currentSizes.includes(size);
      const newSizes = isRemoving
        ? currentSizes.filter((s) => s !== size)
        : [...currentSizes, size];
      const updatedStocks = { ...(copy[index].sizeStocks || {}) };
      if (isRemoving && updatedStocks[size] !== undefined) {
        delete updatedStocks[size];
      }
      copy[index] = { ...copy[index], sizes: newSizes, sizeStocks: updatedStocks };
      return copy;
    });
  };

  const handleSizeStockChange = (size: string, valStr: string) => {
    const val = valStr === "" ? undefined : Math.max(0, parseInt(valStr, 10) || 0);
    setSizeStocks((prev) => {
      const copy = { ...prev };
      if (val === undefined) {
        delete copy[size];
      } else {
        copy[size] = val;
      }
      return copy;
    });
  };

  const handleVariantSizeStockChange = (vIdx: number, size: string, valStr: string) => {
    const val = valStr === "" ? undefined : Math.max(0, parseInt(valStr, 10) || 0);
    setColorVariants((prev) => {
      const copy = [...prev];
      if (copy[vIdx]) {
        const stocks = { ...(copy[vIdx].sizeStocks || {}) };
        if (val === undefined) {
          delete stocks[size];
        } else {
          stocks[size] = val;
        }
        copy[vIdx] = { ...copy[vIdx], sizeStocks: stocks };
      }
      return copy;
    });
  };

  const handleSetVariantSizePreset = (index: number, presetSizes: string[]) => {
    setColorVariants((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], sizes: presetSizes };
      return copy;
    });
  };

  const handleRemoveVariant = (index: number) => {
    setColorVariants((prev) => prev.filter((_, i) => i !== index));
  };

  // Telemetry stream
  const [telemetryLogs, setTelemetryLogs] = useState<LogEntry[]>([]);

  // 1. Session check on mount via Server Auth API
  useEffect(() => {
    if (typeof window !== "undefined") {
      fetch("/api/admin/auth")
        .then((res) => {
          if (res.ok) return res.json();
          return { authenticated: false };
        })
        .then((data) => {
          if (data.authenticated) {
            setIsAuthenticated(true);
            loadOrders(1);
          }
        })
        .catch(() => {});

      setSettings(getBoutiqueSettings());
      getBoutiqueSettingsAsync().then((loaded) => {
        if (loaded) {
          setSettings(loaded);
        }
      });
      setProducts(getStoreProducts());
      getStoreProductsAsync().then((prods) => {
        if (Array.isArray(prods)) {
          setProducts(prods);
        }
      });
      setTelemetryLogs(logger.getRecentLogs(50));
    }
  }, []);

  const loadOrders = async (
    page = 1,
    append = false,
    filterOverride?: "all" | "paid" | "returns" | "refunded" | "pending" | "cancelled",
    searchOverride?: string
  ) => {
    setIsLoadingOrders(true);
    try {
      const activeFilter = filterOverride ?? orderFilter;
      const activeSearch = (searchOverride ?? orderSearchInput).trim();
      const qs = new URLSearchParams({ page: String(page), limit: "50" });
      if (activeFilter && activeFilter !== "all") qs.set("filter", activeFilter);
      if (activeSearch) qs.set("q", activeSearch);
      const res = await fetch(`/api/orders?${qs.toString()}`);
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.orders)) {
        setOrders((prev) => (append ? [...prev, ...data.orders] : data.orders));
        setOrdersTotal(typeof data.total === "number" ? data.total : data.orders.length);
        setOrdersPage(typeof data.page === "number" ? data.page : page);
        setHasMoreOrders(Boolean(data.hasMore));
      }
    } catch {}
    finally {
      setIsLoadingOrders(false);
    }
  };

  const handleUpdateOrderStatus = async (orderNumber: string, status: string, trackingNumber?: string) => {
    if (status === "cancelled" && !window.confirm(`${orderNumber} numaralı siparişi iptal etmek ve stokları geri açmak istediğinize emin misiniz?`)) {
      return;
    }
    if (status === "shipped" && !trackingNumber && !window.confirm(`${orderNumber} siparişini takip numarası olmadan "Kargoya Verildi" yaparsanız müşteriye bildirim e-postası gönderilir. Devam edilsin mi?`)) {
      return;
    }
    try {
      const res = await fetch("/api/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNumber,
          orderStatus: status,
          ...(trackingNumber !== undefined ? { trackingNumber } : {}),
        }),
      });
      if (res.ok) {
        showSuccessToast(
          trackingNumber
            ? `Kargo takip no kaydedildi ve müşteri bilgilendirildi.`
            : `Sipariş durumu '${status}' olarak güncellendi.`
        );
        loadOrders();
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error || "Sipariş güncellenemedi.");
        loadOrders();
      }
    } catch {
      alert("Sipariş güncellenirken hata oluştu.");
    }
  };

  const handleUpdateReturnRequestStatus = async (orderNumber: string, status: "approved" | "rejected") => {
    try {
      const res = await fetch("/api/orders/return-request", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNumber, status }),
      });
      if (res.ok) {
        showSuccessToast(status === "rejected" ? "İade talebi reddedildi." : "İade talebi onaylandı.");
        loadOrders();
      }
    } catch {
      alert("İade talebi güncellenemedi.");
    }
  };

  const handleOpenRefundModal = (order: any, presetAmount?: number, presetReason?: string) => {
    setSelectedOrderForRefund(order);
    const alreadyRefunded = Number(order.refundAmount || 0);
    const remaining = Math.max(0, Number((order.totalAmount - alreadyRefunded).toFixed(2)));
    const initialAmount = presetAmount && presetAmount > 0 ? Math.min(remaining, presetAmount) : remaining;
    setRefundAmountInput(String(initialAmount));
    setRefundReasonInput(presetReason || "Müşteri iade talebi");
    setRefundError("");
  };

  const handleCloseRefundModal = () => {
    setSelectedOrderForRefund(null);
    setRefundAmountInput("");
    setRefundReasonInput("Müşteri iade talebi");
    setRefundError("");
    setIsProcessingRefund(false);
  };

  const handleProcessRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrderForRefund) return;
    setRefundError("");
    setIsProcessingRefund(true);

    const amountNum = Number(refundAmountInput);
    if (!amountNum || amountNum <= 0) {
      setRefundError("Lütfen geçerli bir iade tutarı giriniz.");
      setIsProcessingRefund(false);
      return;
    }

    try {
      const res = await fetch("/api/admin/refund", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNumber: selectedOrderForRefund.orderNumber,
          returnAmount: amountNum,
          reason: refundReasonInput,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setRefundError(data.error || "İade işlemi PayTR tarafından reddedildi.");
        return;
      }

      showSuccessToast(`${amountNum} ₺ tutarındaki iade PayTR üzerinden başarıyla tamamlandı!`);
      handleCloseRefundModal();
      loadOrders();
    } catch (err: any) {
      setRefundError(err?.message || "İade isteği gönderilirken sunucu hatası oluştu.");
    } finally {
      setIsProcessingRefund(false);
    }
  };

  const finishAdminSignIn = () => {
    setIsAuthenticated(true);
    setAdminPasswordInput("");
    setAdminPendingToken("");
    setLoginCodeInput("");
    setLoginInfo("");
    setAuthError("");
    setLoginCaptchaToken("");
    logger.trackAdminAction("ADMIN_LOGIN_SUCCESS");
    loadOrders(1);
    getBoutiqueSettingsAsync().then((loaded) => {
      if (loaded) setSettings(loaded);
    });
    getStoreProductsAsync().then((prods) => {
      if (Array.isArray(prods)) setProducts(prods);
    });
  };

  const backToAdminLogin = () => {
    setAdminPendingToken("");
    setLoginCodeInput("");
    setLoginInfo("");
    setAuthError("");
    setLoginCaptchaToken("");
    setLoginCaptchaKey((k) => k + 1);
  };

  // 2. Admin Email + Password Verification via Server Auth API (D1 + PBKDF2 + Rate limited HttpOnly cookie)
  const handleAdminLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setIsSubmittingAuth(true);

    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: adminEmailInput.trim(),
          password: adminPasswordInput,
          captchaToken: loginCaptchaToken,
        }),
      });

      const data = await res.json();
      if (res.ok && data.requiresCode) {
        // Password was correct: no session yet, the code step follows.
        setAdminPendingToken(data.pendingToken);
        setAdminPasswordInput("");
        setLoginInfo(data.message);
        setAuthError("");
        setLoginCaptchaToken("");
        setLoginCaptchaKey((k) => k + 1);
      } else if (res.ok && data.success) {
        finishAdminSignIn();
      } else {
        setAuthError(data.error || "E-posta veya parola hatalı!");
        setLoginCaptchaToken("");
        setLoginCaptchaKey((k) => k + 1);
      }
    } catch {
      setAuthError("Sunucu bağlantı hatası oluştu. Lütfen tekrar deneyiniz.");
      setLoginCaptchaToken("");
      setLoginCaptchaKey((k) => k + 1);
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  // 2b. Second factor: the emailed code and the pending token open the session.
  const handleAdminCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setIsSubmittingAuth(true);

    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ step: "verify", pendingToken: adminPendingToken, code: loginCodeInput }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        finishAdminSignIn();
      } else if (data.restart) {
        backToAdminLogin();
        setAuthError(data.error || "Lütfen yeniden giriş yapınız.");
      } else {
        setAuthError(data.error || "Kod doğrulanamadı.");
        setLoginCodeInput("");
      }
    } catch {
      setAuthError("Sunucu bağlantı hatası oluştu. Lütfen tekrar deneyiniz.");
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const requestAdminLoginCode = async () => {
    setAuthError("");
    setIsSubmittingAuth(true);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ step: "resend", pendingToken: adminPendingToken }),
      });
      const data = await res.json();
      if (res.ok) {
        setLoginInfo(data.message);
      } else if (data.restart) {
        backToAdminLogin();
        setAuthError(data.error || "Lütfen yeniden giriş yapınız.");
      } else {
        setAuthError(data.error || "Yeni kod gönderilemedi.");
      }
    } catch {
      setAuthError("Sunucu bağlantı hatası oluştu. Lütfen tekrar deneyiniz.");
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const handleChangeAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordChangeError("");

    if (newPasswordInput !== newPasswordConfirmInput) {
      setPasswordChangeError("Yeni parolalar eşleşmiyor.");
      return;
    }
    if (
      newPasswordInput.length < 10 ||
      !/[A-Z]/.test(newPasswordInput) ||
      !/[a-z]/.test(newPasswordInput) ||
      !/[0-9]/.test(newPasswordInput)
    ) {
      setPasswordChangeError("Yeni parola en az 10 karakter olmalı; büyük harf, küçük harf ve rakam içermelidir.");
      return;
    }

    setIsChangingPassword(true);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: currentPasswordInput,
          newPassword: newPasswordInput,
        }),
      });
      const data = await res.json().catch(() => ({} as { success?: boolean; error?: string; message?: string }));
      if (!res.ok || !data.success) {
        setPasswordChangeError(data.error || "Parola güncellenemedi.");
        return;
      }

      setCurrentPasswordInput("");
      setNewPasswordInput("");
      setNewPasswordConfirmInput("");
      setIsPasswordModalOpen(false);
      showSuccessToast(data.message || "Yönetici parolası güncellendi.");
    } catch {
      setPasswordChangeError("Sunucu bağlantı hatası oluştu.");
    } finally {
      setIsChangingPassword(false);
    }
  };

  // 3. Logout handler via Server Auth API
  const handleLogout = async () => {
    try {
      await fetch("/api/admin/auth", { method: "DELETE" });
    } catch (_) {}
    setIsAuthenticated(false);
    logger.clearLogs();
  };

  // 4. Save Settings Handler
  const loadPaymentRecords = async () => {
    setPaymentRecordsError("");
    try {
      const res = await fetch("/api/admin/payment-reconciliation");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Ödeme kayıtları alınamadı.");
      setPaymentAudit(data.audit || []);
      setPendingRefunds(data.pendingRefunds || []);
    } catch (err: any) {
      setPaymentRecordsError(err?.message || "Ödeme kayıtları alınamadı.");
    }
  };

  // "succeeded" also books the refund on the order (server side); "failed" only clears the stuck claim.
  const resolvePendingRefund = async (refundId: string, status: "succeeded" | "failed") => {
    const question =
      status === "succeeded"
        ? "Bu iade PayTR panelinde BAŞARILI görünüyor mu? Onaylarsanız iade tutarı siparişe işlenir."
        : "Bu iade PayTR panelinde BAŞARISIZ görünüyor mu? Onaylarsanız bekleyen iade kaydı kapatılır, sipariş değişmez.";
    if (!window.confirm(question)) return;
    setResolvingRefundId(refundId);
    try {
      const res = await fetch("/api/admin/payment-reconciliation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refundId, status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "İade kaydı güncellenemedi.");
      showSuccessToast("İade kaydı güncellendi.");
      await loadPaymentRecords();
    } catch (err: any) {
      setPaymentRecordsError(err?.message || "İade kaydı güncellenemedi.");
    } finally {
      setResolvingRefundId(null);
    }
  };

  const handleSaveSettings = async (customToastMsg?: string, overrideSettings?: BoutiqueSettings) => {
    setIsSavingSettings(true);
    setSettingsErrorMsg("");
    try {
      const source = overrideSettings || settings;
      const thresholdNum = Number(source.freeShippingThreshold);
      const safeFreeShippingThreshold =
        Number.isFinite(thresholdNum) && thresholdNum >= 0
          ? Math.round(thresholdNum)
          : DEFAULT_BOUTIQUE_SETTINGS.freeShippingThreshold;
      const feeNum = Number(source.shippingFee);
      const safeShippingFee =
        Number.isFinite(feeNum) && feeNum >= 0
          ? Math.round(feeNum * 100) / 100
          : DEFAULT_BOUTIQUE_SETTINGS.shippingFee;

      const sanitized: BoutiqueSettings = {
        ...source,
        categories: normalizeProductCategories(source.categories),
        sizePresets: normalizeSizePresets(source.sizePresets),
        commonSizes: normalizePresetTokens(source.commonSizes, COMMON_BOUTIQUE_SIZES, MAX_COMMON_PRESETS, 24),
        commonColors: normalizePresetTokens(source.commonColors, COMMON_BOUTIQUE_COLORS, MAX_COMMON_PRESETS, 30),
        freeShippingThreshold: safeFreeShippingThreshold,
        shippingFee: safeShippingFee,
        name: sanitizeInput(source.name || ""),
        tagline: sanitizeInput(source.tagline || ""),
        description: sanitizeInput(source.description || ""),
        phone: sanitizeInput(source.phone || ""),
        whatsappNumber: sanitizeInput(source.whatsappNumber || ""),
        instagramHandle: sanitizeInput(source.instagramHandle || ""),
        address: sanitizeInput(source.address || ""),
        openingHours: sanitizeInput(source.openingHours || ""),
        announcement: {
          ...source.announcement,
          text: sanitizeInput(source.announcement?.text || ""),
          badge: sanitizeInput(source.announcement?.badge || ""),
          linkText: sanitizeInput(source.announcement?.linkText || ""),
          linkUrl: (source.announcement?.linkUrl ?? "").trim()
        },
        ticker: {
          ...source.ticker,
          text: sanitizeInput(source.ticker?.text || "")
        },
        heroBanner: source.heroBanner ? {
          ...source.heroBanner,
          imageUrl: (source.heroBanner.imageUrl || "").trim(),
          badge: sanitizeInput(source.heroBanner.badge || ""),
          title: sanitizeInput(source.heroBanner.title || ""),
          subtitle: sanitizeInput(source.heroBanner.subtitle || ""),
          shopierLinkText: sanitizeInput(source.heroBanner.shopierLinkText || ""),
          shopierLinkUrl: (source.heroBanner.shopierLinkUrl || "").trim(),
          categoryButtonText: sanitizeInput(source.heroBanner.categoryButtonText || ""),
          categoryButtonCategory: source.heroBanner.categoryButtonCategory || "Takım"
        } : DEFAULT_BOUTIQUE_SETTINGS.heroBanner,
        showcases: (source.showcases && source.showcases.length > 0 ? source.showcases : DEFAULT_BOUTIQUE_SETTINGS.showcases).map((sc) => ({
          ...sc,
          imageUrl: (sc.imageUrl || "").trim(),
          badge: sanitizeInput(sc.badge || ""),
          title: sanitizeInput(sc.title || ""),
          subtitle: sanitizeInput(sc.subtitle || ""),
          actionText: sanitizeInput(sc.actionText || ""),
          category: sc.category || "Elbise"
        })),
        featuredProductIds:
          source.featuredProductIds !== undefined
            ? normalizeFeaturedProductIds(source.featuredProductIds)
            : undefined
      };

      await saveBoutiqueSettingsAsync(sanitized);
      setSettings(sanitized);
      logger.trackAdminAction("ADMIN_SAVE_SETTINGS", {
        name: sanitized.name,
        freeShippingThreshold: sanitized.freeShippingThreshold,
        shippingFee: sanitized.shippingFee
      });
      showSuccessToast(customToastMsg || "Vitrin ayarları başarıyla kaydedildi!");
    } catch (err: any) {
      const message = err?.message || "Ayarlar veritabanına kaydedilemedi!";
      setSettingsErrorMsg(message);
      alert(message);
    } finally {
      setIsSavingSettings(false);
    }
  };

  const configuredCategories = normalizeProductCategories(settings.categories);

  const isCustomVitrinActive = Array.isArray(settings.featuredProductIds);
  const activeVitrinProducts = resolveVitrinProducts(products, settings.featuredProductIds);
  const activeVitrinProductIds = activeVitrinProducts.map((p) => p.id);
  const activeVitrinIdSet = new Set(activeVitrinProductIds);

  const handleToggleVitrinProduct = async (productId: string, productTitle?: string) => {
    const baseIds = [...activeVitrinProductIds];
    const exists = baseIds.includes(productId);
    let nextIds: string[];
    if (exists) {
      nextIds = baseIds.filter((id) => id !== productId);
    } else {
      if (baseIds.length >= MAX_SHOWCASE_PRODUCTS) {
        alert(`Vitrinde en fazla ${MAX_SHOWCASE_PRODUCTS} ürün seçilebilir.`);
        return;
      }
      nextIds = [...baseIds, productId];
    }
    const nextSettings: BoutiqueSettings = { ...settings, featuredProductIds: nextIds };
    setSettings(nextSettings);
    await handleSaveSettings(
      exists
        ? `"${productTitle || "Ürün"}" vitrinden çıkarıldı.`
        : `"${productTitle || "Ürün"}" ana sayfa vitrinine eklendi!`,
      nextSettings
    );
  };

  const handleMoveVitrinProduct = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= activeVitrinProductIds.length) return;
    const nextIds = [...activeVitrinProductIds];
    [nextIds[index], nextIds[target]] = [nextIds[target], nextIds[index]];
    const nextSettings: BoutiqueSettings = { ...settings, featuredProductIds: nextIds };
    setSettings(nextSettings);
    await handleSaveSettings("Vitrin ürün sırası güncellendi!", nextSettings);
  };

  const handleClearVitrinProducts = async () => {
    if (!window.confirm("Ana sayfa vitrinindeki tüm seçili ürünleri temizlemek istediğinize emin misiniz?")) return;
    const nextSettings: BoutiqueSettings = { ...settings, featuredProductIds: [] };
    setSettings(nextSettings);
    await handleSaveSettings("Vitrin ürün listesi temizlendi.", nextSettings);
  };

  const categoryProductCounts = new Map<string, number>();
  for (const prod of products) {
    const key = (prod.category || "").trim().toLocaleLowerCase("tr-TR");
    if (!key) continue;
    categoryProductCounts.set(key, (categoryProductCounts.get(key) || 0) + 1);
  }

  const handleAddCategory = async () => {
    setCategoryFormError("");
    const clean = sanitizeCategoryName(newCategoryInput);
    if (!clean) {
      setCategoryFormError("Lütfen geçerli bir kategori adı girin.");
      return;
    }
    if (isReservedCategoryName(clean)) {
      setCategoryFormError(`"${clean}" sistem filtresi için ayrılmıştır, farklı bir ad seçin.`);
      return;
    }
    if (configuredCategories.length >= MAX_PRODUCT_CATEGORIES) {
      setCategoryFormError(`En fazla ${MAX_PRODUCT_CATEGORIES} kategori tanımlayabilirsiniz.`);
      return;
    }
    if (configuredCategories.some((c) => c.toLocaleLowerCase("tr-TR") === clean.toLocaleLowerCase("tr-TR"))) {
      setCategoryFormError(`"${clean}" kategorisi zaten mevcut.`);
      return;
    }
    const nextCategories = [...configuredCategories, clean];
    const nextSettings: BoutiqueSettings = { ...settings, categories: nextCategories };
    setSettings(nextSettings);
    setNewCategoryInput("");
    await handleSaveSettings(`"${clean}" kategorisi eklendi ve vitrine kaydedildi!`, nextSettings);
  };

  const handleMoveCategory = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= configuredCategories.length) return;
    setCategoryFormError("");
    const next = [...configuredCategories];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    const nextSettings: BoutiqueSettings = { ...settings, categories: next };
    setSettings(nextSettings);
    await handleSaveSettings("Kategori sırası güncellendi!", nextSettings);
  };

  const handleConfirmRenameCategory = async (index: number) => {
    setCategoryFormError("");
    const oldName = configuredCategories[index];
    if (!oldName) return;
    const clean = sanitizeCategoryName(editingCategoryDraft);
    if (!clean) {
      setCategoryFormError("Kategori adı boş bırakılamaz.");
      return;
    }
    if (isReservedCategoryName(clean)) {
      setCategoryFormError(`"${clean}" sistem filtresi için ayrılmıştır, farklı bir ad seçin.`);
      return;
    }
    const duplicate = configuredCategories.some(
      (c, i) => i !== index && c.toLocaleLowerCase("tr-TR") === clean.toLocaleLowerCase("tr-TR")
    );
    if (duplicate) {
      setCategoryFormError(`"${clean}" kategorisi zaten mevcut.`);
      return;
    }
    if (clean === oldName) {
      setEditingCategoryIdx(null);
      setEditingCategoryDraft("");
      return;
    }

    const nextCategories = configuredCategories.map((c, i) => (i === index ? clean : c));
    const updatedShowcases = (settings.showcases || DEFAULT_BOUTIQUE_SETTINGS.showcases).map((sc) =>
      sc.category.toLocaleLowerCase("tr-TR") === oldName.toLocaleLowerCase("tr-TR")
        ? { ...sc, category: clean }
        : sc
    );
    const updatedHeroBanner = settings.heroBanner
      ? {
          ...settings.heroBanner,
          categoryButtonCategory:
            (settings.heroBanner.categoryButtonCategory || "").toLocaleLowerCase("tr-TR") ===
            oldName.toLocaleLowerCase("tr-TR")
              ? clean
              : settings.heroBanner.categoryButtonCategory,
        }
      : DEFAULT_BOUTIQUE_SETTINGS.heroBanner;

    const nextSettings: BoutiqueSettings = {
      ...settings,
      categories: nextCategories,
      showcases: updatedShowcases,
      heroBanner: updatedHeroBanner,
    };

    const matchingProductsExist = products.some(
      (p) => (p.category || "").trim().toLocaleLowerCase("tr-TR") === oldName.toLocaleLowerCase("tr-TR")
    );

    if (matchingProductsExist) {
      try {
        const updatedProducts = products.map((p) =>
          (p.category || "").trim().toLocaleLowerCase("tr-TR") === oldName.toLocaleLowerCase("tr-TR")
            ? { ...p, category: clean }
            : p
        );
        const savedCatalog = await saveStoreProductsAsync(updatedProducts, true, true, []);
        setProducts(savedCatalog);
      } catch (err: any) {
        setCategoryFormError(err?.message || "Ürün kategorileri güncellenemedi.");
        return;
      }
    }

    setSettings(nextSettings);
    setEditingCategoryIdx(null);
    setEditingCategoryDraft("");
    await handleSaveSettings(`"${oldName}" kategorisi "${clean}" olarak güncellendi!`, nextSettings);
  };

  const handleDeleteCategory = async (index: number) => {
    setCategoryFormError("");
    if (configuredCategories.length <= 1) {
      setCategoryFormError("Mağazada en az 1 ürün kategorisi bulunmalıdır.");
      return;
    }
    const targetName = configuredCategories[index];
    const count = categoryProductCounts.get(targetName.toLocaleLowerCase("tr-TR")) || 0;
    const confirmed = window.confirm(
      count > 0
        ? `"${targetName}" kategorisinde şu an ${count} ürün bulunuyor. Yine de kategori listesinden kaldırmak istiyor musunuz?\n\n(Mevcut ürünler silinmez; daha sonra ürün düzenleme ekranından başka kategoriye taşıyabilirsiniz.)`
        : `"${targetName}" kategorisini silmek istediğinize emin misiniz?`
    );
    if (!confirmed) return;

    const nextCategories = configuredCategories.filter((_, i) => i !== index);
    const nextSettings: BoutiqueSettings = { ...settings, categories: nextCategories };
    setSettings(nextSettings);
    if (editingCategoryIdx === index) {
      setEditingCategoryIdx(null);
      setEditingCategoryDraft("");
    }
    await handleSaveSettings(`"${targetName}" kategorisi kaldırıldı.`, nextSettings);
  };

  const handleResetCategories = async () => {
    setCategoryFormError("");
    if (!window.confirm("Ürün kategorileri varsayılan 7 kategoriye (Elbise, Takım, Gömlek & Tunik, Dış Giyim, Büyük Beden, İç Giyim, Çocuk Giyim) sıfırlansın mı?")) {
      return;
    }
    const nextSettings: BoutiqueSettings = {
      ...settings,
      categories: [...DEFAULT_PRODUCT_CATEGORIES],
    };
    setSettings(nextSettings);
    setEditingCategoryIdx(null);
    setEditingCategoryDraft("");
    await handleSaveSettings("Ürün kategorileri varsayılana sıfırlandı!", nextSettings);
  };

  const configuredSizePresets = normalizeSizePresets(settings.sizePresets);
  const configuredCommonSizes = normalizePresetTokens(
    settings.commonSizes,
    COMMON_BOUTIQUE_SIZES,
    MAX_COMMON_PRESETS,
    24
  );
  const configuredCommonColors = normalizePresetTokens(
    settings.commonColors,
    COMMON_BOUTIQUE_COLORS,
    MAX_COMMON_PRESETS,
    30
  );

  const handleAddSizePreset = async () => {
    setPresetFormError("");
    const label = sanitizePresetToken(newPresetLabelInput, 50);
    if (!label) {
      setPresetFormError("Lütfen ön tanım paketi için bir ad girin (ör. Çocuk Yaş Grubu).");
      return;
    }
    const rawSizes = newPresetSizesInput
      .split(",")
      .map((s) => sanitizePresetToken(s, 24))
      .filter(Boolean);
    const sizes = normalizePresetTokens(rawSizes, [], MAX_PRESET_SIZES, 24);
    if (sizes.length === 0) {
      setPresetFormError("Lütfen virgülle ayrılmış en az 1 beden girin (ör. 52, 54, 56, 58, 60).");
      return;
    }
    if (configuredSizePresets.length >= MAX_SIZE_PRESETS) {
      setPresetFormError(`En fazla ${MAX_SIZE_PRESETS} beden ön tanım paketi eklenebilir.`);
      return;
    }
    if (
      configuredSizePresets.some(
        (p) => p.label.toLocaleLowerCase("tr-TR") === label.toLocaleLowerCase("tr-TR")
      )
    ) {
      setPresetFormError(`"${label}" paketi zaten tanımlı.`);
      return;
    }
    const nextSettings: BoutiqueSettings = {
      ...settings,
      sizePresets: [...configuredSizePresets, { label, sizes }],
    };
    setSettings(nextSettings);
    setNewPresetLabelInput("");
    setNewPresetSizesInput("");
    setShowInlinePresetForm(false);
    await handleSaveSettings(`"${label}" beden ön tanımı kaydedildi!`, nextSettings);
  };

  const handleMoveSizePreset = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= configuredSizePresets.length) return;
    const next = [...configuredSizePresets];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    const nextSettings: BoutiqueSettings = { ...settings, sizePresets: next };
    setSettings(nextSettings);
    await handleSaveSettings("Beden ön tanım sırası güncellendi!", nextSettings);
  };

  const handleDeleteSizePreset = async (index: number) => {
    setPresetFormError("");
    if (configuredSizePresets.length <= 1) {
      setPresetFormError("En az 1 beden ön tanım paketi kalmalıdır.");
      return;
    }
    const target = configuredSizePresets[index];
    const next = configuredSizePresets.filter((_, i) => i !== index);
    const nextSettings: BoutiqueSettings = { ...settings, sizePresets: next };
    setSettings(nextSettings);
    await handleSaveSettings(`"${target.label}" beden paketi kaldırıldı.`, nextSettings);
  };

  const handleAddCommonSize = async () => {
    setPresetFormError("");
    const clean = sanitizePresetToken(newCommonSizeInput, 24);
    if (!clean) {
      setPresetFormError("Lütfen eklenecek beden değerini girin.");
      return;
    }
    if (configuredCommonSizes.length >= MAX_COMMON_PRESETS) {
      setPresetFormError(`En fazla ${MAX_COMMON_PRESETS} tekil beden seçeneği eklenebilir.`);
      return;
    }
    if (configuredCommonSizes.some((s) => s.toLocaleLowerCase("tr-TR") === clean.toLocaleLowerCase("tr-TR"))) {
      setPresetFormError(`"${clean}" bedeni zaten listede.`);
      return;
    }
    const nextSettings: BoutiqueSettings = {
      ...settings,
      commonSizes: [...configuredCommonSizes, clean],
    };
    setSettings(nextSettings);
    setNewCommonSizeInput("");
    await handleSaveSettings(`"${clean}" hızlı beden listesine eklendi!`, nextSettings);
  };

  const handleDeleteCommonSize = async (size: string) => {
    if (configuredCommonSizes.length <= 1) {
      setPresetFormError("En az 1 beden seçeneği kalmalıdır.");
      return;
    }
    const nextSettings: BoutiqueSettings = {
      ...settings,
      commonSizes: configuredCommonSizes.filter((s) => s !== size),
    };
    setSettings(nextSettings);
    await handleSaveSettings(`"${size}" hızlı beden listesinden kaldırıldı.`, nextSettings);
  };

  const handleAddCommonColor = async () => {
    setPresetFormError("");
    const clean = sanitizePresetToken(newCommonColorInput, 30);
    if (!clean) {
      setPresetFormError("Lütfen eklenecek renk adını girin.");
      return;
    }
    if (configuredCommonColors.length >= MAX_COMMON_PRESETS) {
      setPresetFormError(`En fazla ${MAX_COMMON_PRESETS} hızlı renk seçeneği eklenebilir.`);
      return;
    }
    if (configuredCommonColors.some((c) => c.toLocaleLowerCase("tr-TR") === clean.toLocaleLowerCase("tr-TR"))) {
      setPresetFormError(`"${clean}" rengi zaten listede.`);
      return;
    }
    const nextSettings: BoutiqueSettings = {
      ...settings,
      commonColors: [...configuredCommonColors, clean],
    };
    setSettings(nextSettings);
    setNewCommonColorInput("");
    await handleSaveSettings(`"${clean}" hızlı renk listesine eklendi!`, nextSettings);
  };

  const handleDeleteCommonColor = async (color: string) => {
    if (configuredCommonColors.length <= 1) {
      setPresetFormError("En az 1 renk seçeneği kalmalıdır.");
      return;
    }
    const nextSettings: BoutiqueSettings = {
      ...settings,
      commonColors: configuredCommonColors.filter((c) => c !== color),
    };
    setSettings(nextSettings);
    await handleSaveSettings(`"${color}" hızlı renk listesinden kaldırıldı.`, nextSettings);
  };

  const handleResetPresets = async () => {
    setPresetFormError("");
    if (!window.confirm("Beden paketleri, tekil bedenler ve renk ön tanımları varsayılan listeye sıfırlansın mı?")) {
      return;
    }
    const nextSettings: BoutiqueSettings = {
      ...settings,
      sizePresets: DEFAULT_SIZE_PRESETS.map((p) => ({ label: p.label, sizes: [...p.sizes] })),
      commonSizes: [...COMMON_BOUTIQUE_SIZES],
      commonColors: [...COMMON_BOUTIQUE_COLORS],
    };
    setSettings(nextSettings);
    await handleSaveSettings("Beden ve renk ön tanımları varsayılana sıfırlandı!", nextSettings);
  };

  // 5. Product Save Handler
  const handleSaveProduct = async (prod: StoreProduct) => {
    const cleanCategory = sanitizeCategoryName(prod.category);
    if (!cleanCategory || isReservedCategoryName(cleanCategory)) {
      alert("Lütfen ürün için geçerli bir kategori seçin (kategori seçimi zorunludur).");
      return;
    }

    const cleanedSizes = sizesInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const cleanedColors = colorsInput
      .split(",")
      .map((c) => c.trim())
      .filter(Boolean);

    // Never fall back to a stale or placeholder sample image when images are cleared.
    const validImages = productImages.filter((img) => isValidProductImageUrl(img));
    if (validImages.length === 0) {
      const msg = "Lütfen en az 1 ürün fotoğrafı yükleyin veya görsel URL'si ekleyin.";
      setImageUploadError(msg);
      alert(msg);
      return;
    }

    const finalImages = validImages;
    const primaryImage = finalImages[0];

    const cleanTitle = sanitizeInput(prod.title || "Yeni Ürün");
    const generatedSlug = (prod.slug && prod.slug !== "yeni-urun" && prod.slug.trim() !== "")
      ? prod.slug.trim()
      : cleanTitle
          .toLowerCase()
          .replace(/ğ/g, "g")
          .replace(/ü/g, "u")
          .replace(/ş/g, "s")
          .replace(/ı/g, "i")
          .replace(/ö/g, "o")
          .replace(/ç/g, "c")
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || `urun-${Date.now()}`;

    // Cleaned colorVariants
    const validColorVariants = colorVariants
      .filter((v) => v.color.trim() !== "" && v.sizes.length > 0)
      .map((v) => ({
        color: sanitizeInput(v.color.trim()),
        sizes: v.sizes.map((s) => sanitizeInput(s.trim())).filter(Boolean),
        sizeStocks: v.sizeStocks && Object.keys(v.sizeStocks).length > 0 ? v.sizeStocks : undefined
      }));

    // Aggregate colors and sizes from variants & direct input
    const variantColors = validColorVariants.map((v) => v.color);
    const variantSizes = Array.from(new Set(validColorVariants.flatMap((v) => v.sizes)));

    // When color variants are defined, use variant colors as authoritative so removed colors stay removed.
    const allColors = validColorVariants.length > 0 ? variantColors : cleanedColors;
    // When color variants are defined, use variant sizes as authoritative product sizes
    // to prevent leftover general sizes (e.g. 1, 2, 3, 4) from polluting variant products
    const pickedSizes = validColorVariants.length > 0
      ? (variantSizes.length > 0 ? variantSizes : cleanedSizes)
      : cleanedSizes;
    const allSizes = pickedSizes.length > 0 ? pickedSizes : ["Standart"];

    // Clean sizeStocks
    const cleanStocks: Record<string, number> = {};
    for (const [s, qty] of Object.entries(sizeStocks)) {
      if (allSizes.includes(s) && typeof qty === "number" && !isNaN(qty) && qty >= 0) {
        cleanStocks[s] = qty;
      }
    }

    const productToSave: StoreProduct = {
      ...prod,
      category: cleanCategory,
      title: cleanTitle,
      slug: generatedSlug,
      imageUrl: primaryImage,
      images: finalImages,
      price: Math.max(0, Number(prod.price) || 0),
      discountPrice: prod.discountPrice ? Math.max(0, Number(prod.discountPrice)) : undefined,
      sizes: allSizes,
      colors: allColors.length > 0 ? allColors : [],
      colorVariants: validColorVariants.length > 0 ? validColorVariants : undefined,
      sizeStocks: Object.keys(cleanStocks).length > 0 ? cleanStocks : undefined,
      freeShipping: prod.freeShipping === true
    };

    const missingStock = findMissingStockCells(productToSave);
    if (missingStock.length > 0) {
      alert(`Stok adedi girilmemiş beden var: ${missingStock.join(", ")}. Satıldıkça stoğun düşmesi için her bedene adet yazın (yoksa 0).`);
      return;
    }

    let updated: StoreProduct[];
    if (isCreatingProduct) {
      updated = [productToSave, ...products];
    } else {
      updated = products.map((p) => (p.id === productToSave.id ? productToSave : p));
    }
    // Only the stock cells the admin changed are sent, as deltas; the server applies them to the live stock.
    const loadedProduct = isCreatingProduct ? undefined : products.find((p) => p.id === productToSave.id);
    const stockDeltas = computeStockDeltas(loadedProduct, productToSave);
    try {
      setProducts(await saveStoreProductsAsync(updated, true, true, stockDeltas));
      handleCloseModal();
      logger.trackAdminAction("ADMIN_SAVE_PRODUCT", { productId: productToSave.id, title: productToSave.title });
      showSuccessToast(`"${productToSave.title}" ürünü başarıyla kaydedildi!`);
    } catch (err: any) {
      alert(err?.message || "Ürün sunucuya kaydedilemedi!");
    }
  };

  // 6. Product Delete Handler
  const handleDeleteProduct = async (id: string, title: string) => {
    if (window.confirm(`"${title}" ürününü silmek istediğinize emin misiniz?`)) {
      const updated = products.filter((p) => p.id !== id);
      try {
        setProducts(await saveStoreProductsAsync(updated));
        logger.trackAdminAction("ADMIN_DELETE_PRODUCT", { productId: id, title });
        showSuccessToast(`"${title}" ürünü silindi.`);
      } catch (err: any) {
        alert(err?.message || "Ürün sunucudan silinemedi!");
      }
    }
  };

  const handleClearAllProducts = async () => {
    if (window.confirm("Dikkat: Vitrindeki tüm ürünleri silmek istediğinize emin misiniz? Bu işlem geri alınamaz (daha sonra fabrika ayarlarına sıfırlayabilirsiniz).")) {
      try {
        await saveStoreProductsAsync([]);
        setProducts([]);
        logger.trackAdminAction("ADMIN_CLEAR_ALL_PRODUCTS");
        showSuccessToast("Tüm ürünler vitrinden silindi.");
      } catch (err: any) {
        alert(err?.message || "Ürünler sunucudan silinemedi!");
      }
    }
  };

  // 7. Reset Store to Defaults Handler
  const handleResetToDefaults = async () => {
    if (window.confirm("Dikkat: Bu işlem özel vitrin ayarlarınızı (kargo ücreti 125 TL, ücretsiz kargo limiti 1.500 TL'ye döner) ve ürün kataloğunuzu orijinal fabrika ayarlarına sıfırlar. Devam etmek istiyor musunuz?")) {
      try {
        await resetStoreToDefaultsAsync();
        setSettings(getBoutiqueSettings());
        setProducts(getStoreProducts());
        logger.trackAdminAction("ADMIN_RESET_STORE_DEFAULTS");
        showSuccessToast("Tüm vitrin ve ürünler orijinal varsayılan ayarlara sıfırlandı.");
      } catch (err: any) {
        alert(err?.message || "Fabrika ayarlarına sıfırlama başarısız oldu!");
      }
    }
  };

  // 8. Refresh Telemetry Stream
  const handleRefreshTelemetry = () => {
    setTelemetryLogs(logger.getRecentLogs(50));
    showSuccessToast("Telemetri kayıtları güncellendi.");
  };

  // 9. Export Telemetry
  const handleExportTelemetry = () => {
    const json = logger.exportLogsAsJson();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `misbetyy_telemetry_${Date.now()}.json`;
    a.click();
    showSuccessToast("Google Telemetri logları JSON olarak indirildi.");
  };

  const showSuccessToast = (msg: string) => {
    setSaveSuccessMsg(msg);
    setTimeout(() => setSaveSuccessMsg(""), 4000);
  };

  // Reset codes go to the owner's recovery address; the server answers the same way whether or not the admin exists.
  const openResetMode = () => {
    setAuthError("");
    setResetError("");
    setResetInfo("");
    setResetStep("request");
    setResetCodeInput("");
    setResetNewPasswordInput("");
    setResetNewPasswordConfirmInput("");
    setResetCaptchaToken("");
    setResetCaptchaKey((k) => k + 1);
    setIsResetMode(true);
  };

  const closeResetMode = () => {
    setResetError("");
    setResetCaptchaToken("");
    setIsResetMode(false);
  };

  const requestResetCode = async () => {
    setResetError("");
    setIsResetting(true);
    try {
      const res = await fetch("/api/admin/auth/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          step: "request",
          email: adminEmailInput.trim(),
          captchaToken: resetCaptchaToken,
        }),
      });
      const data = await res.json();
      setResetCaptchaToken("");
      setResetCaptchaKey((k) => k + 1);
      if (res.ok) {
        setResetInfo(data.message);
        setResetStep("confirm");
      } else {
        setResetError(data.error || "Kod gönderilemedi.");
      }
    } catch {
      setResetError("Sunucu bağlantı hatası oluştu. Lütfen tekrar deneyiniz.");
      setResetCaptchaToken("");
      setResetCaptchaKey((k) => k + 1);
    } finally {
      setIsResetting(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (resetStep === "request") {
      await requestResetCode();
      return;
    }

    setResetError("");
    if (resetNewPasswordInput !== resetNewPasswordConfirmInput) {
      setResetError("Yeni parolalar eşleşmiyor.");
      return;
    }

    setIsResetting(true);
    try {
      const res = await fetch("/api/admin/auth/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          step: "confirm",
          email: adminEmailInput.trim(),
          code: resetCodeInput,
          newPassword: resetNewPasswordInput,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setResetCodeInput("");
        setResetNewPasswordInput("");
        setResetNewPasswordConfirmInput("");
        setAdminPasswordInput("");
        setIsResetMode(false);
        setResetInfo(data.message);
      } else {
        setResetError(data.error || "Parola sıfırlanamadı.");
      }
    } catch {
      setResetError("Sunucu bağlantı hatası oluştu. Lütfen tekrar deneyiniz.");
    } finally {
      setIsResetting(false);
    }
  };

  // ================= ADMIN LOGIN SCREEN =================
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-stone-950 flex flex-col items-center justify-center p-4 text-white">
        <div className="max-w-md w-full bg-stone-900 border border-stone-800 rounded-2xl p-8 shadow-2xl">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mx-auto text-amber-400 mb-5">
            <Lock className="w-7 h-7" />
          </div>

          <h2 className="text-2xl font-serif font-bold text-center text-white tracking-tight">
            Miss Betyy Butik
          </h2>
          <p className="text-xs text-stone-400 text-center mt-1">
            Güvenli Yönetim Masası • Yetkili Girişi
          </p>

          {resetInfo && (
            <div className="mt-5 p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-300 text-xs text-center">
              {resetInfo}
            </div>
          )}

          {loginInfo && !isResetMode && (
            <div className="mt-5 p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-300 text-xs text-center">
              {loginInfo}
            </div>
          )}

          {isResetMode ? (
            <form onSubmit={handleResetSubmit} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-2">
                  Yönetici E-posta Adresi
                </label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={adminEmailInput}
                  onChange={(e) => setAdminEmailInput(e.target.value)}
                  placeholder="yonetici@missbetyy.com"
                  disabled={isResetting || resetStep === "confirm"}
                  className="w-full text-sm py-3 px-4 bg-stone-950 border border-stone-800 rounded-xl text-white outline-none focus:border-amber-500 transition-colors disabled:opacity-50"
                />
              </div>

              {resetStep === "confirm" && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-stone-300 mb-2">
                      E-postanıza gelen 6 haneli kod
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      required
                      value={resetCodeInput}
                      onChange={(e) => setResetCodeInput(e.target.value.replace(/\D/g, ""))}
                      placeholder="123456"
                      disabled={isResetting}
                      className="w-full text-sm py-3 px-4 bg-stone-950 border border-stone-800 rounded-xl text-white tracking-widest outline-none focus:border-amber-500 transition-colors disabled:opacity-50"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-300 mb-2">
                      Yeni Parola <span className="font-normal text-stone-500">(En az 10 karakter, büyük/küçük harf ve rakam)</span>
                    </label>
                    <input
                      type="password"
                      required
                      autoComplete="new-password"
                      value={resetNewPasswordInput}
                      onChange={(e) => setResetNewPasswordInput(e.target.value)}
                      disabled={isResetting}
                      className="w-full text-sm py-3 px-4 bg-stone-950 border border-stone-800 rounded-xl text-white outline-none focus:border-amber-500 transition-colors disabled:opacity-50"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-300 mb-2">
                      Yeni Parola (Tekrar)
                    </label>
                    <input
                      type="password"
                      required
                      autoComplete="new-password"
                      value={resetNewPasswordConfirmInput}
                      onChange={(e) => setResetNewPasswordConfirmInput(e.target.value)}
                      disabled={isResetting}
                      className="w-full text-sm py-3 px-4 bg-stone-950 border border-stone-800 rounded-xl text-white outline-none focus:border-amber-500 transition-colors disabled:opacity-50"
                    />
                  </div>
                </>
              )}

              {resetInfo && resetStep === "confirm" && (
                <p className="text-[11px] text-stone-400 text-center">
                  Kod 10 dakika geçerlidir. Kod gelmediyse bir dakika sonra yeni kod isteyebilirsiniz.
                </p>
              )}

              <TurnstileWidget
                key={`admin-reset-ts-${resetCaptchaKey}`}
                id="admin-reset-turnstile"
                action="admin_reset"
                theme="dark"
                onVerify={setResetCaptchaToken}
                onExpire={() => setResetCaptchaToken("")}
              />

              {resetError && (
                <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-400 text-xs text-center flex items-center justify-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{resetError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isResetting || !adminEmailInput.trim()}
                className="w-full bg-amber-500 hover:bg-amber-400 disabled:bg-stone-700 disabled:text-stone-400 text-stone-950 font-bold py-3 rounded-xl text-sm transition-all shadow-md cursor-pointer"
              >
                {isResetting
                  ? "İşleniyor..."
                  : resetStep === "request"
                    ? "Doğrulama Kodu Gönder"
                    : "Parolayı Sıfırla"}
              </button>

              <div className="flex items-center justify-between pt-2 text-xs">
                {resetStep === "confirm" ? (
                  <button
                    type="button"
                    onClick={requestResetCode}
                    disabled={isResetting}
                    className="text-stone-400 hover:text-stone-200 transition-colors disabled:opacity-50"
                  >
                    Yeni kod iste
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={closeResetMode}
                  disabled={isResetting}
                  className="text-stone-500 hover:text-stone-300 transition-colors disabled:opacity-50"
                >
                  ← Girişe dön
                </button>
              </div>
            </form>
          ) : adminPendingToken ? (
          <form onSubmit={handleAdminCodeSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-stone-300 mb-2">
                Miss Betyy e-posta adresine gönderilen 6 haneli kodu girin
              </label>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
                autoFocus
                value={loginCodeInput}
                onChange={(e) => setLoginCodeInput(e.target.value.replace(/\D/g, ""))}
                placeholder="123456"
                disabled={isSubmittingAuth}
                className="w-full text-sm py-3 px-4 bg-stone-950 border border-stone-800 rounded-xl text-white tracking-widest outline-none focus:border-amber-500 transition-colors disabled:opacity-50"
              />
            </div>

            {authError && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-400 text-xs text-center flex items-center justify-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmittingAuth || loginCodeInput.length !== 6}
              className="w-full bg-amber-500 hover:bg-amber-400 disabled:bg-stone-700 disabled:text-stone-400 text-stone-950 font-bold py-3 rounded-xl text-sm transition-all shadow-md cursor-pointer"
            >
              {isSubmittingAuth ? "Doğrulanıyor..." : "Doğrula ve Giriş Yap"}
            </button>

            <div className="flex items-center justify-between pt-2 text-xs">
              <button
                type="button"
                onClick={requestAdminLoginCode}
                disabled={isSubmittingAuth}
                className="text-stone-400 hover:text-stone-200 transition-colors disabled:opacity-50"
              >
                Yeni kod iste
              </button>
              <button
                type="button"
                onClick={backToAdminLogin}
                disabled={isSubmittingAuth}
                className="text-stone-500 hover:text-stone-300 transition-colors disabled:opacity-50"
              >
                ← Girişe dön
              </button>
            </div>
          </form>
          ) : (
          <form onSubmit={handleAdminLoginSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-stone-300 mb-2">
                Yönetici E-posta Adresi
              </label>
              <div className="relative flex items-center">
                <div className="absolute left-4 text-amber-500/80 pointer-events-none flex items-center justify-center">
                  <User className="w-4 h-4" />
                </div>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={adminEmailInput}
                  onChange={(e) => setAdminEmailInput(e.target.value)}
                  placeholder="yonetici@missbetyy.com"
                  disabled={isSubmittingAuth}
                  className="w-full text-sm py-3 pl-11 pr-4 bg-stone-950 border border-stone-800 rounded-xl text-white outline-none focus:border-amber-500 transition-colors disabled:opacity-50"
                  autoFocus
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-xs font-semibold text-stone-300">
                  Yönetici Parolası
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-stone-400 hover:text-stone-200 text-[11px] flex items-center gap-1 transition-colors"
                >
                  {showPassword ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>Gizle</span>
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      <span>Göster</span>
                    </>
                  )}
                </button>
              </div>

              <div className="relative flex items-center">
                <div className="absolute left-4 text-amber-500/80 pointer-events-none flex items-center justify-center">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={adminPasswordInput}
                  onChange={(e) => setAdminPasswordInput(e.target.value)}
                  placeholder="••••••••••••"
                  disabled={isSubmittingAuth}
                  className="w-full text-sm py-3 pl-11 pr-4 bg-stone-950 border border-stone-800 rounded-xl text-white outline-none focus:border-amber-500 transition-colors disabled:opacity-50"
                />
              </div>
            </div>

            <div className="flex justify-end -mt-2">
              <button
                type="button"
                onClick={openResetMode}
                disabled={isSubmittingAuth}
                className="text-[11px] text-amber-400 hover:text-amber-300 transition-colors disabled:opacity-50"
              >
                Şifremi unuttum
              </button>
            </div>

            <TurnstileWidget
              key={`admin-login-ts-${loginCaptchaKey}`}
              id="admin-login-turnstile"
              action="admin_login"
              theme="dark"
              onVerify={setLoginCaptchaToken}
              onExpire={() => setLoginCaptchaToken("")}
            />

            {authError && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-400 text-xs text-center flex items-center justify-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmittingAuth || !adminEmailInput.trim() || !adminPasswordInput}
              className="w-full bg-amber-500 hover:bg-amber-400 disabled:bg-stone-700 disabled:text-stone-400 text-stone-950 font-bold py-3 rounded-xl text-sm transition-all shadow-md cursor-pointer flex items-center justify-center gap-2"
            >
              {isSubmittingAuth ? (
                <>
                  <div className="w-4 h-4 border-2 border-stone-950 border-t-transparent rounded-full animate-spin" />
                  <span>Doğrulanıyor...</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4 text-stone-950" />
                  <span>Giriş Yap</span>
                </>
              )}
            </button>

            <div className="text-center pt-2">
              <Link href="/" className="text-xs text-stone-500 hover:text-stone-300 transition-colors">
                ← Vitrin Sitesine Dön
              </Link>
            </div>

            {/* Security Guarantee Box */}
            <div className="mt-6 pt-5 border-t border-stone-800/80 space-y-2">
              <div className="flex items-center justify-center gap-1.5 text-[11px] text-emerald-400 font-medium">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>PBKDF2 & HMAC-SHA256 Oturum Koruması</span>
              </div>
              <p className="text-[11px] text-stone-500 text-center leading-relaxed">
                5 hatalı denemede otomatik IP ve hesap kilidi uygulanır. Oturumlar HttpOnly imzalı çerez ve veritabanı sürüm doğrulaması ile korunur.
              </p>
            </div>
          </form>
          )}
        </div>
      </div>
    );
  }

  // ================= AUTHENTICATED DASHBOARD =================
  return (
    <div className="min-h-screen bg-stone-100 text-stone-900 pb-20">
      {/* Top Navbar */}
      <header className="bg-stone-900 text-white border-b border-stone-800 sticky top-0 z-30 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 font-bold text-sm">
              MB
            </span>
            <div>
              <h1 className="text-base font-bold tracking-tight text-white flex items-center gap-2">
                <span>{settings.name}</span>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded border border-emerald-500/30">
                  Yönetim Masası
                </span>
              </h1>
              <p className="text-[11px] text-stone-400">Cloudflare D1 SQL + Telemetri</p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/"
              target="_blank"
              className="bg-stone-800 hover:bg-stone-700 text-stone-200 px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <Eye className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">Vitrine Bak</span>
            </Link>

            <button
              type="button"
              onClick={() => {
                setPasswordChangeError("");
                setIsPasswordModalOpen(true);
              }}
              className="bg-stone-800 hover:bg-stone-700 text-stone-200 px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Şifre Değiştir</span>
            </button>

            <button
              onClick={handleLogout}
              className="bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Çıkış</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6">
        {/* Toast Notification */}
        {saveSuccessMsg && (
          <div className="mb-6 p-4 bg-emerald-50 border border-emerald-300 text-emerald-800 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 animate-in fade-in shadow-xs">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>{saveSuccessMsg}</span>
          </div>
        )}

        {settingsErrorMsg && (
          <div className="mb-6 p-4 bg-rose-50 border border-rose-300 text-rose-800 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 shadow-xs">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
              <span>{settingsErrorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setSettingsErrorMsg("")}
              className="text-rose-500 hover:text-rose-800 cursor-pointer"
              aria-label="Hata mesajını kapat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setActiveTab("storefront")}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === "storefront"
                  ? "bg-stone-900 text-white shadow-xs"
                  : "bg-white text-stone-700 hover:bg-stone-200"
              }`}
            >
              <Sliders className="w-4 h-4" />
              <span>Vitrin, Kargo & Duyuru</span>
            </button>

            <button
              onClick={() => setActiveTab("contact")}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === "contact"
                  ? "bg-stone-900 text-white shadow-xs"
                  : "bg-white text-stone-700 hover:bg-stone-200"
              }`}
            >
              <Settings className="w-4 h-4" />
              <span>Mağaza & İletişim</span>
            </button>

            <button
              onClick={() => {
                setActiveTab("orders");
                loadOrders();
              }}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === "orders"
                  ? "bg-[#d82b7d] text-white shadow-xs"
                  : "bg-white text-stone-700 hover:bg-stone-200"
              }`}
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Gelen Siparişler ({orders.length})</span>
            </button>

            <button
              onClick={() => setActiveTab("products")}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === "products"
                  ? "bg-stone-900 text-white shadow-xs"
                  : "bg-white text-stone-700 hover:bg-stone-200"
              }`}
            >
              <Package className="w-4 h-4" />
              <span>Ürün Kataloğu ({products.length})</span>
            </button>

            <button
              onClick={() => {
                setActiveTab("payments");
                loadPaymentRecords();
              }}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === "payments"
                  ? "bg-stone-900 text-white shadow-xs"
                  : "bg-white text-stone-700 hover:bg-stone-200"
              }`}
            >
              <Activity className="w-4 h-4" />
              <span>Ödeme Kayıtları</span>
            </button>

            <button
              onClick={() => setActiveTab("telemetry")}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === "telemetry"
                  ? "bg-stone-900 text-white shadow-xs"
                  : "bg-white text-stone-700 hover:bg-stone-200"
              }`}
            >
              <Activity className="w-4 h-4" />
              <span>Google Telemetri & Loglar</span>
            </button>
          </div>

          {(activeTab === "storefront" || activeTab === "contact") && (
            <button
              onClick={() => handleSaveSettings(activeTab === "storefront" ? "Vitrin ayarları başarıyla kaydedildi!" : "İletişim bilgileri başarıyla kaydedildi!")}
              disabled={isSavingSettings}
              className="ml-auto bg-stone-900 hover:bg-stone-800 text-white font-bold py-2 px-4 rounded-xl text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isSavingSettings ? "Kaydediliyor..." : "Ayarları Kaydet"}</span>
            </button>
          )}
        </div>

        {/* ================= TAB 1: STOREFRONT & ANNOUNCEMENT ================= */}
        {activeTab === "storefront" && (
          <div className="mt-6 space-y-6">
            {/* Top Announcement Bar Settings */}
            <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-xs">
              <div className="flex items-center justify-between pb-4 border-b border-stone-100">
                <div>
                  <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
                    <span>Üst Kampanya Duyuru Barı</span>
                    <span className="text-xs bg-rose-100 text-rose-800 px-2 py-0.5 rounded font-mono">
                      Miss Betyy Stili
                    </span>
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Sayfanın en tepesindeki koyu bordo kampanya duyuru çubuğunu yönetin.
                  </p>
                </div>
                <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.announcement.enabled}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        announcement: { ...settings.announcement, enabled: e.target.checked }
                      })
                    }
                    className="w-4 h-4 rounded text-stone-900 accent-stone-900"
                  />
                  <span>{settings.announcement.enabled ? "Aktif" : "Pasif"}</span>
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Rozet / Vurgu Metni
                  </label>
                  <input
                    type="text"
                    value={settings.announcement.badge || ""}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        announcement: { ...settings.announcement, badge: e.target.value }
                      })
                    }
                    placeholder="FIRSAT"
                    className="w-full text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-lg outline-none focus:border-stone-900"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Duyuru Metni
                  </label>
                  <input
                    type="text"
                    value={settings.announcement?.text || ""}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        announcement: { ...settings.announcement, text: e.target.value }
                      })
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        handleSaveSettings("Üst duyuru metni başarıyla kaydedildi ve vitrinde yayına alındı!");
                      }
                    }}
                    placeholder="TÜM TÜRKİYE'YE AYNI GÜN KARGO..."
                    className="w-full text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-lg outline-none focus:border-stone-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Link Metni
                  </label>
                  <input
                    type="text"
                    value={settings.announcement?.linkText || ""}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        announcement: { ...settings.announcement, linkText: e.target.value }
                      })
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        handleSaveSettings("Üst duyuru metni başarıyla kaydedildi ve vitrinde yayına alındı!");
                      }
                    }}
                    placeholder="Koleksiyonu İncele"
                    className="w-full text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-lg outline-none focus:border-stone-900"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Link URL'si (Hedef Sayfa / Kampanya Bağlantısı)
                  </label>
                  <input
                    type="text"
                    value={settings.announcement?.linkUrl || ""}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        announcement: { ...settings.announcement, linkUrl: e.target.value }
                      })
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        handleSaveSettings("Üst duyuru metni başarıyla kaydedildi ve vitrinde yayına alındı!");
                      }
                    }}
                    placeholder="/checkout veya boş bırakınız"
                    className="w-full text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-lg outline-none focus:border-stone-900"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 mt-4 border-t border-stone-100">
                <p className="text-[11px] text-stone-500">
                  <strong>Not:</strong> Buradaki alan yalnızca en üstteki duyuru yazısını değiştirir. Güncel kargo ücretini ve ücretsiz kargo limitini hemen alttaki <strong>&ldquo;Kargo Fiyatlandırma &amp; Ücretsiz Kargo Ayarları&rdquo;</strong> bölümünden belirleyin.
                </p>
                <button
                  type="button"
                  onClick={() => handleSaveSettings("Üst duyuru metni başarıyla kaydedildi ve vitrinde yayına alındı!")}
                  disabled={isSavingSettings}
                  className="bg-[#701238] hover:bg-[#5a0e2d] text-white font-bold py-2 px-5 rounded-xl text-xs flex items-center gap-1.5 transition-all shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSavingSettings ? "Kaydediliyor..." : "Duyuru Metnini Kaydet"}</span>
                </button>
              </div>
            </div>

            {/* Shipping Fee & Free Shipping Threshold Control */}
            <div className="bg-white rounded-2xl border border-amber-200/80 p-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-stone-100">
                <div>
                  <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
                    <Truck className="w-4 h-4 text-amber-700" />
                    <span>Kargo Fiyatlandırma &amp; Ücretsiz Kargo Ayarları (₺)</span>
                    <span className="text-xs bg-amber-100 text-amber-900 px-2 py-0.5 rounded font-mono font-bold">
                      Sepet &amp; Ödeme Kuralı
                    </span>
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Kargo firması zam yaptıkça standart kargo ücretini buradan artırabilir, ayrıca hangi sepet tutarından sonra kargonun ücretsiz olacağını belirleyebilirsiniz.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-4">
                {/* Standard Shipping Fee */}
                <div className="p-4 rounded-xl bg-stone-50/80 border border-stone-200 space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-stone-800 mb-1">
                      Standart Kargo Ücreti (₺)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={5}
                      value={settings.shippingFee ?? 125}
                      onChange={(e) => {
                        const raw = e.target.value;
                        const num = raw === "" ? 0 : Math.max(0, Math.round((Number(raw) || 0) * 100) / 100);
                        setSettings({
                          ...settings,
                          shippingFee: num,
                        });
                      }}
                      className="w-full text-sm font-mono font-bold p-2.5 bg-white border border-stone-200 rounded-lg outline-none focus:border-stone-900"
                      placeholder="125"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[100, 125, 150, 200].map((feePreset) => (
                      <button
                        key={feePreset}
                        type="button"
                        onClick={() => setSettings({ ...settings, shippingFee: feePreset })}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                          settings.shippingFee === feePreset
                            ? "bg-stone-900 text-white border-stone-900"
                            : "bg-white text-stone-700 border-stone-200 hover:bg-stone-100"
                        }`}
                      >
                        {feePreset.toLocaleString("tr-TR")} ₺
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-stone-500">
                    {(settings.shippingFee ?? 125) === 0
                      ? "Kargo ücreti 0 ₺ ayarlı (tüm siparişler ücretsiz)."
                      : `Limit altındaki siparişlerde sepete otomatik ${(settings.shippingFee ?? 125).toLocaleString("tr-TR")} ₺ kargo eklenir.`}
                  </p>
                </div>

                {/* Free Shipping Threshold */}
                <div className="p-4 rounded-xl bg-stone-50/80 border border-stone-200 space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-stone-800 mb-1">
                      Ücretsiz Kargo Sepet Alt Limiti (₺) — &ldquo;Şu fiyattan sonra ücretsiz&rdquo;
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={50}
                      value={settings.freeShippingThreshold ?? 1500}
                      onChange={(e) => {
                        const raw = e.target.value;
                        const num = raw === "" ? 0 : Math.max(0, Math.round(Number(raw) || 0));
                        setSettings({
                          ...settings,
                          freeShippingThreshold: num,
                        });
                      }}
                      className="w-full text-sm font-mono font-bold p-2.5 bg-white border border-stone-200 rounded-lg outline-none focus:border-stone-900"
                      placeholder="1500"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[1500, 2500, 3000, 5000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setSettings({ ...settings, freeShippingThreshold: preset })}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                          settings.freeShippingThreshold === preset
                            ? "bg-amber-600 text-white border-amber-600"
                            : "bg-white text-stone-700 border-stone-200 hover:bg-stone-100"
                        }`}
                      >
                        {preset.toLocaleString("tr-TR")} ₺
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-stone-500">
                    {(settings.freeShippingThreshold ?? 0) === 0
                      ? "Tüm siparişlerde kargo ücretsiz."
                      : `${(settings.freeShippingThreshold ?? 1500).toLocaleString("tr-TR")} TL ve üzeri siparişlerde kargo 0 ₺ olur.`}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 mt-4 border-t border-stone-100">
                <p className="text-[11px] text-stone-500">
                  Tekil bir üründe &ldquo;Kargo Ücretsiz&rdquo; işaretliyse o ürün tutara bakılmaksızın her zaman ücretsiz kalır.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isSavingSettings}
                    onClick={() => {
                      const limit = Math.max(0, Math.round(Number(settings.freeShippingThreshold) || 0));
                      const fee = Math.max(0, Math.round((Number(settings.shippingFee) ?? 125) * 100) / 100);
                      const updatedAnnouncement =
                        limit === 0
                          ? "TÜM TÜRKİYE'YE AYNI GÜN HIZLI KARGO • TÜM SİPARİŞLERDE KARGO BEDAVA!"
                          : `TÜM TÜRKİYE'YE AYNI GÜN HIZLI KARGO • ${limit.toLocaleString("tr-TR")} TL VE ÜZERİ TÜM SİPARİŞLERDE KARGO BEDAVA!`;
                      const nextSettings: BoutiqueSettings = {
                        ...settings,
                        shippingFee: fee,
                        freeShippingThreshold: limit,
                        announcement: {
                          ...settings.announcement,
                          text: updatedAnnouncement,
                        },
                      };
                      setSettings(nextSettings);
                      handleSaveSettings(
                        `Kargo ayarları (Ücret: ${fee.toLocaleString("tr-TR")} ₺, Ücretsiz Limit: ${limit.toLocaleString("tr-TR")} ₺) ve duyuru yazısı kaydedildi!`,
                        nextSettings
                      );
                    }}
                    className="bg-amber-600 hover:bg-amber-700 text-white font-bold py-2 px-4 rounded-xl text-xs flex items-center gap-1.5 transition-all shadow-xs disabled:opacity-50 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Kaydet &amp; Duyuru Yazısına Yansıt</span>
                  </button>
                  <button
                    type="button"
                    disabled={isSavingSettings}
                    onClick={() =>
                      handleSaveSettings(
                        `Kargo ayarları kaydedildi! (Kargo Ücreti: ${(settings.shippingFee ?? 125).toLocaleString("tr-TR")} ₺, Ücretsiz Limit: ${(settings.freeShippingThreshold ?? 1500).toLocaleString("tr-TR")} ₺)`
                      )
                    }
                    className="bg-stone-900 hover:bg-stone-800 text-white font-bold py-2 px-4 rounded-xl text-xs flex items-center gap-1.5 transition-all shadow-xs disabled:opacity-50 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{isSavingSettings ? "Kaydediliyor..." : "Kargo Ayarlarını Kaydet"}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Dynamic Product Categories Management */}
            <div id="admin-categories-section" className="bg-white rounded-2xl border border-stone-200 p-6 shadow-xs">
              <div className="pb-4 border-b border-stone-100 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
                    <Tag className="w-4 h-4 text-[#d82b7d]" />
                    <span>Ürün Kategorileri Yönetimi</span>
                    <span className="text-xs bg-pink-100 text-[#c2256b] font-bold px-2 py-0.5 rounded font-mono">
                      {configuredCategories.length}/{MAX_PRODUCT_CATEGORIES} Kategori
                    </span>
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Mağaza üst menüsü, filtre çekmecesi, alt bilgi ve ürün ekleme ekranındaki kategorileri ekleyin, yeniden adlandırın, sıralayın veya kaldırın.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleResetCategories}
                  disabled={isSavingSettings}
                  className="bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold py-2 px-3.5 rounded-xl text-xs flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Varsayılana Sıfırla</span>
                </button>
              </div>

              <div className="mt-4 space-y-4">
                {/* Add New Category Input */}
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={newCategoryInput}
                    maxLength={MAX_CATEGORY_NAME_LENGTH}
                    onChange={(e) => {
                      setNewCategoryInput(e.target.value);
                      if (categoryFormError) setCategoryFormError("");
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddCategory();
                      }
                    }}
                    placeholder="Yeni kategori adı (ör. Abiye, Triko, Pantolon, Aksesuar)..."
                    className="flex-1 text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-xl outline-none focus:border-stone-900"
                  />
                  <button
                    type="button"
                    onClick={handleAddCategory}
                    disabled={isSavingSettings || !newCategoryInput.trim() || configuredCategories.length >= MAX_PRODUCT_CATEGORIES}
                    className="bg-[#d82b7d] hover:bg-[#c2256b] text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Kategori Ekle</span>
                  </button>
                </div>

                {categoryFormError && (
                  <p className="text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                    {categoryFormError}
                  </p>
                )}

                {/* Existing Categories List */}
                <div className="divide-y divide-stone-100 border border-stone-200 rounded-xl overflow-hidden bg-stone-50/40">
                  {configuredCategories.map((cat, idx) => {
                    const count = categoryProductCounts.get(cat.toLocaleLowerCase("tr-TR")) || 0;
                    const isEditingThis = editingCategoryIdx === idx;
                    return (
                      <div
                        key={`${cat}-${idx}`}
                        className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-white hover:bg-stone-50/70 transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <span className="text-[11px] font-mono text-stone-400 w-5 text-center shrink-0">
                            {idx + 1}.
                          </span>
                          {isEditingThis ? (
                            <div className="flex items-center gap-1.5 flex-1 max-w-sm">
                              <input
                                type="text"
                                value={editingCategoryDraft}
                                maxLength={MAX_CATEGORY_NAME_LENGTH}
                                onChange={(e) => setEditingCategoryDraft(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    handleConfirmRenameCategory(idx);
                                  } else if (e.key === "Escape") {
                                    setEditingCategoryIdx(null);
                                    setEditingCategoryDraft("");
                                  }
                                }}
                                autoFocus
                                className="flex-1 text-xs px-2.5 py-1.5 bg-stone-50 border border-stone-900 rounded-lg outline-none font-semibold"
                              />
                              <button
                                type="button"
                                onClick={() => handleConfirmRenameCategory(idx)}
                                disabled={isSavingSettings}
                                className="bg-stone-900 hover:bg-stone-800 text-white text-[11px] font-bold px-2.5 py-1.5 rounded-lg cursor-pointer disabled:opacity-50"
                              >
                                Kaydet
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCategoryIdx(null);
                                  setEditingCategoryDraft("");
                                  setCategoryFormError("");
                                }}
                                className="bg-stone-100 hover:bg-stone-200 text-stone-600 text-[11px] font-semibold px-2 py-1.5 rounded-lg cursor-pointer"
                              >
                                İptal
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-xs font-bold text-stone-900 truncate">
                                {cat}
                              </span>
                              <span className="text-[10px] font-mono text-stone-500 bg-stone-100 px-2 py-0.5 rounded-full shrink-0">
                                {count} ürün
                              </span>
                            </div>
                          )}
                        </div>

                        {!isEditingThis && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleMoveCategory(idx, -1)}
                              disabled={isSavingSettings || idx === 0}
                              title="Yukarı taşı"
                              className="p-1.5 rounded-lg border border-stone-200 text-stone-600 hover:bg-stone-100 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveCategory(idx, 1)}
                              disabled={isSavingSettings || idx === configuredCategories.length - 1}
                              title="Aşağı taşı"
                              className="p-1.5 rounded-lg border border-stone-200 text-stone-600 hover:bg-stone-100 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCategoryIdx(idx);
                                setEditingCategoryDraft(cat);
                                setCategoryFormError("");
                              }}
                              disabled={isSavingSettings}
                              title="Yeniden adlandır"
                              className="p-1.5 rounded-lg border border-stone-200 text-stone-700 hover:bg-stone-100 disabled:opacity-40 cursor-pointer"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCategory(idx)}
                              disabled={isSavingSettings || configuredCategories.length <= 1}
                              title={
                                configuredCategories.length <= 1
                                  ? "En az 1 kategori bulunmalıdır"
                                  : "Kategoriyi kaldır"
                              }
                              className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 disabled:opacity-30 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                <p className="text-[11px] text-stone-500">
                  İpucu: Bir kategoriyi yeniden adlandırdığınızda o kategorideki mevcut ürünlerin ve vitrin kartlarının kategori eşleşmesi otomatik güncellenir. &ldquo;TÜM ÜRÜNLER&rdquo; ve &ldquo;İNDİRİMDEKİLER&rdquo; sekmeleri mağazada her zaman otomatik gösterilir.
                </p>
              </div>
            </div>

            {/* Dynamic Size & Color Presets Management */}
            <div id="admin-presets-section" className="bg-white rounded-2xl border border-stone-200 p-6 shadow-xs space-y-5">
              <div className="pb-4 border-b border-stone-100 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#d82b7d]" />
                    <span>Hızlı Beden &amp; Renk Ön Tanımları Yönetimi</span>
                    <span className="text-xs bg-pink-100 text-[#c2256b] font-bold px-2 py-0.5 rounded font-mono">
                      {configuredSizePresets.length} Paket • {configuredCommonSizes.length} Beden • {configuredCommonColors.length} Renk
                    </span>
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Ürün eklerken tek tıkla seçilen beden serilerini (ör. 52–60, XS–5XL, Çocuk Yaş Grupları), tekil beden butonlarını ve hızlı renkleri buradan özelleştirin.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleResetPresets}
                  disabled={isSavingSettings}
                  className="bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold py-2 px-3.5 rounded-xl text-xs flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Ön Tanımları Sıfırla</span>
                </button>
              </div>

              {presetFormError && (
                <p className="text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                  {presetFormError}
                </p>
              )}

              {/* 1. Beden Paketleri */}
              <div className="space-y-3">
                <span className="text-xs font-bold text-stone-800 block">
                  Hızlı Beden Paketleri ({configuredSizePresets.length}/{MAX_SIZE_PRESETS})
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    type="text"
                    value={newPresetLabelInput}
                    maxLength={50}
                    onChange={(e) => {
                      setNewPresetLabelInput(e.target.value);
                      if (presetFormError) setPresetFormError("");
                    }}
                    placeholder="Paket adı (ör. 52 - 60 Büyük Beden)"
                    className="sm:col-span-5 text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-xl outline-none focus:border-stone-900"
                  />
                  <input
                    type="text"
                    value={newPresetSizesInput}
                    onChange={(e) => {
                      setNewPresetSizesInput(e.target.value);
                      if (presetFormError) setPresetFormError("");
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddSizePreset();
                      }
                    }}
                    placeholder="Bedenler virgülle (ör. 52, 54, 56, 58, 60)"
                    className="sm:col-span-5 text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-xl outline-none focus:border-stone-900"
                  />
                  <button
                    type="button"
                    onClick={handleAddSizePreset}
                    disabled={isSavingSettings || !newPresetLabelInput.trim() || !newPresetSizesInput.trim()}
                    className="sm:col-span-2 bg-[#d82b7d] hover:bg-[#c2256b] text-white font-bold px-3 py-2.5 rounded-xl text-xs flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Paket Ekle</span>
                  </button>
                </div>

                <div className="divide-y divide-stone-100 border border-stone-200 rounded-xl overflow-hidden">
                  {configuredSizePresets.map((preset, idx) => (
                    <div
                      key={`${preset.label}-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-white hover:bg-stone-50/70"
                    >
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="text-[11px] font-mono text-stone-400 w-5 text-center shrink-0">
                          {idx + 1}.
                        </span>
                        <span className="text-xs font-bold text-stone-900">{preset.label}</span>
                        <span className="text-[11px] font-mono text-stone-600 bg-stone-100 px-2 py-0.5 rounded-md">
                          {preset.sizes.join(", ")}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleMoveSizePreset(idx, -1)}
                          disabled={isSavingSettings || idx === 0}
                          title="Yukarı taşı"
                          className="p-1.5 rounded-lg border border-stone-200 text-stone-600 hover:bg-stone-100 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveSizePreset(idx, 1)}
                          disabled={isSavingSettings || idx === configuredSizePresets.length - 1}
                          title="Aşağı taşı"
                          className="p-1.5 rounded-lg border border-stone-200 text-stone-600 hover:bg-stone-100 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSizePreset(idx)}
                          disabled={isSavingSettings || configuredSizePresets.length <= 1}
                          title="Paketi kaldır"
                          className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 disabled:opacity-30 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 2. Tekil Hızlı Bedenler & 3. Sık Kullanılan Renkler */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-stone-100">
                <div className="space-y-2.5">
                  <span className="text-xs font-bold text-stone-800 block">
                    Tekil Hızlı Bedenler ({configuredCommonSizes.length}/{MAX_COMMON_PRESETS})
                  </span>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newCommonSizeInput}
                      maxLength={24}
                      onChange={(e) => setNewCommonSizeInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddCommonSize();
                        }
                      }}
                      placeholder="Ör. 62, 6XL, 7-8 Yaş"
                      className="flex-1 text-xs p-2 bg-stone-50 border border-stone-200 rounded-xl outline-none focus:border-stone-900"
                    />
                    <button
                      type="button"
                      onClick={handleAddCommonSize}
                      disabled={isSavingSettings || !newCommonSizeInput.trim()}
                      className="bg-stone-900 hover:bg-stone-800 text-white font-bold px-3 py-2 rounded-xl text-xs cursor-pointer disabled:opacity-50"
                    >
                      + Beden Ekle
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5 p-2.5 bg-stone-50 border border-stone-200 rounded-xl">
                    {configuredCommonSizes.map((sz) => (
                      <span
                        key={sz}
                        className="inline-flex items-center gap-1 bg-white border border-stone-200 text-stone-800 text-[11px] font-semibold px-2 py-0.5 rounded-md"
                      >
                        <span>{sz}</span>
                        <button
                          type="button"
                          onClick={() => handleDeleteCommonSize(sz)}
                          disabled={isSavingSettings || configuredCommonSizes.length <= 1}
                          className="text-stone-400 hover:text-rose-600 cursor-pointer disabled:opacity-30"
                          title="Kaldır"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <span className="text-xs font-bold text-stone-800 block">
                    Sık Kullanılan Renkler ({configuredCommonColors.length}/{MAX_COMMON_PRESETS})
                  </span>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newCommonColorInput}
                      maxLength={30}
                      onChange={(e) => setNewCommonColorInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddCommonColor();
                        }
                      }}
                      placeholder="Ör. Şampanya, Lila, Antrasit"
                      className="flex-1 text-xs p-2 bg-stone-50 border border-stone-200 rounded-xl outline-none focus:border-stone-900"
                    />
                    <button
                      type="button"
                      onClick={handleAddCommonColor}
                      disabled={isSavingSettings || !newCommonColorInput.trim()}
                      className="bg-stone-900 hover:bg-stone-800 text-white font-bold px-3 py-2 rounded-xl text-xs cursor-pointer disabled:opacity-50"
                    >
                      + Renk Ekle
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5 p-2.5 bg-stone-50 border border-stone-200 rounded-xl">
                    {configuredCommonColors.map((col) => (
                      <span
                        key={col}
                        className="inline-flex items-center gap-1 bg-white border border-stone-200 text-stone-800 text-[11px] font-semibold px-2 py-0.5 rounded-md"
                      >
                        <span>{col}</span>
                        <button
                          type="button"
                          onClick={() => handleDeleteCommonColor(col)}
                          disabled={isSavingSettings || configuredCommonColors.length <= 1}
                          className="text-stone-400 hover:text-rose-600 cursor-pointer disabled:opacity-30"
                          title="Kaldır"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Marquee Ticker Settings */}
            <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-xs">
              <div className="flex items-center justify-between pb-4 border-b border-stone-100">
                <div>
                  <h3 className="text-base font-bold text-stone-900">
                    Kayan Yazı Şeridi (Marquee Ticker)
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Başlığın hemen altındaki kayan moda ve indirim duyuru satırı.
                  </p>
                </div>
                <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.ticker.enabled}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        ticker: { ...settings.ticker, enabled: e.target.checked }
                      })
                    }
                    className="w-4 h-4 rounded text-stone-900 accent-stone-900"
                  />
                  <span>{settings.ticker.enabled ? "Aktif" : "Pasif"}</span>
                </label>
              </div>

              <div className="mt-4">
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Kayan Metin İçeriği
                </label>
                <textarea
                  rows={2}
                  value={settings.ticker.text}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      ticker: { ...settings.ticker, text: e.target.value }
                    })
                  }
                  className="w-full text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-lg outline-none focus:border-stone-900"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 mt-4 border-t border-stone-100">
                <p className="text-[11px] text-stone-500">
                  Kayan yazı şeridi anasayfada logonun hemen altındaki pembe şeritte akar.
                </p>
                <button
                  type="button"
                  onClick={() => handleSaveSettings("Kayan yazı metni başarıyla kaydedildi ve vitrinde yayına alındı!")}
                  disabled={isSavingSettings}
                  className="bg-[#d82b7d] hover:bg-[#c2256b] text-white font-bold py-2 px-5 rounded-xl text-xs flex items-center gap-1.5 transition-all shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSavingSettings ? "Kaydediliyor..." : "Kayan Yazıyı Kaydet"}</span>
                </button>
              </div>
            </div>

            {/* Miss Betyy Logo & Yazı Tipi Seçenekleri */}
            <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-xs">
              <div className="pb-4 border-b border-stone-100">
                <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
                  <span>Miss Betyy Logo &amp; Yazı Tipi Seçenekleri</span>
                  <span className="text-xs bg-pink-100 text-[#c2256b] font-bold px-2 py-0.5 rounded font-mono">
                    Pembe Marka Kimliği
                  </span>
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  Fiziki mağaza tabelanızdaki orijinal neon pembe logoya ve farklı yazı tipi seçeneklerine göre vitrin başlığınızı belirleyin.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
                {/* Option 1: Comfortaa (Original Signboard) */}
                <div
                  onClick={() => setSettings({ ...settings, logoFont: "comfortaa" })}
                  className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    (settings.logoFont || "comfortaa") === "comfortaa"
                      ? "border-[#d82b7d] bg-pink-50/50 shadow-xs"
                      : "border-stone-200 hover:border-stone-300 bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-stone-600">Modern Yuvarlak Neon</span>
                    {(settings.logoFont || "comfortaa") === "comfortaa" && (
                      <span className="text-[10px] bg-[#d82b7d] text-white font-bold px-1.5 py-0.5 rounded">Seçili (Tabela)</span>
                    )}
                  </div>
                  <div className="font-comfortaa text-xl font-bold lowercase text-stone-900 tracking-tight">
                    miss betyy
                  </div>
                  <div className="text-[9px] font-bold tracking-[0.3em] text-[#d82b7d] uppercase mt-0.5 font-sans">
                    B U T İ K
                  </div>
                  <p className="text-[10px] text-stone-400 mt-2">
                    Orijinal mağaza tabelanızdaki yuvarlak neon harflerle birebir uyumlu yazı tipi.
                  </p>
                </div>

                {/* Option 2: Outfit */}
                <div
                  onClick={() => setSettings({ ...settings, logoFont: "outfit" })}
                  className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    settings.logoFont === "outfit"
                      ? "border-[#d82b7d] bg-pink-50/50 shadow-xs"
                      : "border-stone-200 hover:border-stone-300 bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-stone-600">Lüks Geometrik Modern</span>
                    {settings.logoFont === "outfit" && (
                      <span className="text-[10px] bg-[#d82b7d] text-white font-bold px-1.5 py-0.5 rounded">Seçili</span>
                    )}
                  </div>
                  <div className="font-outfit text-xl font-extrabold uppercase text-stone-900 tracking-wide">
                    MISS BETYY
                  </div>
                  <div className="text-[9px] font-bold tracking-[0.3em] text-[#d82b7d] uppercase mt-0.5 font-sans">
                    B U T İ K
                  </div>
                  <p className="text-[10px] text-stone-400 mt-2">
                    Lüks haute couture butikler için ferah ve modern geometrik büyük harfler.
                  </p>
                </div>

                {/* Option 3: Playfair */}
                <div
                  onClick={() => setSettings({ ...settings, logoFont: "playfair" })}
                  className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    settings.logoFont === "playfair"
                      ? "border-[#d82b7d] bg-pink-50/50 shadow-xs"
                      : "border-stone-200 hover:border-stone-300 bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-stone-600">Zarif Klasik Serif</span>
                    {settings.logoFont === "playfair" && (
                      <span className="text-[10px] bg-[#d82b7d] text-white font-bold px-1.5 py-0.5 rounded">Seçili</span>
                    )}
                  </div>
                  <div className="font-playfair text-xl font-bold text-stone-900">
                    Miss Betyy
                  </div>
                  <div className="text-[9px] font-bold tracking-[0.3em] text-[#d82b7d] uppercase mt-0.5 font-sans">
                    B U T İ K
                  </div>
                  <p className="text-[10px] text-stone-400 mt-2">
                    Vogue ve yüksek moda dergisi stili asil tırnaklı yazı karakteri.
                  </p>
                </div>

                {/* Option 4: Montserrat */}
                <div
                  onClick={() => setSettings({ ...settings, logoFont: "montserrat" })}
                  className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    settings.logoFont === "montserrat"
                      ? "border-[#d82b7d] bg-pink-50/50 shadow-xs"
                      : "border-stone-200 hover:border-stone-300 bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-stone-600">Cesur Moda Grotesk</span>
                    {settings.logoFont === "montserrat" && (
                      <span className="text-[10px] bg-[#d82b7d] text-white font-bold px-1.5 py-0.5 rounded">Seçili</span>
                    )}
                  </div>
                  <div className="font-montserrat text-xl font-black uppercase text-stone-900 tracking-tight">
                    MISS BETYY
                  </div>
                  <div className="text-[9px] font-bold tracking-[0.3em] text-[#d82b7d] uppercase mt-0.5 font-sans">
                    B U T İ K
                  </div>
                  <p className="text-[10px] text-stone-400 mt-2">
                    Güçlü, tok ve iddialı modern moda markası görünümü.
                  </p>
                </div>
              </div>
            </div>

            {/* ================= ANA SEZON BÜYÜK BANNERI (HERO BANNER) ================= */}
            <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-xs">
              <div className="pb-4 border-b border-stone-100 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#d82b7d]" />
                    <span>Vitrinde Ana Sezon Büyük Bannerı (Hero Banner)</span>
                    <span className="text-xs bg-pink-100 text-[#c2256b] font-bold px-2 py-0.5 rounded font-mono">
                      Görsel & Metin
                    </span>
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Anasayfanın en üstünde yer alan büyük karşılama bannerının fotoğrafını, başlığını ve butonlarını buradan değiştirin.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleSaveSettings("Ana sezon banner değişiklikleri vitrine kaydedildi!")}
                  disabled={isSavingSettings || isUploadingHero}
                  className="bg-stone-900 hover:bg-stone-800 text-white font-bold py-2 px-4 rounded-xl text-xs flex items-center gap-1.5 transition-all shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSavingSettings ? "Kaydediliyor..." : "Bannerı Kaydet"}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-4">
                {/* Banner Form Controls */}
                <div className="lg:col-span-7 space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      Rozet Metni (Üst Etiket)
                    </label>
                    <input
                      type="text"
                      value={settings.heroBanner?.badge || "YENİ SEZON KOLEKSİYONU"}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          heroBanner: {
                            ...(settings.heroBanner || DEFAULT_BOUTIQUE_SETTINGS.heroBanner!),
                            badge: e.target.value
                          }
                        })
                      }
                      placeholder="YENİ SEZON KOLEKSİYONU"
                      className="w-full text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-lg outline-none focus:border-stone-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      Ana Başlık
                    </label>
                    <input
                      type="text"
                      value={settings.heroBanner?.title || "Özel Tasarım Elbiseler & Şık Takımlar"}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          heroBanner: {
                            ...(settings.heroBanner || DEFAULT_BOUTIQUE_SETTINGS.heroBanner!),
                            title: e.target.value
                          }
                        })
                      }
                      placeholder="Özel Tasarım Elbiseler & Şık Takımlar"
                      className="w-full text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-lg outline-none focus:border-stone-900 font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      Açıklama / Alt Metin
                    </label>
                    <textarea
                      rows={2}
                      value={settings.heroBanner?.subtitle || "Konya Karatay mağazamızdan özenle seçilmiş en yeni modeller ve doğrudan güvenli ödeme ayrıcalığı."}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          heroBanner: {
                            ...(settings.heroBanner || DEFAULT_BOUTIQUE_SETTINGS.heroBanner!),
                            subtitle: e.target.value
                          }
                        })
                      }
                      placeholder="Konya Karatay mağazamızdan özenle seçilmiş en yeni modeller..."
                      className="w-full text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-lg outline-none focus:border-stone-900"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        İkinci Buton Metni
                      </label>
                      <input
                        type="text"
                        value={settings.heroBanner?.categoryButtonText || "Takımları Gör"}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            heroBanner: {
                              ...(settings.heroBanner || DEFAULT_BOUTIQUE_SETTINGS.heroBanner!),
                              categoryButtonText: e.target.value
                            }
                          })
                        }
                        placeholder="Takımları Gör"
                        className="w-full text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-lg outline-none focus:border-stone-900"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        İkinci Buton Hedef Kategorisi
                      </label>
                      <select
                        value={settings.heroBanner?.categoryButtonCategory || configuredCategories[0] || "Takım"}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            heroBanner: {
                              ...(settings.heroBanner || DEFAULT_BOUTIQUE_SETTINGS.heroBanner!),
                              categoryButtonCategory: e.target.value
                            }
                          })
                        }
                        className="w-full text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-lg outline-none focus:border-stone-900"
                      >
                        {configuredCategories.map((cat) => (
                          <option key={cat} value={cat}>{cat}</option>
                        ))}
                        {settings.heroBanner?.categoryButtonCategory &&
                          !configuredCategories.some(
                            (c) =>
                              c.toLocaleLowerCase("tr-TR") ===
                              settings.heroBanner!.categoryButtonCategory!.toLocaleLowerCase("tr-TR")
                          ) && (
                            <option value={settings.heroBanner.categoryButtonCategory}>
                              {settings.heroBanner.categoryButtonCategory} (Listede Yok)
                            </option>
                          )}
                      </select>
                    </div>
                  </div>

                  {/* Image Options for Hero */}
                  <div className="p-3 bg-stone-50 border border-stone-200 rounded-xl space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <label className="block text-xs font-bold text-stone-800">
                        Banner Görseli
                      </label>
                      {settings.heroBanner?.imageUrl?.trim() && (
                        <button
                          type="button"
                          onClick={() =>
                            setSettings({
                              ...settings,
                              heroBanner: {
                                ...(settings.heroBanner || DEFAULT_BOUTIQUE_SETTINGS.heroBanner!),
                                imageUrl: ""
                              }
                            })
                          }
                          className="text-[11px] font-semibold text-rose-600 hover:text-rose-700 hover:underline cursor-pointer flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Görseli Temizle</span>
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <label className={`bg-[#d82b7d] hover:bg-[#c2256b] text-white px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs ${isUploadingHero ? "opacity-60 pointer-events-none" : ""}`}>
                        <Upload className="w-3.5 h-3.5" />
                        <span>{isUploadingHero ? "Yükleniyor..." : "Yeni Fotoğraf Yükle"}</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleUploadHeroImage}
                          disabled={isUploadingHero}
                          className="hidden"
                        />
                      </label>
                      <span className="text-[11px] text-stone-500">
                        Seçtiğiniz fotoğraf otomatik olarak R2 depolamaya yüklenip vitrine kaydedilir.
                      </span>
                    </div>

                    <div>
                      <input
                        type="text"
                        value={settings.heroBanner?.imageUrl || ""}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            heroBanner: {
                              ...(settings.heroBanner || DEFAULT_BOUTIQUE_SETTINGS.heroBanner!),
                              imageUrl: e.target.value
                            }
                          })
                        }
                        placeholder="Veya harici görsel URL'si girin (https://...)"
                        className="w-full text-[11px] p-2 bg-white border border-stone-200 rounded-lg outline-none focus:border-stone-900 font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* Banner Live Preview */}
                <div className="lg:col-span-5 flex flex-col justify-center">
                  <span className="text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-2">
                    Canlı Vitrin Önizlemesi
                  </span>
                  <div className="relative rounded-xl overflow-hidden bg-gradient-to-br from-stone-900 via-[#3b0c20] to-stone-900 aspect-[16/10] shadow-md border border-stone-200">
                    {!isUploadingHero && settings.heroBanner?.imageUrl?.trim() ? (
                      <img
                        src={settings.heroBanner.imageUrl}
                        alt="Banner Önizleme"
                        className="w-full h-full object-cover object-center opacity-85"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-stone-400 gap-1.5">
                        <ImageIcon className="w-7 h-7 opacity-60" />
                        <span className="text-[11px] font-medium">
                          {isUploadingHero ? "Yeni banner görseli yükleniyor..." : "Görsel Seçilmedi"}
                        </span>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/40 to-transparent p-4 flex flex-col justify-end text-white">
                      <span className="bg-[#d82b7d] text-white text-[9px] font-extrabold uppercase px-2 py-0.5 rounded w-max mb-1">
                        {settings.heroBanner?.badge || "YENİ SEZON KOLEKSİYONU"}
                      </span>
                      <h4 className="text-sm font-serif font-black text-white leading-tight">
                        {settings.heroBanner?.title || "Özel Tasarım Elbiseler & Şık Takımlar"}
                      </h4>
                      <p className="text-[10px] text-stone-300 mt-1 line-clamp-2">
                        {settings.heroBanner?.subtitle || "Konya Karatay mağazamızdan..."}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* ================= 3'LÜ VİTRİN TANITIM KARTLARI (SHOWCASES) ================= */}
            <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-xs">
              <div className="pb-4 border-b border-stone-100 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#d82b7d]" />
                    <span>Vitrinde 3'lü Tanıtım Kartları (Showcase Bannerları)</span>
                    <span className="text-xs bg-purple-100 text-purple-800 font-bold px-2 py-0.5 rounded font-mono">
                      3 Kolonlu Vitrin
                    </span>
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Ana bannerın altındaki 3 özel koleksiyon vitrin kartının fotoğraflarını, rozetlerini ve hedef kategorilerini düzenleyin.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleSaveSettings("3'lü vitrin kartları vitrine kaydedildi!")}
                  disabled={isSavingSettings || uploadingShowcaseIdx !== null}
                  className="bg-stone-900 hover:bg-stone-800 text-white font-bold py-2 px-4 rounded-xl text-xs flex items-center gap-1.5 transition-all shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSavingSettings ? "Kaydediliyor..." : "Vitrin Kartlarını Kaydet"}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
                {(settings.showcases && settings.showcases.length > 0 ? settings.showcases : DEFAULT_BOUTIQUE_SETTINGS.showcases).map((sc, idx) => (
                  <div key={sc.id || idx} className="border border-stone-200 rounded-xl p-3.5 bg-stone-50/60 flex flex-col justify-between space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-stone-900">
                        Vitrin Kartı {idx + 1}
                      </span>
                      <span className="text-[10px] bg-[#d82b7d]/10 text-[#d82b7d] font-bold px-1.5 py-0.5 rounded">
                        {sc.category || "Kategori"}
                      </span>
                    </div>

                    {/* Preview Thumbnail */}
                    <div className="relative rounded-lg overflow-hidden bg-gradient-to-br from-stone-800 via-stone-900 to-[#3b0c20] h-28 border border-stone-200 shadow-2xs">
                      {uploadingShowcaseIdx !== idx && sc.imageUrl?.trim() ? (
                        <img
                          src={sc.imageUrl}
                          alt={sc.title}
                          className="w-full h-full object-cover object-center"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-stone-400 gap-1">
                          <ImageIcon className="w-5 h-5 opacity-60" />
                          <span className="text-[10px] font-medium">
                            {uploadingShowcaseIdx === idx ? "Yükleniyor..." : "Görsel Yok"}
                          </span>
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent p-2 flex flex-col justify-end text-white">
                        <span className="text-[8px] font-extrabold uppercase bg-[#d82b7d] text-white px-1.5 py-0.5 rounded w-max mb-0.5">
                          {sc.badge}
                        </span>
                        <span className="text-xs font-bold text-white truncate">
                          {sc.title}
                        </span>
                      </div>
                    </div>

                    {/* Image selector */}
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5">
                        <label className={`bg-stone-900 hover:bg-stone-800 text-white text-[11px] font-semibold px-2.5 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer transition-colors shadow-2xs flex-1 justify-center ${uploadingShowcaseIdx === idx ? "opacity-60 pointer-events-none" : ""}`}>
                          <Upload className="w-3 h-3" />
                          <span>{uploadingShowcaseIdx === idx ? "Yükleniyor..." : "Fotoğraf Değiştir"}</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => handleUploadShowcaseImage(idx, e)}
                            disabled={uploadingShowcaseIdx === idx}
                            className="hidden"
                          />
                        </label>
                        {sc.imageUrl?.trim() && (
                          <button
                            type="button"
                            onClick={() => {
                              const scList = [...(settings.showcases || DEFAULT_BOUTIQUE_SETTINGS.showcases)];
                              if (scList[idx]) {
                                scList[idx] = { ...scList[idx], imageUrl: "" };
                                setSettings({ ...settings, showcases: scList });
                              }
                            }}
                            title="Görseli kaldır"
                            className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <input
                        type="text"
                        value={sc.imageUrl || ""}
                        onChange={(e) => {
                          const scList = [...(settings.showcases || DEFAULT_BOUTIQUE_SETTINGS.showcases)];
                          if (scList[idx]) {
                            scList[idx] = { ...scList[idx], imageUrl: e.target.value };
                            setSettings({ ...settings, showcases: scList });
                          }
                        }}
                        placeholder="Görsel URL'si (https://...)"
                        className="w-full text-[11px] p-1.5 bg-white border border-stone-200 rounded-lg outline-none font-mono"
                      />
                    </div>

                    {/* Inputs */}
                    <div className="space-y-2 pt-1">
                      <div>
                        <label className="block text-[10px] font-semibold text-stone-600 mb-0.5">
                          Kart Başlığı
                        </label>
                        <input
                          type="text"
                          value={sc.title}
                          onChange={(e) => {
                            const scList = [...(settings.showcases || DEFAULT_BOUTIQUE_SETTINGS.showcases)];
                            if (scList[idx]) {
                              scList[idx] = { ...scList[idx], title: e.target.value };
                              setSettings({ ...settings, showcases: scList });
                            }
                          }}
                          className="w-full text-xs p-2 bg-white border border-stone-200 rounded-lg outline-none focus:border-stone-900 font-semibold"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-semibold text-stone-600 mb-0.5">
                          Rozet (Etiket)
                        </label>
                        <input
                          type="text"
                          value={sc.badge}
                          onChange={(e) => {
                            const scList = [...(settings.showcases || DEFAULT_BOUTIQUE_SETTINGS.showcases)];
                            if (scList[idx]) {
                              scList[idx] = { ...scList[idx], badge: e.target.value };
                              setSettings({ ...settings, showcases: scList });
                            }
                          }}
                          className="w-full text-xs p-2 bg-white border border-stone-200 rounded-lg outline-none focus:border-stone-900"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] font-semibold text-stone-600 mb-0.5">
                            Kategori
                          </label>
                          <select
                            value={sc.category}
                            onChange={(e) => {
                              const scList = [...(settings.showcases || DEFAULT_BOUTIQUE_SETTINGS.showcases)];
                              if (scList[idx]) {
                                scList[idx] = { ...scList[idx], category: e.target.value };
                                setSettings({ ...settings, showcases: scList });
                              }
                            }}
                            className="w-full text-xs p-2 bg-white border border-stone-200 rounded-lg outline-none"
                          >
                            {configuredCategories.map((cat) => (
                              <option key={cat} value={cat}>{cat}</option>
                            ))}
                            {sc.category &&
                              !configuredCategories.some(
                                (c) => c.toLocaleLowerCase("tr-TR") === sc.category.toLocaleLowerCase("tr-TR")
                              ) && (
                                <option value={sc.category}>{sc.category} (Listede Yok)</option>
                              )}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[10px] font-semibold text-stone-600 mb-0.5">
                            Aksiyon Metni
                          </label>
                          <input
                            type="text"
                            value={sc.actionText}
                            onChange={(e) => {
                              const scList = [...(settings.showcases || DEFAULT_BOUTIQUE_SETTINGS.showcases)];
                              if (scList[idx]) {
                                scList[idx] = { ...scList[idx], actionText: e.target.value };
                                setSettings({ ...settings, showcases: scList });
                              }
                            }}
                            className="w-full text-xs p-2 bg-white border border-stone-200 rounded-lg outline-none focus:border-stone-900"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Ana Sayfa Vitrin Ürünleri Seçici */}
            <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-xs space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-100 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                    <Star className="w-4 h-4 text-[#d82b7d] fill-[#d82b7d]" />
                    <span>Ana Sayfa Vitrin Ürünleri ({activeVitrinProducts.length} seçili)</span>
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Ana sayfa açıldığında müşteriler yalnızca burada seçtiğiniz vitrin ürünlerini görür. Diğer ürünler için kategori seçmeleri gerekir.
                  </p>
                </div>
                {activeVitrinProducts.length > 0 && (
                  <button
                    type="button"
                    disabled={isSavingSettings}
                    onClick={handleClearVitrinProducts}
                    className="text-xs font-semibold text-rose-600 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-3 py-1.5 rounded-lg transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    Vitrini Temizle
                  </button>
                )}
              </div>

              {!isCustomVitrinActive && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5 text-xs text-amber-900">
                  Henüz özel vitrin seçimi yapılmadı; şu an varsayılan ilk {activeVitrinProducts.length} ürün gösteriliyor. Aşağıdan ürün eklediğinizde veya çıkardığınızda tamamen kendi seçiminiz yayına alınır.
                </div>
              )}

              {/* Seçili Vitrin Ürünleri */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                  Vitrinde Gösterilen Ürünler (Sırayla)
                </h4>
                {activeVitrinProducts.length === 0 ? (
                  <div className="p-4 bg-stone-50 border border-dashed border-stone-300 rounded-xl text-xs text-stone-500 text-center">
                    Vitrinde şu an ürün seçili değil. Aşağıdaki listeden ürünleri tek tek &quot;Vitrine Ekle&quot; butonuna basarak ekleyebilirsiniz.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {activeVitrinProducts.map((prod, idx) => {
                      const thumb = getProductImages(prod)[0];
                      return (
                        <div
                          key={prod.id}
                          className="flex items-center gap-3 p-2.5 bg-pink-50/40 border border-pink-200/80 rounded-xl"
                        >
                          <span className="text-[11px] font-black text-[#d82b7d] w-5 text-center shrink-0">
                            {idx + 1}
                          </span>
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={prod.title}
                              className="w-10 h-12 object-cover rounded-md border border-stone-200 shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-12 rounded-md bg-stone-100 border border-stone-200 flex items-center justify-center text-stone-400 shrink-0">
                              <ImageIcon className="w-4 h-4" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-stone-900 truncate">{prod.title}</p>
                            <p className="text-[11px] text-stone-500 truncate">
                              {prod.category} • {(prod.discountPrice || prod.price).toLocaleString("tr-TR")} ₺
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={isSavingSettings || idx === 0}
                              onClick={() => handleMoveVitrinProduct(idx, -1)}
                              className="p-1.5 bg-white hover:bg-stone-100 text-stone-600 rounded-lg border border-stone-200 disabled:opacity-30 cursor-pointer"
                              title="Yukarı Taşı"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={isSavingSettings || idx === activeVitrinProducts.length - 1}
                              onClick={() => handleMoveVitrinProduct(idx, 1)}
                              className="p-1.5 bg-white hover:bg-stone-100 text-stone-600 rounded-lg border border-stone-200 disabled:opacity-30 cursor-pointer"
                              title="Aşağı Taşı"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={isSavingSettings}
                              onClick={() => handleToggleVitrinProduct(prod.id, prod.title)}
                              className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg border border-rose-200 cursor-pointer disabled:opacity-50"
                              title="Vitrinden Çıkar"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Katalogdan Vitrine Ürün Ekle */}
              <div className="space-y-3 pt-3 border-t border-stone-100">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                    Vitrine Ürün Ekle
                  </h4>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={vitrinSearchQuery}
                        onChange={(e) => setVitrinSearchQuery(e.target.value)}
                        placeholder="Ürün ara..."
                        className="pl-8 pr-3 py-1.5 text-xs bg-stone-50 border border-stone-200 rounded-lg outline-none focus:border-stone-900 w-44"
                      />
                    </div>
                    <select
                      value={vitrinCategoryFilter}
                      onChange={(e) => setVitrinCategoryFilter(e.target.value)}
                      className="text-xs py-1.5 px-2.5 bg-stone-50 border border-stone-200 rounded-lg outline-none focus:border-stone-900"
                    >
                      <option value="all">Tüm Kategoriler</option>
                      {configuredCategories.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {(() => {
                  const q = vitrinSearchQuery.trim().toLocaleLowerCase("tr-TR");
                  const candidates = products.filter((p) => {
                    if (activeVitrinIdSet.has(p.id)) return false;
                    if (
                      vitrinCategoryFilter !== "all" &&
                      (p.category || "").toLocaleLowerCase("tr-TR") !== vitrinCategoryFilter.toLocaleLowerCase("tr-TR")
                    ) {
                      return false;
                    }
                    if (q && !p.title.toLocaleLowerCase("tr-TR").includes(q) && !(p.category || "").toLocaleLowerCase("tr-TR").includes(q)) {
                      return false;
                    }
                    return true;
                  });
                  if (candidates.length === 0) {
                    return (
                      <p className="text-xs text-stone-500 py-3 text-center bg-stone-50 rounded-xl border border-stone-200">
                        Bu filtreye uyan vitrin dışı ürün kalmadı.
                      </p>
                    );
                  }
                  return (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-80 overflow-y-auto pr-1">
                      {candidates.map((prod) => {
                        const thumb = getProductImages(prod)[0];
                        return (
                          <div
                            key={prod.id}
                            className="flex items-center gap-2.5 p-2 bg-stone-50 border border-stone-200 rounded-xl hover:border-[#d82b7d]/50 transition-colors"
                          >
                            {thumb ? (
                              <img
                                src={thumb}
                                alt={prod.title}
                                className="w-10 h-12 object-cover rounded-md border border-stone-200 shrink-0"
                              />
                            ) : (
                              <div className="w-10 h-12 rounded-md bg-white border border-stone-200 flex items-center justify-center text-stone-400 shrink-0">
                                <ImageIcon className="w-4 h-4" />
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-stone-900 truncate">{prod.title}</p>
                              <p className="text-[10px] text-stone-500 truncate">
                                {prod.category} • {(prod.discountPrice || prod.price).toLocaleString("tr-TR")} ₺
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={isSavingSettings}
                              onClick={() => handleToggleVitrinProduct(prod.id, prod.title)}
                              className="px-2.5 py-1.5 bg-[#d82b7d] hover:bg-[#c2256b] text-white rounded-lg text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Ekle</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Coupons & Easy Return Agreement Card */}
            <div className="bg-white rounded-3xl p-6 border border-stone-200/80 shadow-xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-stone-100">
                <div>
                  <h3 className="text-sm font-bold text-stone-900">Kupon Kodları & Anlaşmalı Kargo İade Kodu</h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Ödeme ekranında müşterilerin kullanabileceği kuponları ve Kolay İade kargo anlaşma kodunu yönetin.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const nextCoupons = [
                      ...(settings.coupons || []),
                      {
                        code: `BUTIK${Math.floor(10 + Math.random() * 89)}`,
                        type: "percent" as const,
                        value: 10,
                        minOrderAmount: 0,
                        active: true,
                        firstOrderOnly: false,
                        description: "Özel indirim kuponu",
                      },
                    ];
                    setSettings({ ...settings, coupons: nextCoupons });
                  }}
                  className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-bold cursor-pointer"
                >
                  + Yeni Kupon Ekle
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Anlaşmalı Kargo Firması</label>
                  <input
                    type="text"
                    value={settings.returnAgreement?.carrierName || "Aras Kargo"}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        returnAgreement: {
                          carrierName: e.target.value,
                          agreementCode: settings.returnAgreement?.agreementCode || "",
                          policyDays: settings.returnAgreement?.policyDays || 14,
                        },
                      })
                    }
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Butik Anlaşmalı Kargo İade Kodu</label>
                  <input
                    type="text"
                    value={settings.returnAgreement?.agreementCode || ""}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        returnAgreement: {
                          carrierName: settings.returnAgreement?.carrierName || "Aras Kargo",
                          agreementCode: e.target.value,
                          policyDays: settings.returnAgreement?.policyDays || 14,
                        },
                      })
                    }
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-mono font-bold outline-none"
                  />
                </div>
              </div>

              <div className="space-y-2">
                {(settings.coupons || []).map((coupon, cIdx) => (
                  <Fragment key={`${coupon.code}-${cIdx}`}>
                  <div className="grid grid-cols-12 gap-2 items-center bg-stone-50 p-2.5 rounded-xl border border-stone-200 text-xs">
                    <input
                      type="text"
                      value={coupon.code}
                      onChange={(e) => {
                        const next = [...(settings.coupons || [])];
                        next[cIdx] = { ...next[cIdx], code: e.target.value.toUpperCase() };
                        setSettings({ ...settings, coupons: next });
                      }}
                      className="col-span-3 px-2 py-1.5 bg-white border border-stone-200 rounded-lg font-mono font-bold uppercase"
                      placeholder="KOD"
                    />
                    <select
                      value={coupon.type}
                      onChange={(e) => {
                        const next = [...(settings.coupons || [])];
                        next[cIdx] = { ...next[cIdx], type: e.target.value as "percent" | "fixed" };
                        setSettings({ ...settings, coupons: next });
                      }}
                      className="col-span-2 px-2 py-1.5 bg-white border border-stone-200 rounded-lg"
                    >
                      <option value="percent">% Yüzde</option>
                      <option value="fixed">₺ Sabit</option>
                    </select>
                    <input
                      type="number"
                      min={1}
                      value={coupon.value}
                      onChange={(e) => {
                        const next = [...(settings.coupons || [])];
                        next[cIdx] = { ...next[cIdx], value: Number(e.target.value) || 0 };
                        setSettings({ ...settings, coupons: next });
                      }}
                      className="col-span-2 px-2 py-1.5 bg-white border border-stone-200 rounded-lg font-mono"
                      placeholder="Değer"
                    />
                    <input
                      type="number"
                      min={0}
                      value={coupon.minOrderAmount || 0}
                      onChange={(e) => {
                        const next = [...(settings.coupons || [])];
                        next[cIdx] = { ...next[cIdx], minOrderAmount: Number(e.target.value) || 0 };
                        setSettings({ ...settings, coupons: next });
                      }}
                      className="col-span-2 px-2 py-1.5 bg-white border border-stone-200 rounded-lg font-mono"
                      title="Minimum Sepet Tutarı (₺)"
                      placeholder="Min ₺"
                    />
                    <label className="col-span-2 flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={coupon.active}
                        onChange={(e) => {
                          const next = [...(settings.coupons || [])];
                          next[cIdx] = { ...next[cIdx], active: e.target.checked };
                          setSettings({ ...settings, coupons: next });
                        }}
                      />
                      <span>Aktif</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const next = (settings.coupons || []).filter((_, i) => i !== cIdx);
                        setSettings({ ...settings, coupons: next });
                      }}
                      className="col-span-1 text-rose-600 hover:underline font-bold cursor-pointer text-right"
                    >
                      Sil
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2 px-1 text-[11px] text-stone-600">
                    <label className="flex flex-col gap-1">
                      <span className="font-semibold">Toplam kullanım limiti</span>
                      <input
                        type="number"
                        min={1}
                        step={1}
                        value={coupon.maxUses ?? ""}
                        onChange={(e) => {
                          const next = [...(settings.coupons || [])];
                          next[cIdx] = { ...next[cIdx], maxUses: e.target.value === "" ? undefined : Number(e.target.value) };
                          setSettings({ ...settings, coupons: next });
                        }}
                        className="px-2 py-1.5 bg-white border border-stone-200 rounded-lg font-mono"
                        placeholder="Sınırsız"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="font-semibold">Kişi başı kullanım limiti</span>
                      <input
                        type="number"
                        min={1}
                        step={1}
                        value={coupon.perCustomer ?? ""}
                        onChange={(e) => {
                          const next = [...(settings.coupons || [])];
                          next[cIdx] = { ...next[cIdx], perCustomer: e.target.value === "" ? undefined : Number(e.target.value) };
                          setSettings({ ...settings, coupons: next });
                        }}
                        className="px-2 py-1.5 bg-white border border-stone-200 rounded-lg font-mono"
                        placeholder="Sınırsız"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="font-semibold">Son kullanma tarihi</span>
                      <input
                        type="date"
                        value={coupon.expiresAt ? coupon.expiresAt.slice(0, 10) : ""}
                        onChange={(e) => {
                          const next = [...(settings.coupons || [])];
                          // Expires at the end of the chosen day in Turkey time (UTC+3, no DST).
                          next[cIdx] = { ...next[cIdx], expiresAt: e.target.value ? `${e.target.value}T23:59:59+03:00` : undefined };
                          setSettings({ ...settings, coupons: next });
                        }}
                        className="px-2 py-1.5 bg-white border border-stone-200 rounded-lg font-mono"
                      />
                    </label>
                  </div>
                  </Fragment>
                ))}
              </div>
            </div>

            {/* Save Button */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => handleSaveSettings("Vitrin ayarları başarıyla kaydedildi!")}
                disabled={isSavingSettings}
                className="bg-stone-900 hover:bg-stone-800 text-white font-bold py-2.5 px-6 rounded-xl text-xs sm:text-sm flex items-center gap-2 transition-all shadow-md cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{isSavingSettings ? "Kaydediliyor..." : "Vitrin Ayarlarını Kaydet"}</span>
              </button>
            </div>
          </div>
        )}

        {/* ================= TAB 2: STORE PROFILE & CONTACT ================= */}
        {activeTab === "contact" && (
          <div className="mt-6 bg-white rounded-2xl border border-stone-200 p-6 shadow-xs space-y-4">
            <h3 className="text-base font-bold text-stone-900 border-b border-stone-100 pb-3">
              Mağaza Profil & İletişim Bilgileri
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Butik Adı</label>
                <input
                  type="text"
                  value={settings.name}
                  onChange={(e) => setSettings({ ...settings, name: e.target.value })}
                  className="w-full text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-lg outline-none focus:border-stone-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Slogan / Tagline</label>
                <input
                  type="text"
                  value={settings.tagline}
                  onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                  className="w-full text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-lg outline-none focus:border-stone-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Telefon Numarası</label>
                <input
                  type="text"
                  value={settings.phone}
                  onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                  className="w-full text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-lg outline-none focus:border-stone-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">WhatsApp Sipariş Hattı</label>
                <input
                  type="text"
                  value={settings.whatsappNumber}
                  onChange={(e) => setSettings({ ...settings, whatsappNumber: e.target.value })}
                  className="w-full text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-lg outline-none focus:border-stone-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Instagram Kullanıcı Adı</label>
                <input
                  type="text"
                  value={settings.instagramHandle}
                  onChange={(e) => setSettings({ ...settings, instagramHandle: e.target.value })}
                  className="w-full text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-lg outline-none focus:border-stone-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Çalışma Saatleri</label>
                <input
                  type="text"
                  value={settings.openingHours || ""}
                  onChange={(e) => setSettings({ ...settings, openingHours: e.target.value })}
                  className="w-full text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-lg outline-none focus:border-stone-900"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-stone-700 mb-1">Fiziki Mağaza Adresi</label>
                <input
                  type="text"
                  value={settings.address || ""}
                  onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                  className="w-full text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-lg outline-none focus:border-stone-900"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-stone-700 mb-1">Google Haritalar Arama / Konum URL'si</label>
                <input
                  type="text"
                  value={settings.googleMapsUrl || ""}
                  onChange={(e) => setSettings({ ...settings, googleMapsUrl: e.target.value })}
                  className="w-full text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-lg outline-none focus:border-stone-900"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-stone-700 mb-1">Mağaza Tanıtım Açıklaması</label>
                <textarea
                  rows={3}
                  value={settings.description}
                  onChange={(e) => setSettings({ ...settings, description: e.target.value })}
                  className="w-full text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-lg outline-none focus:border-stone-900"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-stone-100">
              <button
                onClick={() => handleSaveSettings("İletişim bilgileri başarıyla kaydedildi!")}
                disabled={isSavingSettings}
                className="bg-stone-900 hover:bg-stone-800 text-white font-bold py-2.5 px-6 rounded-xl text-xs sm:text-sm flex items-center gap-2 transition-all shadow-md cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{isSavingSettings ? "Kaydediliyor..." : "İletişim Bilgilerini Kaydet"}</span>
              </button>
            </div>
          </div>
        )}

        {/* ================= TAB 3: PRODUCTS CATALOG ================= */}
        {activeTab === "products" && (
          <div className="mt-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-stone-200 shadow-xs">
              <div>
                <h3 className="text-base font-bold text-stone-900">
                  Ürün Kataloğu & Beden/Fiyat Yönetimi
                </h3>
                <p className="text-xs text-stone-500">
                  Toplam {products.length} ürün listeleniyor.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("storefront");
                    setTimeout(() => {
                      document.getElementById("admin-categories-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }, 50);
                  }}
                  className="bg-pink-50 hover:bg-pink-100 text-[#c2256b] border border-pink-200 px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Tag className="w-3.5 h-3.5" />
                  <span>Kategorileri Yönet ({configuredCategories.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("storefront");
                    setTimeout(() => {
                      document.getElementById("admin-presets-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }, 50);
                  }}
                  className="bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-200 px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#d82b7d]" />
                  <span>Ön Tanımları Yönet</span>
                </button>

                <button
                  onClick={handleResetToDefaults}
                  className="bg-stone-100 hover:bg-stone-200 text-stone-700 px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="Tüm ürünleri Miss Betyy orijinal 11 ürüne sıfırlar"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Orijinale Sıfırla</span>
                </button>

                <button
                  onClick={() => {
                    const newProd: StoreProduct = {
                      id: `mb-${Date.now()}`,
                      boutiqueId: "b_misbetyy",
                      title: "",
                      slug: "yeni-urun",
                      description: "",
                      price: 0,
                      category: "",
                      sizes: [],
                      colors: [],
                      imageUrl: "",
                      images: [],
                      inStock: true,
                      isFeatured: false,
                      freeShipping: false
                    };
                    setEditingProduct(newProd);
                    setIsCreatingProduct(true);
                    setImageInputMode("upload");
                    setImageUploadError("");
                    setCustomImageUrl("");
                    setSizesInput("");
                    setColorsInput("");
                    setProductImages([]);
                    setColorVariants([]);
                    setSizeStocks({});
                  }}
                  className="bg-stone-900 hover:bg-stone-800 text-white px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Yeni Ürün Ekle</span>
                </button>
                {products.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAllProducts}
                    className="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Tümünü Temizle</span>
                  </button>
                )}
              </div>
            </div>

            {/* Products Table */}
            <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-stone-700">
                  <thead className="bg-stone-50 text-stone-900 font-bold border-b border-stone-200 uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="p-3">Görsel</th>
                      <th className="p-3">Ürün Başlığı</th>
                      <th className="p-3">Kategori</th>
                      <th className="p-3">Fiyat</th>
                      <th className="p-3">İndirimli Fiyat</th>
                      <th className="p-3">Stok Durumu</th>
                      <th className="p-3">Vitrin</th>
                      <th className="p-3 text-right">İşlemler</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {products.map((prod) => (
                      <tr key={prod.id} className="hover:bg-stone-50/70 transition-colors">
                        <td className="p-3">
                          {getProductImages(prod)[0] ? (
                            <img
                              src={getProductImages(prod)[0]}
                              alt={prod.title}
                              className="w-10 h-13 object-cover rounded shadow-xs"
                            />
                          ) : (
                            <div className="w-10 h-13 rounded bg-stone-100 border border-stone-200 flex items-center justify-center text-stone-400">
                              <ImageIcon className="w-4 h-4" />
                            </div>
                          )}
                        </td>
                        <td className="p-3 font-semibold text-stone-900">
                          {prod.title}
                          {prod.freeShipping === true ? (
                            <span className="ml-1.5 text-[9px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.5 rounded">
                              Kargo Bedava
                            </span>
                          ) : (
                            <span className="ml-1.5 text-[9px] bg-stone-100 text-stone-600 font-medium px-1.5 py-0.5 rounded">
                              Standart Kargo
                            </span>
                          )}
                          {prod.isFeatured && (
                            <span className="ml-1.5 text-[9px] bg-amber-100 text-amber-800 font-bold px-1.5 py-0.5 rounded">
                              Öne Çıkan
                            </span>
                          )}
                        </td>
                        <td className="p-3">{prod.category}</td>
                        <td className="p-3 font-medium text-stone-500 line-through">
                          {prod.price.toLocaleString("tr-TR")} ₺
                        </td>
                        <td className="p-3 font-bold text-rose-700">
                          {prod.discountPrice
                            ? `${prod.discountPrice.toLocaleString("tr-TR")} ₺`
                            : "-"}
                        </td>
                        <td className="p-3">
                          {prod.inStock ? (
                            <span className="text-emerald-700 font-bold text-xs">Stokta Var</span>
                          ) : (
                            <span className="text-rose-600 font-bold text-xs">Tükendi</span>
                          )}
                        </td>
                        <td className="p-3 whitespace-nowrap">
                          <button
                            type="button"
                            disabled={isSavingSettings}
                            onClick={() => handleToggleVitrinProduct(prod.id, prod.title)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50 ${
                              activeVitrinIdSet.has(prod.id)
                                ? "bg-pink-100 text-[#d82b7d] border border-pink-300 hover:bg-pink-200"
                                : "bg-stone-100 text-stone-600 border border-stone-200 hover:bg-stone-200"
                            }`}
                            title={activeVitrinIdSet.has(prod.id) ? "Ana sayfa vitrininden çıkar" : "Ana sayfa vitrinine ekle"}
                          >
                            <Star className={`w-3 h-3 ${activeVitrinIdSet.has(prod.id) ? "fill-[#d82b7d]" : ""}`} />
                            <span>{activeVitrinIdSet.has(prod.id) ? "Vitrinde" : "Vitrine Ekle"}</span>
                          </button>
                        </td>
                        <td className="p-3 text-right space-x-1 whitespace-nowrap">
                          <button
                            onClick={() => {
                              const imgs = getProductImages(prod);
                              const vars = prod.colorVariants && prod.colorVariants.length > 0
                                ? prod.colorVariants
                                : (prod.colors && prod.colors.length > 0
                                    ? prod.colors.map((c) => ({ color: c, sizes: prod.sizes || ["Standart"] }))
                                    : []);
                              setEditingProduct(prod);
                              setIsCreatingProduct(false);
                              setImageInputMode("upload");
                              setImageUploadError("");
                              setCustomImageUrl("");
                              setSizesInput(
                                prod.colorVariants && prod.colorVariants.length > 0
                                  ? ""
                                  : (prod.sizes ? prod.sizes.join(", ") : "")
                              );
                              setColorsInput(prod.colors ? prod.colors.join(", ") : "");
                              setProductImages(imgs);
                              setColorVariants(vars);
                              setSizeStocks(prod.sizeStocks || {});
                            }}
                            className="p-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg transition-colors cursor-pointer"
                            title="Düzenle"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteProduct(prod.id, prod.title)}
                            className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg transition-colors cursor-pointer"
                            title="Sil"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Product Edit Modal */}
            {editingProduct && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
                <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-stone-200 max-h-[90vh] overflow-y-auto">
                  <div className="flex items-center justify-between border-b border-stone-100 pb-3 mb-4">
                    <h3 className="text-base font-bold text-stone-900">
                      {isCreatingProduct ? "Yeni Ürün Ekle" : "Ürünü Düzenle"}
                    </h3>
                    <button
                      type="button"
                      onClick={handleCloseModal}
                      className="text-stone-400 hover:text-stone-700 p-1 rounded-lg hover:bg-stone-100 transition-colors cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        Ürün Başlığı
                      </label>
                      <input
                        type="text"
                        value={editingProduct.title}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, title: e.target.value })
                        }
                        className="w-full text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-lg outline-none focus:border-stone-900"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        Kategori <span className="text-rose-600">*</span>
                      </label>
                      <select
                        required
                        value={editingProduct.category}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, category: e.target.value })
                        }
                        className={`w-full text-xs p-2.5 bg-stone-50 border rounded-lg outline-none focus:border-stone-900 ${
                          !editingProduct.category ? "border-rose-300 text-stone-500" : "border-stone-200"
                        }`}
                      >
                        <option value="" disabled>
                          -- Kategori Seçiniz (Zorunlu) --
                        </option>
                        {configuredCategories.map((cat) => (
                          <option key={cat} value={cat}>{cat}</option>
                        ))}
                        {editingProduct.category &&
                          !configuredCategories.some(
                            (c) => c.toLocaleLowerCase("tr-TR") === editingProduct.category.toLocaleLowerCase("tr-TR")
                          ) && (
                            <option value={editingProduct.category}>{editingProduct.category} (Listede Yok)</option>
                          )}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">
                          Liste Fiyatı (₺)
                        </label>
                        <input
                          type="number"
                          value={editingProduct.price}
                          onChange={(e) =>
                            setEditingProduct({ ...editingProduct, price: Number(e.target.value) })
                          }
                          className="w-full text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-lg outline-none focus:border-stone-900"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">
                          İndirimli Fiyat (₺)
                        </label>
                        <input
                          type="number"
                          value={editingProduct.discountPrice || ""}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              discountPrice: e.target.value ? Number(e.target.value) : undefined
                            })
                          }
                          placeholder="Opsiyonel"
                          className="w-full text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-lg outline-none focus:border-stone-900"
                        />
                      </div>
                    </div>

                    {/* Stok, Vitrin ve Kargo Bedava Kontrolleri */}
                    <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="p-3 bg-stone-50 border border-stone-200 rounded-xl flex items-center justify-between cursor-pointer">
                        <div>
                          <span className="text-xs font-bold text-stone-900 block">Stokta Var (Satışa Açık)</span>
                          <p className="text-[11px] text-stone-500">Kapatırsanız vitrinde &ldquo;TÜKENDİ&rdquo; görünür ve sepete eklenemez.</p>
                        </div>
                        <input
                          type="checkbox"
                          checked={editingProduct.inStock !== false}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              inStock: e.target.checked,
                            })
                          }
                          className="w-4 h-4 rounded text-stone-900 accent-stone-900 cursor-pointer shrink-0 ml-3"
                        />
                      </label>

                      <label className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl flex items-center justify-between cursor-pointer">
                        <div>
                          <span className="text-xs font-bold text-stone-900 block">Öne Çıkan Ürün</span>
                          <p className="text-[11px] text-stone-500">Yönetim kataloğunda öne çıkan ürün olarak işaretlenir.</p>
                        </div>
                        <input
                          type="checkbox"
                          checked={editingProduct.isFeatured === true}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              isFeatured: e.target.checked,
                            })
                          }
                          className="w-4 h-4 rounded text-amber-600 accent-amber-600 cursor-pointer shrink-0 ml-3"
                        />
                      </label>
                    </div>

                    {/* Kargo Bedava Rozeti Seçimi */}
                    <div className="md:col-span-2 p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 shrink-0"></span>
                        <div>
                          <span className="text-xs font-bold text-stone-900 block">
                            Görsel Üzerinde &quot;KARGO BEDAVA&quot; (Sepette Ücretsiz Kargo)
                          </span>
                          <p className="text-[11px] text-stone-500">
                            Seçili olduğunda vitrinde yeşil &apos;KARGO BEDAVA&apos; etiketi çıkar ve sepette bu ürün için kargo 0 ₺ olur.
                          </p>
                        </div>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-3">
                        <input
                          type="checkbox"
                          checked={editingProduct.freeShipping === true}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              freeShipping: e.target.checked
                            })
                          }
                          className="w-4 h-4 rounded text-emerald-600 accent-emerald-600 cursor-pointer"
                        />
                      </label>
                    </div>

                    {/* ================= 1. ÇOKLU GÖRSEL GALERİ YÖNETİCİSİ (2-5 Görsel) ================= */}
                    <div className="md:col-span-2 bg-stone-50/80 border border-stone-200 rounded-xl p-4">
                      <div className="flex items-center justify-between mb-3">
                        <div>
                          <label className="text-xs font-bold text-stone-900 flex items-center gap-1.5">
                            <ImageIcon className="w-4 h-4 text-[#d82b7d]" />
                            <span>Ürün Fotoğrafları & Galeri ({productImages.length}/5)</span>
                          </label>
                          <p className="text-[11px] text-stone-500 mt-0.5">
                            İlk görsel vitrinde kapak olarak gösterilir. Sürükleyip bırakabilir veya "Kapak Yap" butonunu kullanabilirsiniz.
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {productImages.length > 0 && (
                            <button
                              type="button"
                              onClick={handleClearAllProductImages}
                              className="text-[11px] text-rose-600 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-2.5 py-1 rounded-md font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Tümünü Kaldır</span>
                            </button>
                          )}
                          <span className="text-[11px]">
                            {productImages.length > 0 ? (
                              <span className="text-emerald-700 font-semibold inline-flex items-center gap-1 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                {productImages.length} Görsel Seçildi
                              </span>
                            ) : (
                              <span className="text-amber-700 font-semibold inline-flex items-center gap-1 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                                <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                                Görsel Yok
                              </span>
                            )}
                          </span>
                        </div>
                      </div>

                      {/* Mevcut Galerideki Görseller Strip */}
                      {productImages.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 mb-4 p-2.5 bg-white rounded-xl border border-stone-200">
                          {productImages.map((imgUrl, idx) => (
                            <div
                              key={idx}
                              className={`relative group rounded-lg overflow-hidden border ${
                                idx === 0
                                  ? "border-[#d82b7d] ring-2 ring-[#d82b7d]/30"
                                  : "border-stone-200"
                              } bg-stone-100 flex flex-col`}
                            >
                              <div className="aspect-[3/4] relative w-full overflow-hidden">
                                <img
                                  src={imgUrl}
                                  alt={`Ürün Görseli ${idx + 1}`}
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                />
                                {idx === 0 ? (
                                  <span className="absolute top-1.5 left-1.5 bg-[#d82b7d] text-white text-[9px] font-extrabold px-1.5 py-0.5 rounded shadow">
                                    KAPAK
                                  </span>
                                ) : (
                                  <span className="absolute top-1.5 left-1.5 bg-black/60 backdrop-blur-xs text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
                                    {idx + 1}. Görsel
                                  </span>
                                )}
                              </div>
                              <div className="p-1.5 bg-white border-t border-stone-100 flex items-center justify-between gap-1">
                                {idx !== 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => handleSetCoverImage(idx)}
                                    className="text-[10px] text-stone-700 hover:text-stone-950 hover:bg-stone-100 px-1.5 py-0.5 rounded font-semibold transition-colors cursor-pointer"
                                    title="Bu görseli vitrin kapağı yap"
                                  >
                                    Kapak Yap
                                  </button>
                                ) : (
                                  <span className="text-[10px] text-stone-400 font-medium px-1">
                                    Ana Kapak
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleRemoveImage(idx)}
                                  className="text-[10px] text-rose-600 hover:text-rose-800 hover:bg-rose-50 p-1 rounded transition-colors cursor-pointer"
                                  title="Görseli sil"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Görsel Ekleme Modları (Eğer < 5 ise) */}
                      {productImages.length < 5 ? (
                        <div className="space-y-3">
                          <div className="flex items-center gap-1.5 p-1 bg-white border border-stone-200 rounded-lg">
                            <button
                              type="button"
                              onClick={() => setImageInputMode("upload")}
                              className={`flex-1 py-1.5 px-2 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                                imageInputMode === "upload"
                                  ? "bg-stone-900 text-white shadow-xs"
                                  : "text-stone-600 hover:text-stone-900 hover:bg-stone-100"
                              }`}
                            >
                              <Upload className="w-3.5 h-3.5" />
                              <span>Fotoğraf Yükle</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setImageInputMode("url")}
                              className={`flex-1 py-1.5 px-2 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                                imageInputMode === "url"
                                  ? "bg-stone-900 text-white shadow-xs"
                                  : "text-stone-600 hover:text-stone-900 hover:bg-stone-100"
                              }`}
                            >
                              <LinkIcon className="w-3.5 h-3.5" />
                              <span>URL Gir</span>
                            </button>
                          </div>

                          {/* TAB 1: UPLOAD (Dosya / Kamera / Galeri) */}
                          {imageInputMode === "upload" && (
                            <div className="space-y-2">
                              <label className="border-2 border-dashed border-stone-300 hover:border-[#d82b7d] rounded-xl p-5 flex flex-col items-center justify-center text-center cursor-pointer transition-all bg-white group">
                                <input
                                  type="file"
                                  accept="image/*"
                                  multiple
                                  className="hidden"
                                  onChange={handleImageFileUpload}
                                  disabled={isUploadingImage}
                                />
                                <div className="w-10 h-10 rounded-full bg-pink-50 text-[#d82b7d] group-hover:bg-[#d82b7d] group-hover:text-white flex items-center justify-center mb-2 transition-colors">
                                  <Upload className="w-5 h-5" />
                                </div>
                                <span className="text-xs font-semibold text-stone-900 group-hover:text-[#d82b7d] transition-colors">
                                  {isUploadingImage
                                    ? "Görsel işleniyor ve galeriye ekleniyor..."
                                    : "Yeni Fotoğraf Seç (Tekli veya Çoklu)"}
                                </span>
                                <span className="text-[11px] text-stone-400 mt-0.5">
                                  Görseller doğrudan R2 CDN üzerine yüklenir (kalan hak: {5 - productImages.length}).
                                </span>
                              </label>
                            </div>
                          )}

                          {/* TAB 2: DIRECT URL */}
                          {imageInputMode === "url" && (
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={customImageUrl}
                                onChange={(e) => setCustomImageUrl(e.target.value)}
                                placeholder="https://..."
                                className="flex-1 text-xs p-2.5 bg-white border border-stone-200 rounded-lg outline-none focus:border-stone-900 font-mono"
                              />
                              <button
                                type="button"
                                onClick={handleAddCustomImageUrl}
                                className="bg-stone-900 hover:bg-stone-800 text-white px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer shrink-0"
                              >
                                Galeriye Ekle
                              </button>
                            </div>
                          )}

                          {imageUploadError && (
                            <div className="flex items-center gap-1.5 text-xs text-rose-600 bg-rose-50 border border-rose-200 px-3 py-2 rounded-lg mt-2">
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                              <span>{imageUploadError}</span>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800 font-medium">
                          Maksimum 5 ürün görseli kapasitesine ulaşıldı. Yeni görsel eklemek için yukarıdaki görsellerden birini silebilirsiniz.
                        </div>
                      )}
                    </div>

                    {/* ================= 2. HIZLI ÖN TANIM BUTONLARI (PRESETS) ================= */}
                    <div className="md:col-span-2 bg-pink-50/60 border border-pink-100 rounded-xl p-3.5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-[#d82b7d]" />
                          <span className="text-xs font-bold text-stone-900">
                            Hızlı Ön Tanımlar (Beden &amp; Renk Paketleri)
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setShowInlinePresetForm((prev) => !prev);
                            if (!newPresetSizesInput && sizesInput.trim()) {
                              setNewPresetSizesInput(sizesInput);
                            }
                          }}
                          className="text-[11px] font-bold text-[#c2256b] bg-white hover:bg-pink-100 border border-pink-200 px-2.5 py-1 rounded-lg cursor-pointer transition-colors"
                        >
                          {showInlinePresetForm ? "Şablon Formunu Gizle" : "+ Yeni Ön Tanım / Renk Kaydet"}
                        </button>
                      </div>

                      {showInlinePresetForm && (
                        <div className="p-3 bg-white border border-pink-200 rounded-xl space-y-2.5">
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                            <input
                              type="text"
                              value={newPresetLabelInput}
                              maxLength={50}
                              onChange={(e) => setNewPresetLabelInput(e.target.value)}
                              placeholder="Yeni paket adı (ör. Büyük Seri)"
                              className="sm:col-span-4 text-xs p-2 bg-stone-50 border border-stone-200 rounded-lg outline-none focus:border-stone-900"
                            />
                            <input
                              type="text"
                              value={newPresetSizesInput}
                              onChange={(e) => setNewPresetSizesInput(e.target.value)}
                              placeholder="Bedenler (ör. 52, 54, 56, 58, 60)"
                              className="sm:col-span-5 text-xs p-2 bg-stone-50 border border-stone-200 rounded-lg outline-none focus:border-stone-900"
                            />
                            <button
                              type="button"
                              onClick={handleAddSizePreset}
                              disabled={isSavingSettings || !newPresetLabelInput.trim() || !newPresetSizesInput.trim()}
                              className="sm:col-span-3 bg-[#d82b7d] hover:bg-[#c2256b] text-white text-xs font-bold px-3 py-2 rounded-lg cursor-pointer disabled:opacity-50"
                            >
                              Beden Paketi Kaydet
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <input
                              type="text"
                              value={newCommonSizeInput}
                              maxLength={24}
                              onChange={(e) => setNewCommonSizeInput(e.target.value)}
                              placeholder="Tekil hızlı beden (ör. 62)"
                              className="flex-1 min-w-[140px] text-xs p-2 bg-stone-50 border border-stone-200 rounded-lg outline-none"
                            />
                            <button
                              type="button"
                              onClick={handleAddCommonSize}
                              disabled={isSavingSettings || !newCommonSizeInput.trim()}
                              className="bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold px-3 py-2 rounded-lg cursor-pointer disabled:opacity-50"
                            >
                              + Hızlı Beden Kaydet
                            </button>
                            <input
                              type="text"
                              value={newCommonColorInput}
                              maxLength={30}
                              onChange={(e) => setNewCommonColorInput(e.target.value)}
                              placeholder="Yeni renk (ör. Şampanya)"
                              className="flex-1 min-w-[140px] text-xs p-2 bg-stone-50 border border-stone-200 rounded-lg outline-none"
                            />
                            <button
                              type="button"
                              onClick={handleAddCommonColor}
                              disabled={isSavingSettings || !newCommonColorInput.trim()}
                              className="bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold px-3 py-2 rounded-lg cursor-pointer disabled:opacity-50"
                            >
                              + Hızlı Renk Kaydet
                            </button>
                          </div>
                          {presetFormError && (
                            <p className="text-[11px] font-semibold text-rose-600">{presetFormError}</p>
                          )}
                        </div>
                      )}

                      {/* Beden Paketleri */}
                      <div className="space-y-1.5">
                        <span className="text-[11px] font-semibold text-stone-600 block">
                          Beden Paketleri (Tıklayarak forma ekleyin):
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {configuredSizePresets.map((preset, idx) => (
                            <button
                              key={`${preset.label}-${idx}`}
                              type="button"
                              onClick={() => {
                                const current = sizesInput
                                  .split(",")
                                  .map((s) => s.trim())
                                  .filter(Boolean);
                                const combined = Array.from(new Set([...current, ...preset.sizes]));
                                setSizesInput(combined.join(", "));
                                showSuccessToast(`"${preset.label}" bedenleri eklendi!`);
                              }}
                              className="text-[11px] bg-white hover:bg-stone-900 hover:text-white text-stone-700 border border-pink-200 hover:border-stone-900 px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer shadow-2xs"
                            >
                              + {preset.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Tekil Beden Seçenekleri */}
                      <div className="space-y-1.5">
                        <span className="text-[11px] font-semibold text-stone-600 block">
                          Hızlı Tekil Bedenler (52–60, XS–5XL vb. tıklayarak ekleyin/çıkarın):
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {configuredCommonSizes.map((sz) => {
                            const currentSizes = sizesInput
                              .split(",")
                              .map((s) => s.trim())
                              .filter(Boolean);
                            const isSelected = currentSizes.includes(sz);
                            return (
                              <button
                                key={sz}
                                type="button"
                                onClick={() => {
                                  const next = isSelected
                                    ? currentSizes.filter((s) => s !== sz)
                                    : [...currentSizes, sz];
                                  setSizesInput(next.join(", "));
                                }}
                                className={`text-[11px] px-2 py-0.5 rounded-md font-medium border transition-colors cursor-pointer ${
                                  isSelected
                                    ? "bg-stone-900 text-white border-stone-900"
                                    : "bg-white hover:bg-stone-100 text-stone-700 border-pink-200"
                                }`}
                              >
                                {sz}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Renk Önerileri */}
                      <div className="space-y-1.5">
                        <span className="text-[11px] font-semibold text-stone-600 block">
                          Sık Kullanılan Renkler (Tıklayarak ekleyin):
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {configuredCommonColors.map((col, idx) => (
                            <button
                              key={`${col}-${idx}`}
                              type="button"
                              onClick={() => {
                                const current = colorsInput
                                  .split(",")
                                  .map((c) => c.trim())
                                  .filter(Boolean);
                                if (!current.includes(col)) {
                                  setColorsInput([...current, col].join(", "));
                                }
                              }}
                              className="text-[11px] bg-white hover:bg-[#d82b7d] hover:text-white text-stone-700 border border-pink-200 px-2 py-0.5 rounded-md font-medium transition-colors cursor-pointer shadow-2xs"
                            >
                              + {col}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* ================= 3. RENK BAZLI BEDEN VARYANTLARI ================= */}
                    <div className="md:col-span-2 bg-stone-50/90 border border-stone-200 rounded-xl p-4">
                      <div className="flex items-center justify-between mb-2">
                        <div>
                          <label className="text-xs font-bold text-stone-900 flex items-center gap-1.5">
                            <Layers className="w-4 h-4 text-[#d82b7d]" />
                            <span>Renk Bazlı Beden Varyantları (Örn: Siyah 36, 38 / Beyaz 40, 42)</span>
                          </label>
                          <p className="text-[11px] text-stone-500 mt-0.5">
                            Müşteriler vitrinde renk seçtiğinde sadece o renge ait mevcut bedenleri görecektir.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleAddColorVariant}
                          className="bg-stone-900 hover:bg-stone-800 text-white px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Yeni Renk Ekle</span>
                        </button>
                      </div>

                      {/* Varyant Listesi */}
                      {colorVariants.length === 0 ? (
                        <div className="p-3 bg-white rounded-lg border border-dashed border-stone-300 text-center text-xs text-stone-500">
                          Henüz renk bazlı özel varyant eklenmedi. Standart giriş için aşağıdaki genel beden ve renk alanlarını kullanabilirsiniz veya yukarıdaki "+ Yeni Renk Ekle" butonuyla renge özel bedenler tanımlayabilirsiniz.
                        </div>
                      ) : (
                        <div className="space-y-3 mt-3">
                          {colorVariants.map((variant, vIdx) => (
                            <div
                              key={vIdx}
                              className="bg-white p-3 rounded-xl border border-stone-200 shadow-2xs space-y-2.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 flex-1">
                                  <Palette className="w-3.5 h-3.5 text-stone-500 shrink-0" />
                                  <input
                                    type="text"
                                    value={variant.color}
                                    onChange={(e) => handleUpdateVariantColor(vIdx, e.target.value)}
                                    placeholder="Renk adı (örn: Siyah, Ekru, Pembe)"
                                    className="text-xs font-bold text-stone-900 bg-stone-50 border border-stone-200 rounded-lg px-2.5 py-1.5 outline-none focus:border-[#d82b7d] w-44"
                                  />
                                  {/* Hızlı Renk Seçici Chips */}
                                  <div className="hidden sm:flex flex-wrap gap-1">
                                    {configuredCommonColors.slice(0, 6).map((c) => (
                                      <button
                                        key={c}
                                        type="button"
                                        onClick={() => handleUpdateVariantColor(vIdx, c)}
                                        className={`text-[10px] px-1.5 py-0.5 rounded cursor-pointer transition-colors ${
                                          variant.color === c
                                            ? "bg-[#d82b7d] text-white"
                                            : "bg-stone-100 hover:bg-stone-200 text-stone-600"
                                        }`}
                                      >
                                        {c}
                                      </button>
                                    ))}
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => handleRemoveVariant(vIdx)}
                                  className="text-rose-600 hover:text-rose-800 hover:bg-rose-50 p-1.5 rounded-lg text-xs flex items-center gap-1 cursor-pointer transition-colors"
                                  title="Bu renk varyantını kaldır"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span className="text-[10px]">Sil</span>
                                </button>
                              </div>

                              {/* Bu Renk İçin Bedenler */}
                              <div>
                                <div className="flex flex-wrap items-center justify-between gap-1 mb-1.5">
                                  <span className="text-[11px] font-semibold text-stone-700">
                                    {variant.color} İçin Mevcut Bedenler:
                                  </span>
                                  <div className="flex items-center gap-1 flex-wrap">
                                    {configuredSizePresets.map((preset, pIdx) => (
                                      <Fragment key={`${preset.label}-${pIdx}`}>
                                        {pIdx > 0 && <span className="text-stone-300">|</span>}
                                        <button
                                          type="button"
                                          onClick={() => handleSetVariantSizePreset(vIdx, preset.sizes)}
                                          className="text-[10px] text-stone-600 hover:text-[#d82b7d] hover:bg-stone-100 px-1.5 py-0.5 rounded cursor-pointer font-medium"
                                        >
                                          {preset.label}
                                        </button>
                                      </Fragment>
                                    ))}
                                  </div>
                                </div>

                                <div className="flex flex-wrap gap-1.5">
                                  {Array.from(new Set([...configuredCommonSizes, ...variant.sizes])).map((size) => {
                                    const isSelected = variant.sizes.includes(size);
                                    return (
                                      <button
                                        key={size}
                                        type="button"
                                        onClick={() => handleToggleVariantSize(vIdx, size)}
                                        className={`px-2.5 py-1 text-xs rounded-md font-medium border transition-colors cursor-pointer ${
                                          isSelected
                                            ? "border-[#d82b7d] bg-[#d82b7d] text-white shadow-2xs"
                                            : "border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-700"
                                        }`}
                                      >
                                        {size}
                                      </button>
                                    );
                                  })}
                                </div>

                                {/* Bu Varyant İçin Beden Stok Miktarları */}
                                {variant.sizes.length > 0 && (
                                  <div className="mt-2.5 pt-2 border-t border-stone-100">
                                    <span className="text-[10px] font-semibold text-stone-600 block mb-1.5">
                                      {variant.color || "Renk"} Beden Stok Miktarları (Zorunlu, yoksa 0):
                                    </span>
                                    <div className="flex flex-wrap gap-1.5">
                                      {variant.sizes.map((s) => (
                                        <div key={s} className="flex items-center gap-1 bg-stone-50 border border-stone-200 rounded px-1.5 py-0.5">
                                          <span className="text-[11px] font-bold text-stone-800">{s}:</span>
                                          <input
                                            type="number"
                                            min="0"
                                            placeholder="Stok"
                                            value={variant.sizeStocks?.[s] !== undefined ? variant.sizeStocks[s] : ""}
                                            onChange={(e) => handleVariantSizeStockChange(vIdx, s, e.target.value)}
                                            className="w-12 text-[11px] text-center bg-white border border-stone-200 rounded px-1 py-0.5 focus:border-[#d82b7d] outline-none font-semibold text-stone-900"
                                          />
                                          <span className="text-[9px] text-stone-400">ad.</span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Standart Beden & Renk Girişi (Genel Özet / Geriye Uyumluluk) */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-semibold text-stone-700">
                          Genel Bedenler <span className="text-stone-400 font-normal">(Virgülle ayırarak yazın)</span>
                        </label>
                        {sizesInput && (
                          <button
                            type="button"
                            onClick={() => {
                              setSizesInput("");
                              setSizeStocks({});
                            }}
                            className="text-[11px] text-rose-600 hover:text-rose-700 hover:underline cursor-pointer font-medium"
                          >
                            Temizle
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        value={sizesInput}
                        onChange={(e) => setSizesInput(e.target.value)}
                        placeholder="Örn: 1, 2, 3, 4, 5 veya S, M, L"
                        className="w-full text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-lg outline-none focus:border-[#d82b7d]"
                      />

                      {/* Genel Beden Stok Miktarları */}
                      {!colorVariants.some((v) => v.color.trim() !== "" && v.sizes.length > 0) && (
                        <div className="mt-2 p-2 bg-stone-50 border border-stone-200 rounded-lg space-y-1">
                          <span className="text-[10px] font-semibold text-stone-600 block">
                            Beden Bazlı Stok Adetleri (Zorunlu, yoksa 0 yazın):
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {(sizesInput.split(",").map((s) => s.trim()).filter(Boolean).length > 0
                              ? sizesInput.split(",").map((s) => s.trim()).filter(Boolean)
                              : ["Standart"]
                            ).map((s) => (
                                <div key={s} className="flex items-center gap-1 bg-white border border-stone-200 rounded px-1.5 py-0.5 shadow-2xs">
                                  <span className="text-[11px] font-bold text-stone-800">{s}:</span>
                                  <input
                                    type="number"
                                    min="0"
                                    placeholder="Stok"
                                    value={sizeStocks[s] !== undefined ? sizeStocks[s] : ""}
                                    onChange={(e) => handleSizeStockChange(s, e.target.value)}
                                    className="w-12 text-[11px] text-center bg-stone-50 border border-stone-200 rounded px-1 py-0.5 focus:border-[#d82b7d] outline-none font-semibold text-stone-900"
                                  />
                                  <span className="text-[9px] text-stone-400">ad.</span>
                                </div>
                              ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        Genel Renkler <span className="text-stone-400 font-normal">(Virgülle ayırarak yazın)</span>
                      </label>
                      <input
                        type="text"
                        value={colorsInput}
                        onChange={(e) => setColorsInput(e.target.value)}
                        placeholder="Örn: Siyah, Ekru, Pembe"
                        className="w-full text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-lg outline-none focus:border-[#d82b7d]"
                      />
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        Ürün Açıklaması
                      </label>
                      <textarea
                        rows={3}
                        value={editingProduct.description}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, description: e.target.value })
                        }
                        className="w-full text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-lg outline-none focus:border-stone-900"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2.5 pt-5 mt-4 border-t border-stone-100">
                    <button
                      onClick={handleCloseModal}
                      className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 hover:bg-stone-100 transition-colors cursor-pointer"
                    >
                      İptal
                    </button>
                    <button
                      onClick={() => handleSaveProduct(editingProduct)}
                      className="bg-stone-900 hover:bg-stone-800 text-white px-5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer shadow-xs"
                    >
                      Kaydet
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================= TAB: ÖDEME KAYITLARI ================= */}
        {activeTab === "payments" && (
          <div className="mt-6 space-y-4">
            <div className="bg-white rounded-3xl p-6 border border-stone-200/80 shadow-xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-stone-100">
                <div>
                  <h3 className="text-sm font-bold text-stone-900">Ödeme Kayıtları</h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    PayTR bildirimleri ve iade hareketleri. Bekleyen bir iadeyi PayTR panelinden kontrol ettikten sonra kapatabilirsiniz.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => loadPaymentRecords()}
                  className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Yenile
                </button>
              </div>

              {paymentRecordsError && (
                <p className="text-xs font-semibold text-rose-600">{paymentRecordsError}</p>
              )}

              <div className="space-y-2">
                <h4 className="text-xs font-bold text-stone-800">Bekleyen İadeler ({pendingRefunds.length})</h4>
                {pendingRefunds.length === 0 && <p className="text-xs text-stone-500">Bekleyen iade yok.</p>}
                {pendingRefunds.map((refund) => (
                  <div key={refund.id} className="flex flex-wrap items-center justify-between gap-2 bg-stone-50 p-2.5 rounded-xl border border-stone-200 text-xs">
                    <div className="space-y-0.5">
                      <p className="font-mono font-bold">
                        {refund.orderNumber} · {Number(refund.requestedAmount).toFixed(2)} ₺
                      </p>
                      <p className="text-stone-500">
                        Talep: {new Date(refund.createdAt).toLocaleString("tr-TR")} · Kayıt: {refund.id}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={resolvingRefundId === refund.id}
                        onClick={() => resolvePendingRefund(refund.id, "succeeded")}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold disabled:opacity-50 cursor-pointer"
                      >
                        PayTR&apos;de başarılı
                      </button>
                      <button
                        type="button"
                        disabled={resolvingRefundId === refund.id}
                        onClick={() => resolvePendingRefund(refund.id, "failed")}
                        className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold disabled:opacity-50 cursor-pointer"
                      >
                        PayTR&apos;de başarısız
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold text-stone-800">Son Ödeme Olayları (en fazla 100)</h4>
                {paymentAudit.length === 0 && <p className="text-xs text-stone-500">Kayıt yok.</p>}
                {paymentAudit.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead>
                        <tr className="border-b border-stone-200 text-stone-500">
                          <th className="py-2 pr-3 font-semibold">Zaman</th>
                          <th className="py-2 pr-3 font-semibold">Olay</th>
                          <th className="py-2 pr-3 font-semibold">Sipariş</th>
                          <th className="py-2 pr-3 font-semibold">PayTR durumu</th>
                          <th className="py-2 pr-3 font-semibold">Toplam (kuruş)</th>
                          <th className="py-2 pr-3 font-semibold">Ödenen (kuruş)</th>
                          <th className="py-2 font-semibold">Detay</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paymentAudit.map((row) => (
                          <tr key={row.id} className="border-b border-stone-100 align-top">
                            <td className="py-2 pr-3 whitespace-nowrap">{new Date(row.createdAt).toLocaleString("tr-TR")}</td>
                            <td className="py-2 pr-3 font-mono">{row.kind}</td>
                            <td className="py-2 pr-3 font-mono">{row.merchantOid}</td>
                            <td className="py-2 pr-3">{row.status || "-"}</td>
                            <td className="py-2 pr-3 font-mono">{row.totalAmount || "-"}</td>
                            <td className="py-2 pr-3 font-mono">{row.paymentAmount || "-"}</td>
                            <td className="py-2 font-mono break-all">{row.detail || "-"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 4: GOOGLE CLOUD TELEMETRY ================= */}
        {activeTab === "telemetry" && (
          <div className="mt-6 space-y-4">
            <div className="bg-stone-900 text-white p-6 rounded-2xl border border-stone-800 shadow-md">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 pb-4">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <Activity className="w-5 h-5 text-amber-400" />
                    <span>Canlı Telemetri Akışı</span>
                  </h3>
                  <p className="text-xs text-stone-400 mt-1">
                    Kayıtlar yalnızca konsola yazılır (harici servis yok). Bu liste bu tarayıcının yerel günlüğüdür.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleRefreshTelemetry}
                    className="bg-stone-800 hover:bg-stone-700 text-stone-200 px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span>Yenile</span>
                  </button>
                  <button
                    onClick={handleExportTelemetry}
                    className="bg-amber-500 hover:bg-amber-400 text-stone-950 px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>JSON İndir</span>
                  </button>
                </div>
              </div>

              {/* Status Pills */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4 text-xs">
                <div className="bg-stone-800/80 p-3 rounded-xl border border-stone-700/60">
                  <span className="text-stone-400 block text-[11px]">Sunucu Logları</span>
                  <span className="font-mono text-emerald-400 font-bold">KONSOL (WORKERS LOGS)</span>
                </div>
                <div className="bg-stone-800/80 p-3 rounded-xl border border-stone-700/60">
                  <span className="text-stone-400 block text-[11px]">Uzak Hata Raporu</span>
                  <span className="font-mono text-stone-300 font-bold">KAPALI</span>
                </div>
                <div className="bg-stone-800/80 p-3 rounded-xl border border-stone-700/60">
                  <span className="text-stone-400 block text-[11px]">Tampon Kayıt Sayısı</span>
                  <span className="font-mono text-white font-bold">{telemetryLogs.length} Olay</span>
                </div>
              </div>
            </div>

            {/* Log Stream List */}
            <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-xs">
              <h4 className="text-xs font-bold text-stone-900 uppercase tracking-wider mb-3">
                Son Kaydedilen Telemetri Olayları
              </h4>

              {telemetryLogs.length === 0 ? (
                <div className="text-center py-10 text-xs text-stone-500">
                  Henüz kaydedilmiş telemetri olayı bulunmuyor.
                </div>
              ) : (
                <div className="space-y-2 max-h-96 overflow-y-auto font-mono text-[11px]">
                  {telemetryLogs.slice().reverse().map((entry, idx) => (
                    <div
                      key={idx}
                      className="p-3 bg-stone-50 rounded-xl border border-stone-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            entry.level === "ERROR" || entry.level === "CRASH"
                              ? "bg-rose-100 text-rose-800"
                              : entry.level === "WARN"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {entry.level}
                        </span>
                        <span className="text-stone-900 font-medium">{entry.message}</span>
                      </div>

                      <div className="text-stone-400 text-[10px] flex items-center gap-2">
                        <span>{new Date(entry.timestamp).toLocaleTimeString("tr-TR")}</span>
                        <span className="text-stone-300">|</span>
                        <span className="truncate max-w-[200px]">
                          {JSON.stringify(entry.context)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 4: ORDERS ================= */}
        {activeTab === "orders" && (
          <div className="mt-6 space-y-6">
            <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-100">
                <div>
                  <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
                    <ShoppingBag className="w-5 h-5 text-[#d82b7d]" />
                    <span>Gelen Online Siparişler & İade Yönetimi</span>
                  </h3>
                  <p className="text-xs text-stone-500 mt-1">
                    Siteniz üzerinden verilen siparişler ve PayTR Sanal POS iade işlemleri anlık olarak buradan yönetilir.
                  </p>
                </div>

                <button
                  onClick={() => { void loadOrders(); }}
                  disabled={isLoadingOrders}
                  className="bg-stone-900 hover:bg-stone-800 text-white px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer self-start sm:self-auto"
                >
                  <RotateCcw className={`w-3.5 h-3.5 ${isLoadingOrders ? "animate-spin" : ""}`} />
                  <span>Yenile</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-4 pb-3 border-b border-stone-100 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      { id: "all", label: "Tümü" },
                      { id: "paid", label: "Ödenenler" },
                      { id: "returns", label: "Kolay İade Talepleri" },
                      { id: "refunded", label: "İade Edilenler" },
                      { id: "pending", label: "Ödeme Bekleyenler" },
                      { id: "cancelled", label: "İptaller" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setOrderFilter(tab.id);
                        void loadOrders(1, false, tab.id, orderSearchInput);
                      }}
                      className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                        orderFilter === tab.id
                          ? "bg-stone-900 text-white shadow-xs"
                          : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void loadOrders(1, false, orderFilter, orderSearchInput);
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="search"
                    value={orderSearchInput}
                    onChange={(e) => setOrderSearchInput(e.target.value)}
                    placeholder="Sipariş no, ad, tel veya e-posta ara..."
                    className="px-3 py-1.5 bg-stone-50 border border-stone-200 rounded-lg outline-none focus:border-stone-900 w-56 text-xs"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 bg-stone-900 hover:bg-stone-800 text-white rounded-lg font-semibold cursor-pointer"
                  >
                    Ara
                  </button>
                </form>
              </div>

              {(() => {
                const displayedOrders = orders.filter((ord) => {
                  if (orderFilter === "paid") return ord.paymentStatus === "paid";
                  if (orderFilter === "returns") return Boolean(ord.returnRequest);
                  if (orderFilter === "refunded") return ord.paymentStatus === "refunded" || (ord.refundAmount && ord.refundAmount > 0);
                  if (orderFilter === "pending") return ord.paymentStatus === "pending";
                  if (orderFilter === "cancelled") return ord.orderStatus === "cancelled";
                  return true;
                });

                if (displayedOrders.length === 0) {
                  return (
                    <div className="text-center py-12 text-stone-500 space-y-2">
                      <ShoppingBag className="w-10 h-10 mx-auto text-stone-300" />
                      <p className="text-sm font-semibold text-stone-700">Bu filtrede sipariş bulunamadı</p>
                      <p className="text-xs text-stone-400">Verilen siparişler kuruşu kuruşuna doğrulanarak bu listede listelenir.</p>
                    </div>
                  );
                }

                return (
                  <div className="space-y-4 mt-4">
                    {displayedOrders.map((ord) => {
                      const alreadyRefunded = Number(ord.refundAmount || 0);
                      const canBeRefunded =
                        ord.paymentStatus === "paid" ||
                        (ord.paymentStatus === "refunded" && alreadyRefunded < Number(ord.totalAmount));

                      return (
                        <div
                          key={ord.id}
                          className="p-5 bg-stone-50 rounded-2xl border border-stone-200 hover:border-stone-300 transition-all space-y-4"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-stone-200/80">
                            <div className="flex items-center gap-2.5">
                              <span className="font-mono font-bold text-sm text-[#d82b7d] bg-pink-100 px-2 py-0.5 rounded-lg">
                                {ord.orderNumber}
                              </span>
                              <span className="text-xs text-stone-400">
                                {new Date(ord.createdAt).toLocaleString("tr-TR")}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              {ord.paymentStatus === "refunded" ? (
                                <span className="text-xs px-2.5 py-1 rounded-full font-bold bg-rose-100 text-rose-800 flex items-center gap-1">
                                  <RotateCcw className="w-3 h-3" />
                                  <span>İade Edildi {ord.refundAmount ? `(${ord.refundAmount} ₺)` : ""}</span>
                                </span>
                              ) : ord.paymentStatus === "paid" ? (
                                <span className="text-xs px-2.5 py-1 rounded-full font-bold bg-emerald-100 text-emerald-800 flex items-center gap-1">
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>Ödendi ({ord.paymentMethod === "credit_card" ? "PayTR Sanal POS" : "Havale"})</span>
                                </span>
                              ) : ord.paymentStatus === "failed" ? (
                                <span className="text-xs px-2.5 py-1 rounded-full font-bold bg-rose-100 text-rose-800">
                                  Ödeme Başarısız
                                </span>
                              ) : (
                                <span className="text-xs px-2.5 py-1 rounded-full font-bold bg-amber-100 text-amber-800">
                                  Ödeme Bekleniyor
                                </span>
                              )}

                              {ord.refundAmount && ord.refundAmount > 0 && ord.paymentStatus !== "refunded" && (
                                <span className="text-xs px-2.5 py-1 rounded-full font-bold bg-amber-100 text-amber-800">
                                  Kısmi İade ({ord.refundAmount} ₺)
                                </span>
                              )}

                              {/* PayTR Refund Action Button */}
                              {canBeRefunded && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenRefundModal(ord)}
                                  className="text-xs px-3 py-1 rounded-lg font-bold bg-stone-900 hover:bg-[#d82b7d] text-white flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                                  title="PayTR Sanal POS üzerinden müşterinin kartına para iadesi yap"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>İade Yap</span>
                                </button>
                              )}

                              <select
                                value={ord.orderStatus}
                                onChange={(e) => handleUpdateOrderStatus(ord.orderNumber, e.target.value)}
                                className="text-xs font-semibold bg-white border border-stone-300 rounded-lg px-2.5 py-1 outline-none text-stone-800 cursor-pointer"
                              >
                                <option value="received">Alındı</option>
                                <option value="preparing">Hazırlanıyor</option>
                                <option value="shipped">Kargoya Verildi</option>
                                <option value="delivered">Teslim Edildi</option>
                                <option value="cancelled">İptal Edildi</option>
                              </select>
                            </div>
                          </div>

                          {/* Customer Easy Return Request Action Card */}
                          {ord.returnRequest && (
                            <div className="bg-amber-50/90 border border-amber-200 rounded-xl p-3.5 text-xs text-stone-900 space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <span className="font-bold text-[#701238]">
                                    Müşteri Kolay İade Talebi ({ord.returnRequest.id})
                                  </span>
                                  <span className="ml-2 px-2 py-0.5 rounded-full bg-white border border-amber-300 font-bold text-[11px]">
                                    {ord.returnRequest.status}
                                  </span>
                                </div>
                                <span className="font-mono font-bold text-stone-700">
                                  {ord.returnRequest.returnCarrier}: {ord.returnRequest.returnShippingCode}
                                </span>
                              </div>
                              <div className="text-stone-700">
                                <strong>Neden:</strong> {ord.returnRequest.reason} ·{" "}
                                <strong>Talep Tutarı:</strong> {ord.returnRequest.requestedAmount} ₺
                                {ord.returnRequest.note ? ` · Not: ${ord.returnRequest.note}` : ""}
                              </div>
                              {(ord.returnRequest.status === "requested" || ord.returnRequest.status === "approved") &&
                                canBeRefunded && (
                                  <div className="flex flex-wrap items-center gap-2 pt-1">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleOpenRefundModal(
                                          ord,
                                          ord.returnRequest.requestedAmount,
                                          `Kolay İade Onayı: ${ord.returnRequest.reason}`
                                        )
                                      }
                                      className="px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-bold cursor-pointer"
                                    >
                                      İadeyi Onayla & PayTR İadesini Yap ({ord.returnRequest.requestedAmount} ₺)
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleUpdateReturnRequestStatus(ord.orderNumber, "rejected")
                                      }
                                      className="px-3 py-1.5 bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 rounded-lg font-bold cursor-pointer"
                                    >
                                      Talebi Reddet
                                    </button>
                                  </div>
                                )}
                            </div>
                          )}

                          {/* Kargo Takip Numarası & Hızlı Kargola Bar */}
                          <div className="flex flex-wrap items-center gap-2 bg-white border border-stone-200 rounded-xl p-2.5 text-xs">
                            <span className="font-bold text-stone-700">Kargo Takip Kodu / Linki:</span>
                            <input
                              type="text"
                              value={trackingDrafts[ord.orderNumber] ?? ord.trackingNumber ?? ""}
                              onChange={(e) =>
                                setTrackingDrafts((prev) => ({
                                  ...prev,
                                  [ord.orderNumber]: e.target.value,
                                }))
                              }
                              placeholder="Örn: ARAS92817263 veya takip linki"
                              className="flex-1 min-w-[200px] px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-lg font-mono text-xs outline-none"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateOrderStatus(
                                  ord.orderNumber,
                                  "shipped",
                                  (trackingDrafts[ord.orderNumber] ?? ord.trackingNumber ?? "").trim()
                                )
                              }
                              className="px-3 py-1.5 bg-stone-900 hover:bg-[#701238] text-white rounded-lg font-bold cursor-pointer"
                            >
                              Kargoya Verildi & E-posta Gönder
                            </button>
                          </div>

                          {/* PayTR Refund Summary Banner if previously refunded */}
                          {ord.refundAmount && ord.refundAmount > 0 && (
                            <div className="bg-rose-50/90 border border-rose-200/90 rounded-xl p-3 text-xs text-rose-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <RotateCcw className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                                <div>
                                  <span className="font-bold text-rose-900">PayTR İade İşlemi: </span>
                                  <span className="font-semibold text-rose-800">{ord.refundAmount} ₺ karta iade edildi.</span>
                                  {ord.refundReason && <span className="text-stone-600"> — {ord.refundReason}</span>}
                                </div>
                              </div>
                              <div className="text-[11px] text-stone-500 font-mono flex items-center gap-2">
                                {ord.refundedAt && <span>{new Date(ord.refundedAt).toLocaleString("tr-TR")}</span>}
                                {ord.paytrReferenceNo && (
                                  <span className="bg-white border border-stone-200 px-1.5 py-0.5 rounded text-stone-600">
                                    Ref: {ord.paytrReferenceNo}
                                  </span>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Customer Info & Address */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                            <div className="space-y-1.5 bg-white p-3.5 rounded-xl border border-stone-200">
                              <h4 className="font-bold text-stone-900 flex items-center gap-1.5">
                                <User className="w-3.5 h-3.5 text-[#d82b7d]" />
                                <span>Müşteri Bilgileri</span>
                              </h4>
                              <p className="text-stone-700 font-medium">{ord.customerName}</p>
                              <p className="text-stone-600 font-mono flex items-center gap-1">
                                <Phone className="w-3 h-3 text-stone-400" />
                                <a href={`tel:${ord.customerPhone}`} className="hover:underline text-[#d82b7d]">{ord.customerPhone}</a>
                              </p>
                              {ord.customerEmail && (
                                <p className="text-stone-500">{ord.customerEmail}</p>
                              )}
                            </div>

                            <div className="space-y-1.5 bg-white p-3.5 rounded-xl border border-stone-200">
                              <h4 className="font-bold text-stone-900 flex items-center gap-1.5">
                                <MapPin className="w-3.5 h-3.5 text-[#d82b7d]" />
                                <span>Teslimat Adresi</span>
                              </h4>
                              <p className="text-stone-700 leading-relaxed">
                                {ord.shippingAddress}
                              </p>
                              <p className="text-stone-500 font-medium">
                                {ord.shippingDistrict} / {ord.shippingCity}
                              </p>
                              {ord.billingAddress && (
                                <div className="pt-1.5 mt-1 border-t border-stone-200">
                                  <h5 className="font-bold text-stone-900">Fatura Adresi</h5>
                                  {ord.billingContactName && <p className="text-stone-700">{ord.billingContactName}</p>}
                                  <p className="text-stone-700 leading-relaxed">{ord.billingAddress}</p>
                                  <p className="text-stone-500 font-medium">
                                    {ord.billingDistrict} / {ord.billingCity}
                                  </p>
                                </div>
                              )}
                              {ord.notes && (
                                <p className="text-amber-800 bg-amber-50 p-1.5 rounded-lg border border-amber-200/60 mt-1">
                                  <strong>Müşteri Notu:</strong> {ord.notes}
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Ordered Products Table */}
                          <div className="bg-white rounded-xl border border-stone-200 overflow-hidden text-xs">
                            <div className="p-3 bg-stone-100/70 border-b border-stone-200 font-bold text-stone-700 flex justify-between">
                              <span>Sipariş Edilen Ürünler</span>
                              <span>Toplam Tutar</span>
                            </div>
                            <div className="divide-y divide-stone-100 p-3 space-y-2">
                              {ord.items?.map((item: any) => {
                                const matchedProduct = products.find((p) => p.id === item.productId);
                                const itemImage =
                                  item.imageUrl ||
                                  matchedProduct?.imageUrl ||
                                  "/products/003-kabartma-cicek-desenli-elbise.jpg";
                                return (
                                  <div key={item.id} className="flex items-center justify-between gap-3 pt-2 first:pt-0 text-stone-800">
                                    <div className="flex items-center gap-3 min-w-0">
                                      <img
                                        src={itemImage}
                                        alt={item.productTitle}
                                        className="w-12 h-12 rounded-lg object-cover border border-stone-200 bg-stone-100 shrink-0"
                                      />
                                      <div className="min-w-0">
                                        <span className="font-bold text-stone-900 block sm:inline truncate">{item.productTitle}</span>
                                        <span className="text-stone-500 sm:ml-2 font-medium block sm:inline">
                                          (Beden: <strong>{item.size}</strong>, Renk: <strong>{item.color}</strong>)
                                        </span>
                                        <span className="text-stone-400 sm:ml-2 block sm:inline">x {item.quantity} adet</span>
                                      </div>
                                    </div>
                                    <span className="font-mono font-bold text-stone-900 shrink-0">
                                      {item.subtotal || item.unitPrice * item.quantity} ₺
                                    </span>
                                  </div>
                                );
                              })}

                              <div className="pt-2 flex justify-between text-stone-600">
                                <span>Kargo Bedeli:</span>
                                <span>{ord.shippingFee === 0 ? "Ücretsiz" : `${ord.shippingFee} ₺`}</span>
                              </div>

                              <div className="pt-2 flex justify-between text-sm font-extrabold text-[#d82b7d] border-t border-stone-200">
                                <span>Genel Toplam:</span>
                                <span>{ord.totalAmount} ₺</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    {hasMoreOrders && (
                      <div className="pt-2 flex items-center justify-between text-xs text-stone-500">
                        <span>
                          Gösterilen: {orders.length} / {ordersTotal} sipariş
                        </span>
                        <button
                          type="button"
                          onClick={() => loadOrders(ordersPage + 1, true)}
                          disabled={isLoadingOrders}
                          className="bg-stone-900 hover:bg-stone-800 text-white font-semibold px-4 py-2 rounded-xl text-xs transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          {isLoadingOrders ? "Yükleniyor..." : "Daha Fazla Sipariş Yükle"}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {/* ================= PAYTR REFUND MODAL ================= */}
        {selectedOrderForRefund && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs">
            <div className="bg-white rounded-3xl border border-stone-200 shadow-2xl max-w-lg w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
              {/* Modal Header */}
              <div className="p-5 border-b border-stone-100 flex items-center justify-between bg-stone-50/80">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-pink-100 text-[#d82b7d] flex items-center justify-center font-bold">
                    <RotateCcw className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-stone-900 text-sm">PayTR Sanal POS Para İadesi</h3>
                    <p className="text-xs text-stone-500">Müşterinin kredi/banka kartına doğrudan iade</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCloseRefundModal}
                  disabled={isProcessingRefund}
                  className="text-stone-400 hover:text-stone-700 p-1.5 rounded-lg hover:bg-stone-200/50 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Body & Form */}
              <form onSubmit={handleProcessRefund} className="p-6 space-y-4">
                {/* Order Summary Box */}
                <div className="bg-stone-50 rounded-2xl border border-stone-200 p-4 text-xs space-y-2">
                  <div className="flex justify-between pb-2 border-b border-stone-200/70">
                    <span className="text-stone-500">Sipariş Numarası:</span>
                    <span className="font-mono font-bold text-stone-900">{selectedOrderForRefund.orderNumber}</span>
                  </div>
                  <div className="flex justify-between pb-2 border-b border-stone-200/70">
                    <span className="text-stone-500">Müşteri Adı:</span>
                    <span className="font-bold text-stone-900">{selectedOrderForRefund.customerName}</span>
                  </div>
                  <div className="flex justify-between pb-2 border-b border-stone-200/70">
                    <span className="text-stone-500">Toplam Sipariş Tutarı:</span>
                    <span className="font-bold font-mono text-stone-900">{selectedOrderForRefund.totalAmount} ₺</span>
                  </div>
                  {Number(selectedOrderForRefund.refundAmount || 0) > 0 && (
                    <div className="flex justify-between pb-2 border-b border-stone-200/70 text-rose-700">
                      <span>Daha Önce İade Edilen:</span>
                      <span className="font-bold font-mono">{selectedOrderForRefund.refundAmount} ₺</span>
                    </div>
                  )}
                  <div className="flex justify-between pt-1 font-bold text-[#d82b7d]">
                    <span>Kalan İade Edilebilir Tutar:</span>
                    <span className="font-mono text-sm">
                      {Math.max(
                        0,
                        Number(
                          (
                            selectedOrderForRefund.totalAmount -
                            (selectedOrderForRefund.refundAmount || 0)
                          ).toFixed(2)
                        )
                      )}{" "}
                      ₺
                    </span>
                  </div>
                </div>

                {/* Refund Amount Input */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-stone-800">
                      İade Edilecek Tutar (₺) <span className="text-rose-500">*</span>
                    </label>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const remaining = Math.max(
                            0,
                            Number(
                              (
                                selectedOrderForRefund.totalAmount -
                                (selectedOrderForRefund.refundAmount || 0)
                              ).toFixed(2)
                            )
                          );
                          setRefundAmountInput(String(remaining));
                        }}
                        className="text-[11px] bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold px-2 py-0.5 rounded cursor-pointer transition-colors"
                      >
                        Tam İade
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const remaining = Math.max(
                            0,
                            Number(
                              (
                                selectedOrderForRefund.totalAmount -
                                (selectedOrderForRefund.refundAmount || 0)
                              ).toFixed(2)
                            )
                          );
                          setRefundAmountInput(String(Number((remaining / 2).toFixed(2))));
                        }}
                        className="text-[11px] bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold px-2 py-0.5 rounded cursor-pointer transition-colors"
                      >
                        %50 Kısmi
                      </button>
                    </div>
                  </div>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      max={Math.max(
                        0,
                        Number(
                          (
                            selectedOrderForRefund.totalAmount -
                            (selectedOrderForRefund.refundAmount || 0)
                          ).toFixed(2)
                        )
                      )}
                      value={refundAmountInput}
                      onChange={(e) => setRefundAmountInput(e.target.value)}
                      placeholder="0.00"
                      required
                      className="w-full text-base font-bold font-mono bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2.5 outline-none focus:border-[#d82b7d] focus:bg-white text-stone-900 transition-all"
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-stone-400 font-bold text-sm">₺</span>
                  </div>
                </div>

                {/* Refund Reason */}
                <div>
                  <label className="block text-xs font-bold text-stone-800 mb-1.5">
                    İade Nedeni
                  </label>
                  <select
                    value={refundReasonInput}
                    onChange={(e) => setRefundReasonInput(e.target.value)}
                    className="w-full text-xs font-semibold bg-stone-50 border border-stone-200 rounded-xl px-3 py-2.5 outline-none focus:border-[#d82b7d] focus:bg-white text-stone-800 transition-all cursor-pointer"
                  >
                    <option value="Müşteri iade talebi">Müşteri iade talebi (Cayma hakkı)</option>
                    <option value="Beden uymadı / Değişim talebi">Beden uymadı / Değişim talebi</option>
                    <option value="Ürün kusurlu / hasarlı">Ürün kusurlu / hasarlı</option>
                    <option value="Stok temin edilemedi">Stok temin edilemedi / İptal</option>
                    <option value="Müşteri ile anlaşmalı kısmi iade">Müşteri ile anlaşmalı kısmi iade</option>
                    <option value="Yanlış sipariş / Müşteri vazgeçti">Yanlış sipariş / Müşteri vazgeçti</option>
                  </select>
                </div>

                {/* Notice Banner */}
                <div className="bg-amber-50 border border-amber-200/80 rounded-xl p-3 text-xs text-amber-900 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    <strong>Bilgi:</strong> Bu işlem PayTR Sanal POS üzerinden müşterinin kartına doğrudan online para iadesi gerçekleştirecektir. Bankaya bağlı olarak 1-3 iş günü içinde ekstreye yansır.
                  </p>
                </div>

                {/* Error message */}
                {refundError && (
                  <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-800 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span className="font-semibold">{refundError}</span>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={handleCloseRefundModal}
                    disabled={isProcessingRefund}
                    className="px-4 py-2.5 rounded-xl border border-stone-200 text-stone-600 hover:bg-stone-100 text-xs font-bold transition-colors cursor-pointer"
                  >
                    Vazgeç
                  </button>
                  <button
                    type="submit"
                    disabled={isProcessingRefund}
                    className="px-5 py-2.5 rounded-xl bg-[#d82b7d] hover:bg-[#b01e61] text-white text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shadow-sm hover:shadow disabled:opacity-50"
                  >
                    {isProcessingRefund ? (
                      <>
                        <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                        <span>PayTR İadesi Yapılıyor...</span>
                      </>
                    ) : (
                      <>
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>PayTR ile İadeyi Onayla</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}


        {/* Admin Password Change Modal */}
        {isPasswordModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full border border-stone-200 shadow-2xl overflow-hidden">
              <div className="px-6 py-4 bg-stone-900 text-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-amber-400" />
                  <h3 className="text-sm font-bold">Yönetici Parolasını Güncelle</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPasswordModalOpen(false)}
                  className="text-stone-400 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleChangeAdminPassword} className="p-6 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Mevcut Parola</label>
                  <input
                    type="password"
                    value={currentPasswordInput}
                    onChange={(e) => setCurrentPasswordInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm focus:ring-2 focus:ring-stone-900 outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Yeni Parola <span className="font-normal text-stone-500">(En az 10 karakter, büyük/küçük harf ve rakam)</span>
                  </label>
                  <input
                    type="password"
                    value={newPasswordInput}
                    onChange={(e) => setNewPasswordInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm focus:ring-2 focus:ring-stone-900 outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Yeni Parola (Tekrar)</label>
                  <input
                    type="password"
                    value={newPasswordConfirmInput}
                    onChange={(e) => setNewPasswordConfirmInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm focus:ring-2 focus:ring-stone-900 outline-none"
                    required
                  />
                </div>

                {passwordChangeError && (
                  <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-800 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span className="font-semibold">{passwordChangeError}</span>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsPasswordModalOpen(false)}
                    disabled={isChangingPassword}
                    className="px-4 py-2 rounded-xl border border-stone-200 text-xs font-bold text-stone-600 hover:bg-stone-100 cursor-pointer"
                  >
                    Vazgeç
                  </button>
                  <button
                    type="submit"
                    disabled={isChangingPassword}
                    className="px-5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    {isChangingPassword ? "Güncelleniyor..." : "Parolayı Kaydet"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Footer info */}
        <div className="mt-12 pt-6 border-t border-stone-200/80 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-stone-400">
          <p>© {new Date().getFullYear()} Miss Betyy Butik Güvenli Yönetim Masası</p>
          <div className="flex items-center gap-1.5">
            <span>Altyapı & Güvenlik:</span>
            <a href="https://11hopem.com" target="_blank" rel="noopener noreferrer"><HopemLogo /></a>
          </div>
        </div>
      </div>
    </div>
  );
}
