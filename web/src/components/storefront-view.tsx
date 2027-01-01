/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

"use client";

import { useState, useEffect, useMemo } from "react";
import { 
  ShoppingBag, 
  MessageCircle, 
  Instagram, 
  MapPin, 
  Clock, 
  Phone, 
  Star, 
  ShieldCheck, 
  Truck, 
  Search, 
  X, 
  ArrowRight, 
  Eye, 
  Lock, 
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Filter,
  SlidersHorizontal,
  ArrowUpDown,
  Check,
  User,
  LogOut,
  ChevronDown,
  Package,
  Image as ImageIcon
} from "lucide-react";
import Link from "next/link";
import { HopemLogo } from "@/components/hopem-logo";
import {
  getBoutiqueSettings,
  getBoutiqueSettingsAsync,
  getStoreProducts, 
  getStoreProductsAsync,
  calculateDiscountPercent, 
  StoreProduct, 
  BoutiqueSettings,
  DEFAULT_BOUTIQUE_SETTINGS,
  getProductImages,
  getProductAllColors,
  getProductAllSizes,
  getProductSizesForColor,
  getProductSizeStock,
  normalizeProductCategories,
  resolveVitrinProducts
} from "@/lib/store-service";
import { logger } from "@/telemetry/logger";
import { useCart } from "@/context/cart-context";
import { useCustomerAuth } from "@/context/customer-auth-context";
import CartDrawer from "@/components/cart-drawer";
import { isValidShopierUrl } from "@/lib/security";
import { productIdFromPathname, productPathFor } from "@/lib/product-seo";
import { toOptimizedImageUrl } from "@/lib/image-url";

const SORT_OPTIONS = [
  { id: "recommended", label: "Önerilen Sıralama" },
  { id: "price-asc", label: "En Düşük Fiyat" },
  { id: "price-desc", label: "En Yüksek Fiyat" },
  { id: "discount-desc", label: "En Çok İndirim" },
  { id: "newest", label: "En Yeniler" }
];

const COLOR_SWATCHES: Record<string, string> = {
  siyah: "#111827",
  beyaz: "#ffffff",
  pembe: "#d82b7d",
  fuşya: "#be185d",
  pudra: "#f9a8d4",
  "gül kurusu": "#be7b84",
  yavruağzı: "#fb7185",
  somon: "#fb923c",
  bordo: "#7f1d1d",
  kırmızı: "#dc2626",
  bej: "#d6cfc7",
  taş: "#d1c7bd",
  ekru: "#f5f5dc",
  krem: "#fef3c7",
  vizon: "#a8988a",
  vizyon: "#a8988a",
  camel: "#c19a6b",
  hardal: "#ca8a04",
  sarı: "#facc15",
  lacivert: "#1e3a8a",
  saks: "#1d4ed8",
  indigo: "#4338ca",
  mavi: "#3b82f6",
  petrol: "#0f766e",
  mint: "#6ee7b7",
  yeşil: "#15803d",
  haki: "#57534e",
  kahverengi: "#78350f",
  kahve: "#78350f",
  çikolata: "#451a03",
  taba: "#9a3412",
  kiremit: "#b45309",
  leopar: "#b45309",
  antrasit: "#374151",
  füme: "#52525b",
  gri: "#9ca3af",
  mürdüm: "#581c87",
  mor: "#7e22ce",
  lila: "#c084fc",
  turuncu: "#ea580c"
};

const getColorSwatch = (colorName: string): string => {
  const lower = colorName.toLocaleLowerCase("tr-TR").trim();
  for (const [key, hex] of Object.entries(COLOR_SWATCHES)) {
    if (lower.includes(key)) return hex;
  }
  return "#e5e7eb";
};

export default function StorefrontView() {
  const { addItem, totalItems, setIsCartOpen } = useCart();
  const { customer, isAuthenticated, openAuthModal, logout } = useCustomerAuth();
  const [settings, setSettings] = useState<BoutiqueSettings>(DEFAULT_BOUTIQUE_SETTINGS);
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [isStoreLoaded, setIsStoreLoaded] = useState<boolean>(false);
  const [selectedCategory, setSelectedCategory] = useState<string>("vitrin");
  const [selectedSizeFilter, setSelectedSizeFilter] = useState<string>("all");
  const [selectedColorFilter, setSelectedColorFilter] = useState<string>("all");
  const [onlyDiscountFilter, setOnlyDiscountFilter] = useState<boolean>(false);
  const [selectedSort, setSelectedSort] = useState<string>("recommended");
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");
  // The open product lives in the URL (/urun/<id>), so it is shareable and back/forward aware.
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? null,
    [products, selectedProductId]
  );
  const [selectedSize, setSelectedSize] = useState<string>("");
  const [selectedColor, setSelectedColor] = useState<string>("");
  const [activeImageIndex, setActiveImageIndex] = useState<number>(0);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState<boolean>(false);

  // Deep links (/urun/<id>) and back/forward navigation drive the modal from the URL.
  useEffect(() => {
    setSelectedProductId(productIdFromPathname(window.location.pathname));
    const handlePopState = () => setSelectedProductId(productIdFromPathname(window.location.pathname));
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  // Deep links skip handleOpenQuickView, so seed the same defaults once the product is known.
  useEffect(() => {
    if (!selectedProduct) return;
    setActiveImageIndex(0);
    setSelectedColor(getProductAllColors(selectedProduct)[0] ?? "");
    setSelectedSize("");
  }, [selectedProduct?.id]);

  const openProductModal = (productId: string) => {
    setSelectedProductId(productId);
    if (productIdFromPathname(window.location.pathname) !== productId) {
      // Keep Next's router state on the entry; only add our marker so close knows it can go back.
      window.history.pushState({ ...window.history.state, productModal: true }, "", productPathFor(productId));
    }
  };

  const closeProductModal = () => {
    setSelectedProductId(null);
    if (productIdFromPathname(window.location.pathname) === null) return;
    if (window.history.state?.productModal) {
      window.history.back();
    } else {
      window.history.replaceState(window.history.state, "", "/");
    }
  };

  useEffect(() => {
    let isMounted = true;
    const loadStoreData = async () => {
      try {
        const [loadedSettings, loadedProds] = await Promise.allSettled([
          getBoutiqueSettingsAsync(),
          getStoreProductsAsync()
        ]);
        if (isMounted) {
          setSettings(
            loadedSettings.status === "fulfilled" && loadedSettings.value
              ? loadedSettings.value
              : getBoutiqueSettings()
          );
          setProducts(
            loadedProds.status === "fulfilled" && loadedProds.value
              ? loadedProds.value
              : getStoreProducts()
          );
        }
      } catch {
        if (isMounted) {
          setSettings(getBoutiqueSettings());
          setProducts(getStoreProducts());
        }
      } finally {
        if (isMounted) {
          setIsStoreLoaded(true);
        }
      }
    };

    loadStoreData();
    logger.trackPageView("storefront", { boutique: "Miss Betyy Butik" });

    const handleUpdate = () => {
      loadStoreData();
    };

    window.addEventListener("misbetyy_store_updated", handleUpdate);
    return () => {
      isMounted = false;
      window.removeEventListener("misbetyy_store_updated", handleUpdate);
    };
  }, []);

  // Lock body scroll when Trendyol filter drawer is open
  useEffect(() => {
    if (isFilterDrawerOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isFilterDrawerOpen]);

  // Close filter drawer on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsFilterDrawerOpen(false);
        closeProductModal();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const configuredCategories = useMemo(
    () => normalizeProductCategories(settings.categories),
    [settings.categories]
  );

  const categories = useMemo(() => {
    return [
      { id: "vitrin", label: "VİTRİN" },
      ...configuredCategories.map((cat) => ({
        id: cat,
        label: cat.toLocaleUpperCase("tr-TR"),
      })),
      { id: "indirim", label: "İNDİRİMDEKİLER" },
    ];
  }, [configuredCategories]);

  // Collect all unique available sizes across current catalog
  const availableFilterSizes = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      getProductAllSizes(p).forEach((s) => set.add(s));
    });
    const order = [
      "1", "2", "3", "4", "5", "1-2", "3-4",
      "36", "38", "40", "42", "44", "46", "48", "50", "52", "54", "56", "58", "60",
      "XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL",
      "Standart"
    ];
    return Array.from(set).sort((a, b) => {
      const idxA = order.indexOf(a);
      const idxB = order.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.localeCompare(b, "tr");
    });
  }, [products]);

  // Collect all unique available colors across current catalog (case-insensitive Turkish deduplication)
  const availableFilterColors = useMemo(() => {
    const byKey = new Map<string, string>();
    products.forEach((p) => {
      getProductAllColors(p).forEach((raw) => {
        const trimmed = raw.trim();
        if (!trimmed) return;
        const key = trimmed.toLocaleLowerCase("tr-TR");
        const existing = byKey.get(key);
        if (!existing) {
          byKey.set(key, trimmed);
        } else if (
          existing === existing.toLocaleUpperCase("tr-TR") &&
          trimmed !== trimmed.toLocaleUpperCase("tr-TR")
        ) {
          byKey.set(key, trimmed);
        }
      });
    });
    return Array.from(byKey.values()).sort((a, b) => a.localeCompare(b, "tr"));
  }, [products]);

  // Trendyol active filter count
  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (selectedCategory !== "vitrin") count++;
    if (selectedSizeFilter !== "all") count++;
    if (selectedColorFilter !== "all") count++;
    if (onlyDiscountFilter) count++;
    if (selectedSort !== "recommended") count++;
    return count;
  }, [selectedCategory, selectedSizeFilter, selectedColorFilter, onlyDiscountFilter, selectedSort]);

  const handleClearAllFilters = () => {
    setSelectedCategory("vitrin");
    setSelectedSizeFilter("all");
    setSelectedColorFilter("all");
    setOnlyDiscountFilter(false);
    setSelectedSort("recommended");
  };

  const filteredProducts = useMemo(() => {
    const hasSearch = searchQuery.trim() !== "";
    let result = products;

    if (hasSearch) {
      const q = searchQuery.toLocaleLowerCase("tr-TR").trim();
      result = result.filter((p) =>
        p.title.toLocaleLowerCase("tr-TR").includes(q) ||
        p.category.toLocaleLowerCase("tr-TR").includes(q) ||
        p.description.toLocaleLowerCase("tr-TR").includes(q) ||
        getProductAllColors(p).some((c) => c.toLocaleLowerCase("tr-TR").includes(q)) ||
        getProductAllSizes(p).some((s) => s.toLocaleLowerCase("tr-TR").includes(q))
      );
      if (onlyDiscountFilter) {
        result = result.filter((p) => p.discountPrice && p.discountPrice < p.price);
      }
    } else if (onlyDiscountFilter || selectedCategory === "indirim") {
      result = result.filter((p) => p.discountPrice && p.discountPrice < p.price);
    } else if (selectedCategory === "vitrin") {
      result = resolveVitrinProducts(products, settings.featuredProductIds);
    } else {
      result = result.filter(
        (p) => p.category.toLocaleLowerCase("tr-TR") === selectedCategory.toLocaleLowerCase("tr-TR")
      );
    }

    if (selectedSizeFilter !== "all") {
      result = result.filter((p) => {
        const sizes = getProductAllSizes(p);
        return sizes.some((s) => s.toLowerCase() === selectedSizeFilter.toLowerCase());
      });
    }

    if (selectedColorFilter !== "all") {
      const targetColor = selectedColorFilter.trim().toLocaleLowerCase("tr-TR");
      result = result.filter((p) => {
        const colors = getProductAllColors(p);
        return colors.some((c) => c.trim().toLocaleLowerCase("tr-TR") === targetColor);
      });
    }

    // Apply Sorting
    if (selectedSort === "price-asc") {
      result = [...result].sort((a, b) => (a.discountPrice || a.price) - (b.discountPrice || b.price));
    } else if (selectedSort === "price-desc") {
      result = [...result].sort((a, b) => (b.discountPrice || b.price) - (a.discountPrice || a.price));
    } else if (selectedSort === "discount-desc") {
      result = [...result].sort((a, b) => {
        const discA = calculateDiscountPercent(a.price, a.discountPrice) || 0;
        const discB = calculateDiscountPercent(b.price, b.discountPrice) || 0;
        return discB - discA;
      });
    } else if (selectedSort === "newest") {
      result = [...result].reverse();
    }

    return result;
  }, [products, settings.featuredProductIds, selectedCategory, selectedSizeFilter, selectedColorFilter, onlyDiscountFilter, searchQuery, selectedSort]);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setSearchQuery(val);
    if (val.trim().length >= 3) {
      logger.trackSearch(val, filteredProducts.length);
    }
  };

  const handleCategorySelect = (catId: string) => {
    setSelectedCategory(catId);
    logger.trackCategoryFilter(catId);
  };

  const scrollToCatalog = (catId = "vitrin") => {
    handleCategorySelect(catId);
    if (typeof window !== "undefined") {
      requestAnimationFrame(() => {
        document.getElementById("koleksiyon")?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  };

  const handleOpenQuickView = (product: StoreProduct) => {
    openProductModal(product.id);
    setActiveImageIndex(0);
    const colors = getProductAllColors(product);
    const initialColor = colors.length > 0 ? colors[0] : "";
    setSelectedColor(initialColor);
    // Explicitly require user to click and pick their size!
    setSelectedSize("");
    logger.trackProductView(product.id, product.title, product.discountPrice || product.price);
  };

  const handleShopierClick = (product: StoreProduct) => {
    const url = product.shopierUrl;
    if (url && isValidShopierUrl(url)) {
      logger.trackShopierRedirect(product.id, url, product.discountPrice || product.price);
      window.open(url, "_blank", "noopener,noreferrer");
    } else {
      window.open("https://www.shopier.com/misbetyy", "_blank", "noopener,noreferrer");
    }
  };

  const handleWhatsAppOrder = (product: StoreProduct, size: string, color: string) => {
    const sizeText = size ? ` (Beden: ${size})` : "";
    const colorText = color ? ` (Renk: ${color})` : "";
    const price = product.discountPrice || product.price;

    logger.trackWhatsAppClick(product.id, {
      productTitle: product.title,
      size,
      color,
      price
    });

    const msg = encodeURIComponent(
      `Merhaba Miss Betyy Butik! 👋\n\nWeb sitenizden "${product.title}"${sizeText}${colorText} ürününüzü inceledim (Fiyat: ${price} ₺). Stok durumu ve sipariş hakkında bilgi alabilir miyim?`
    );

    const cleanNumber = settings.whatsappNumber.replace(/[^0-9]/g, "");
    window.open(`https://wa.me/${cleanNumber}?text=${msg}`, "_blank", "noopener,noreferrer");
  };

  if (!isStoreLoaded) {
    return (
      <div className="min-h-screen bg-white text-stone-900 font-sans pb-20">
        <div className="bg-[#701238] h-9" />
        <div className="bg-[#d82b7d] h-9" />
        <header className="bg-white border-b border-stone-200 sticky top-0 z-40 shadow-xs">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between py-4 sm:py-5 gap-4">
              <div className="shrink-0">
                <span className="font-comfortaa font-bold tracking-tight lowercase text-2xl sm:text-3xl text-stone-900">
                  miss betyy
                </span>
                <div className="text-[10px] sm:text-xs font-bold tracking-[0.35em] text-[#d82b7d] uppercase -mt-0.5 font-sans">
                  B U T İ K
                </div>
              </div>
              <div className="flex-1 max-w-xl mx-6 hidden sm:block">
                <div className="h-10 bg-stone-100 rounded-lg animate-pulse" />
              </div>
              <div className="flex items-center gap-2">
                <div className="h-9 w-24 bg-stone-100 rounded-lg animate-pulse" />
                <div className="h-9 w-24 bg-pink-100 rounded-lg animate-pulse" />
              </div>
            </div>
            <div className="border-t border-stone-200 py-3 flex items-center justify-center gap-4 overflow-hidden">
              {[0, 1, 2, 3, 4].map((idx) => (
                <div key={idx} className="h-4 w-20 bg-stone-100 rounded animate-pulse" />
              ))}
            </div>
          </div>
        </header>
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-5 space-y-6">
          <div className="rounded-xl bg-stone-100 h-64 sm:h-80 animate-pulse" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="rounded-xl bg-stone-100 h-48 sm:h-56 animate-pulse" />
            ))}
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-2">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((idx) => (
              <div key={idx} className="rounded-lg border border-stone-100 overflow-hidden bg-white">
                <div className="aspect-[3/4] bg-stone-100 animate-pulse" />
                <div className="p-3 space-y-2">
                  <div className="h-3.5 bg-stone-100 rounded w-3/4 animate-pulse" />
                  <div className="h-3 bg-stone-100 rounded w-1/2 animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white text-stone-900 font-sans selection:bg-[#d82b7d] selection:text-white pb-20">
      {/* 1. MISS BETYY CAMPAIGN TOP BAR (Deep Brand Pink #701238 - Smooth Infinite Marquee) */}
      {settings.announcement?.enabled && (
        <div className="bg-[#701238] text-white py-2 overflow-hidden border-b border-[#5a0e2d] text-xs sm:text-sm font-semibold tracking-wide marquee-container relative z-50">
          <div className="flex whitespace-nowrap animate-marquee-slow gap-8 items-center">
            {[0, 1].map((blockIdx) => (
              <div key={blockIdx} className="flex items-center gap-8 shrink-0">
                <div className="flex items-center gap-2">
                  {settings.announcement.badge && (
                    <span className="bg-[#d82b7d] text-white text-[10px] font-black uppercase px-2 py-0.5 rounded shadow-xs tracking-wider animate-pulse">
                      {settings.announcement.badge}
                    </span>
                  )}
                  <span>{settings.announcement.text}</span>
                  {settings.announcement.linkText && (
                    settings.announcement.linkUrl && settings.announcement.linkUrl.startsWith("/") ? (
                      <Link
                        href={settings.announcement.linkUrl}
                        className="underline text-pink-200 hover:text-white font-bold ml-1 text-xs transition-colors"
                      >
                        {settings.announcement.linkText} ↗
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => scrollToCatalog("vitrin")}
                        className="underline text-pink-200 hover:text-white font-bold ml-1 text-xs transition-colors cursor-pointer"
                      >
                        {settings.announcement.linkText} ↗
                      </button>
                    )
                  )}
                </div>
                <span className="text-pink-300/60 font-bold">•</span>
                <div className="flex items-center gap-2">
                  <span className="text-pink-100 font-medium">
                    KONYA KARATAY MAĞAZAMIZDA VE TÜM TÜRKİYE'YE HIZLI TESLİMAT
                  </span>
                  <a
                    href="https://wa.me/905320532085"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline text-emerald-300 hover:text-white font-bold ml-1 text-xs transition-colors"
                  >
                    WhatsApp Sipariş ↗
                  </a>
                </div>
                <span className="text-pink-300/60 font-bold">•</span>
                <div className="flex items-center gap-2">
                  {settings.announcement.badge && (
                    <span className="bg-[#d82b7d] text-white text-[10px] font-black uppercase px-2 py-0.5 rounded shadow-xs tracking-wider animate-pulse">
                      {settings.announcement.badge}
                    </span>
                  )}
                  <span>{settings.announcement.text}</span>
                </div>
                <span className="text-pink-300/60 font-bold">•</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. MISS BETYY SCROLLING MARQUEE BAR (Vibrant Brand Pink #d82b7d - Fast Infinite Marquee) */}
      {settings.ticker?.enabled && (
        <div className="bg-[#d82b7d] text-white py-2 overflow-hidden border-b border-[#c2256b] text-xs sm:text-sm font-bold tracking-wider shadow-xs marquee-container relative z-40">
          <div className="flex whitespace-nowrap animate-marquee-left gap-8 items-center">
            {[0, 1].map((blockIdx) => (
              <div key={blockIdx} className="flex items-center gap-8 shrink-0">
                <span className="inline-flex items-center gap-2 px-2">
                  <Sparkles className="w-3.5 h-3.5 text-pink-200 shrink-0" />
                  <span>{settings.ticker.text}</span>
                </span>
                <span className="text-pink-200/70 font-black">•</span>
                <span className="inline-flex items-center gap-2 px-2">
                  <Sparkles className="w-3.5 h-3.5 text-pink-200 shrink-0" />
                  <span>{settings.ticker.text}</span>
                </span>
                <span className="text-pink-200/70 font-black">•</span>
                <span className="inline-flex items-center gap-2 px-2">
                  <Sparkles className="w-3.5 h-3.5 text-pink-200 shrink-0" />
                  <span>{settings.ticker.text}</span>
                </span>
                <span className="text-pink-200/70 font-black">•</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. MAIN HEADER (Clean White Header with Miss Betty Logo Typography, Wide Search & Quick Actions) */}
      <header className="bg-white border-b border-stone-200 sticky top-0 z-40 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between py-4 sm:py-5 gap-4">
            {/* Left: Brand Logo */}
            <div className="shrink-0">
              <a href="/" className="inline-block group">
                <div className={`text-2xl sm:text-3xl transition-transform group-hover:scale-[1.02] ${
                  settings.logoFont === "outfit"
                    ? "font-outfit font-extrabold tracking-wide uppercase text-stone-900"
                    : settings.logoFont === "playfair"
                    ? "font-playfair font-bold tracking-normal text-stone-900"
                    : settings.logoFont === "montserrat"
                    ? "font-montserrat font-black tracking-tight uppercase text-stone-900"
                    : "font-comfortaa font-bold tracking-tight lowercase text-stone-900"
                }`}>
                  {settings.logoFont === "outfit" || settings.logoFont === "montserrat"
                    ? "MISS BETYY"
                    : settings.logoFont === "playfair"
                    ? "Miss Betyy"
                    : "miss betyy"}
                  
                </div>
                <div className="text-[10px] sm:text-xs font-bold tracking-[0.35em] text-[#d82b7d] uppercase -mt-0.5 font-sans">
                  B U T İ K
                </div>
              </a>
            </div>

            {/* Center: Wide Search Box */}
            <div className="flex-1 max-w-xl mx-2 sm:mx-6 hidden sm:block">
              <div className="relative">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={handleSearchChange}
                  placeholder="Aramak istediğin ürünü yaz, kolayca bul!"
                  className="w-full pl-4 pr-12 py-2.5 text-xs sm:text-sm bg-stone-50 hover:bg-stone-100 focus:bg-white border border-stone-300 focus:border-[#d82b7d] rounded-lg outline-none transition-all placeholder:text-stone-400 text-stone-900"
                />
                <button
                  type="button"
                  className="absolute right-1 top-1/2 -translate-y-1/2 bg-[#d82b7d] hover:bg-[#c2256b] text-white p-2 rounded-md transition-colors shadow-xs cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5" />
                </button>
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="absolute right-10 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 p-1"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Right: Quick Action Channels */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              {/* Customer Account Trigger */}
              {isAuthenticated && customer ? (
                <div className="relative">
                  <button
                    onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                    className="flex items-center gap-1.5 bg-pink-50 hover:bg-pink-100 border border-pink-200 text-[#701238] px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer"
                    title="Hesap Menüsü"
                  >
                    <User className="w-3.5 h-3.5 text-[#d82b7d]" />
                    <span className="max-w-[100px] truncate">{customer.fullName.split(" ")[0]}</span>
                    <ChevronDown className="w-3 h-3 text-stone-400" />
                  </button>

                  {/* Dropdown Menu */}
                  {isUserMenuOpen && (
                    <>
                      <div
                        onClick={() => setIsUserMenuOpen(false)}
                        className="fixed inset-0 z-40"
                      />
                      <div className="absolute right-0 mt-1.5 w-56 bg-white rounded-2xl shadow-xl border border-stone-200 p-2 z-50 text-xs animate-in fade-in zoom-in-95 duration-150">
                        <div className="p-2.5 bg-stone-50 rounded-xl mb-1.5 border border-stone-100">
                          <p className="font-bold text-stone-900 truncate">{customer.fullName}</p>
                          <p className="text-[11px] text-stone-500 truncate">{customer.phone || customer.email}</p>
                        </div>

                        <Link
                          href="/siparislerim"
                          onClick={() => setIsUserMenuOpen(false)}
                          className="w-full flex items-center gap-2 px-3 py-2 text-stone-700 hover:bg-stone-50 rounded-lg transition-colors cursor-pointer font-medium"
                        >
                          <Package className="w-4 h-4 text-stone-400" />
                          <span>Hesabım & Siparişlerim</span>
                        </Link>

                        <button
                          onClick={async () => {
                            setIsUserMenuOpen(false);
                            await logout();
                          }}
                          className="w-full flex items-center gap-2 px-3 py-2 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer font-bold mt-1 border-t border-stone-100 pt-2"
                        >
                          <LogOut className="w-4 h-4 text-rose-500" />
                          <span>Güvenli Çıkış Yap</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <button
                  onClick={openAuthModal}
                  className="bg-stone-100 hover:bg-stone-200 text-stone-800 px-2.5 sm:px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                  title="Giriş Yap veya Üye Ol"
                >
                  <User className="w-4 h-4 text-stone-600" />
                  <span className="hidden sm:inline">Giriş Yap / Üye Ol</span>
                </button>
              )}

              <a
                href={`https://wa.me/${settings.whatsappNumber.replace(/[^0-9]/g, '')}?text=Merhaba%20Miss%20Betyy%20Butik!%20Sipari%C5%9F%20vermek%20istiyorum.`}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-[#25D366] hover:bg-[#1EBE5D] text-white px-2.5 sm:px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all shadow-xs"
              >
                <MessageCircle className="w-4 h-4 fill-white" />
                <span className="hidden md:inline">WhatsApp</span>
              </a>

              {/* Dynamic Native Cart Trigger */}
              <button
                onClick={() => setIsCartOpen(true)}
                className="bg-[#d82b7d] hover:bg-[#c2256b] text-white px-3 sm:px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-all shadow-xs relative"
                title="Alışveriş Sepetim"
              >
                <ShoppingBag className="w-4 h-4" />
                <span className="hidden sm:inline">Sepetim</span>
                {totalItems > 0 && (
                  <span className="bg-white text-[#d82b7d] font-black text-[11px] px-1.5 py-0.2 rounded-full shadow-xs">
                    {totalItems}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Mobile Search Box */}
          <div className="pb-3 sm:hidden">
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={handleSearchChange}
                placeholder="Aramak istediğin ürünü yaz..."
                className="w-full pl-3 pr-10 py-2 text-xs bg-stone-50 border border-stone-300 rounded-lg outline-none focus:border-[#d82b7d] text-stone-900"
              />
              <button
                type="button"
                className="absolute right-1 top-1/2 -translate-y-1/2 bg-[#d82b7d] text-white p-1.5 rounded-md"
              >
                <Search className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* 4. MISS BETYY CATEGORY MENU BAR */}
          <nav className="border-t border-stone-200 py-2.5 overflow-x-auto lg:overflow-x-visible no-scrollbar text-xs sm:text-sm font-bold tracking-wider uppercase">
            <div className="flex items-center gap-2 sm:gap-4 lg:gap-x-3 lg:gap-y-1 w-max lg:w-full lg:flex-wrap lg:justify-center mx-auto px-1">
              {categories.map((cat) => {
                const isActive = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    onClick={() => handleCategorySelect(cat.id)}
                    className={`px-3 py-1.5 transition-all whitespace-nowrap cursor-pointer border-b-2 ${
                      isActive
                        ? "border-[#d82b7d] text-[#d82b7d]"
                        : "border-transparent text-stone-700 hover:text-[#d82b7d]"
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </nav>
        </div>
      </header>

      {/* 5. HERO BANNER & SHOWCASE BANNERS */}
      {selectedCategory === "vitrin" && !searchQuery && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-5">
          {/* Main Seasonal Big Banner */}
          <div className="relative rounded-xl overflow-hidden bg-gradient-to-br from-stone-900 via-[#3b0c20] to-stone-900 h-64 sm:h-80 shadow-md">
            {settings.heroBanner?.imageUrl?.trim() && (
              <img
                src={toOptimizedImageUrl(settings.heroBanner.imageUrl)}
                alt={settings.heroBanner?.title || "Yeni Sezon"}
                width={1600}
                height={900}
                fetchPriority="high"
                loading="eager"
                decoding="async"
                className="w-full h-full object-cover object-center opacity-85 hover:scale-102 transition-transform duration-700"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/40 to-transparent p-6 sm:p-12 flex flex-col justify-center text-white">
              <span className="bg-[#d82b7d] text-white text-[11px] font-extrabold uppercase px-3 py-1 rounded w-max tracking-widest mb-3">
                {settings.heroBanner?.badge || "YENİ SEZON KOLEKSİYONU"}
              </span>
              <h1 className="text-2xl sm:text-4xl font-serif font-black tracking-tight text-white max-w-lg leading-tight">
                {settings.heroBanner?.title || "Özel Tasarım Elbiseler & Şık Takımlar"}
              </h1>
              <p className="text-xs sm:text-sm text-stone-200 mt-2 max-w-md line-clamp-2">
                {settings.heroBanner?.subtitle || "Konya Karatay mağazamızdan özenle seçilmiş en yeni modeller ve doğrudan güvenli ödeme fırsatı."}
              </p>
              <div className="flex items-center gap-3 mt-5">
                <button
                  type="button"
                  onClick={() => scrollToCatalog("vitrin")}
                  className="bg-[#d82b7d] hover:bg-[#c2256b] text-white px-5 py-2.5 rounded-lg text-xs font-bold flex items-center gap-2 transition-all shadow-md cursor-pointer"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>Koleksiyonu İncele</span>
                </button>
                <button
                  type="button"
                  onClick={() => scrollToCatalog(settings.heroBanner?.categoryButtonCategory || "Takım")}
                  className="bg-white/20 hover:bg-white/30 backdrop-blur-md text-white px-4 py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer"
                >
                  {settings.heroBanner?.categoryButtonText || "Takımları Gör"}
                </button>
              </div>
            </div>
          </div>

          {/* 3-Column Promo Grid Banners */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
            {settings.showcases?.map((banner) => (
              <div
                key={banner.id}
                onClick={() => handleCategorySelect(banner.category)}
                className="group relative rounded-xl overflow-hidden cursor-pointer shadow-xs border border-stone-200 bg-gradient-to-br from-stone-800 via-stone-900 to-[#3b0c20] h-48 sm:h-56"
              >
                {banner.imageUrl?.trim() && (
                  <img
                    src={toOptimizedImageUrl(banner.imageUrl)}
                    alt={banner.title?.trim() || banner.badge?.trim() || "Vitrin Koleksiyonu"}
                    width={800}
                    height={450}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent p-4 flex flex-col justify-end text-white">
                  <span className="text-[10px] font-extrabold uppercase bg-[#d82b7d] text-white px-2 py-0.5 rounded w-max mb-1">
                    {banner.badge}
                  </span>
                  {banner.title?.trim() && (
                    <h3 className="text-base font-bold text-white group-hover:text-pink-200 transition-colors">
                      {banner.title}
                    </h3>
                  )}
                  <div className="flex items-center gap-1 text-xs font-semibold text-amber-300 mt-1">
                    <span>{banner.actionText}</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 6. MAIN PRODUCT CATALOG GRID (Miss Betyy Style Cards) */}
      <main id="koleksiyon" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 scroll-mt-28">
        {/* 6.1 CATALOG HEADER & TRENDYOL-STYLE ACTION BAR */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-4 border-b border-stone-200">
          <div>
            <h2 className="text-lg sm:text-xl font-bold uppercase tracking-wide text-stone-900">
              {searchQuery.trim()
                ? "Arama Sonuçları"
                : selectedCategory === "vitrin"
                ? "Vitrin Ürünleri"
                : selectedCategory === "indirim"
                ? "İndirimdekiler"
                : selectedCategory}
            </h2>
            <span className="text-xs text-stone-500">
              {selectedCategory === "vitrin" && !searchQuery.trim()
                ? `${filteredProducts.length} seçili vitrin ürünü • Diğer ürünler için yukarıdan kategori seçin`
                : `${filteredProducts.length} ürün listeleniyor`}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Quick Sort Dropdown */}
            <div className="relative flex items-center">
              <select
                value={selectedSort}
                onChange={(e) => setSelectedSort(e.target.value)}
                aria-label="Ürünleri Sırala"
                className="text-xs font-semibold bg-white border border-stone-300 hover:border-stone-400 text-stone-800 py-2 pl-3 pr-8 rounded-lg shadow-2xs outline-none focus:border-[#d82b7d] cursor-pointer appearance-none transition-colors"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ArrowUpDown className="w-3.5 h-3.5 text-stone-500 absolute right-2.5 pointer-events-none" />
            </div>

            {/* Trendyol-Style "Filtrele" Button */}
            <button
              type="button"
              onClick={() => setIsFilterDrawerOpen(true)}
              className="text-xs font-bold bg-white hover:bg-stone-50 border border-stone-300 hover:border-[#d82b7d] text-stone-800 px-3.5 py-2 rounded-lg shadow-2xs flex items-center gap-2 transition-all cursor-pointer group"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-stone-600 group-hover:text-[#d82b7d] transition-colors" />
              <span>Filtrele</span>
              {activeFilterCount > 0 && (
                <span className="min-w-5 h-5 px-1 rounded-full bg-[#d82b7d] text-white text-[10px] font-black flex items-center justify-center animate-pulse">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Active Filter Badges (Trendyol-Style Dismissible Chips) */}
        {activeFilterCount > 0 && (
          <div className="mb-6 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[11px] text-stone-400 font-semibold uppercase tracking-wider">
              Uygulanan Filtreler:
            </span>

            {selectedCategory !== "vitrin" && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-pink-50 border border-pink-200 text-[#d82b7d] rounded-full font-semibold">
                <span>Kategori: {selectedCategory === "indirim" ? "İndirimdekiler" : selectedCategory}</span>
                <button
                  type="button"
                  onClick={() => setSelectedCategory("vitrin")}
                  className="hover:text-pink-900 cursor-pointer"
                  aria-label="Kategori filtresini kaldır"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {selectedSizeFilter !== "all" && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-pink-50 border border-pink-200 text-[#d82b7d] rounded-full font-semibold">
                <span>Beden: {selectedSizeFilter}</span>
                <button
                  type="button"
                  onClick={() => setSelectedSizeFilter("all")}
                  className="hover:text-pink-900 cursor-pointer"
                  aria-label="Beden filtresini kaldır"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {selectedColorFilter !== "all" && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-pink-50 border border-pink-200 text-[#d82b7d] rounded-full font-semibold">
                <span
                  className="w-2.5 h-2.5 rounded-full border border-stone-300"
                  style={{ backgroundColor: getColorSwatch(selectedColorFilter) }}
                />
                <span>Renk: {selectedColorFilter}</span>
                <button
                  type="button"
                  onClick={() => setSelectedColorFilter("all")}
                  className="hover:text-pink-900 cursor-pointer"
                  aria-label="Renk filtresini kaldır"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {onlyDiscountFilter && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-pink-50 border border-pink-200 text-[#d82b7d] rounded-full font-semibold">
                <Sparkles className="w-3 h-3 text-[#d82b7d]" />
                <span>Sadece İndirimdekiler</span>
                <button
                  type="button"
                  onClick={() => setOnlyDiscountFilter(false)}
                  className="hover:text-pink-900 cursor-pointer"
                  aria-label="İndirim filtresini kaldır"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {selectedSort !== "recommended" && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-stone-100 border border-stone-300 text-stone-700 rounded-full font-medium">
                <span>{SORT_OPTIONS.find((s) => s.id === selectedSort)?.label}</span>
                <button
                  type="button"
                  onClick={() => setSelectedSort("recommended")}
                  className="hover:text-stone-950 cursor-pointer"
                  aria-label="Sıralamayı varsayılana döndür"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            <button
              type="button"
              onClick={handleClearAllFilters}
              className="text-stone-500 hover:text-rose-600 font-semibold underline text-[11px] ml-1 cursor-pointer transition-colors"
            >
              Filtreleri Temizle
            </button>
          </div>
        )}

        {/* Product Cards Grid */}
        {filteredProducts.length === 0 ? (
          <div className="text-center py-20 bg-stone-50 rounded-2xl border border-stone-200 p-8">
            <ShoppingBag className="w-12 h-12 mx-auto text-stone-300 mb-3" />
            <h3 className="text-base font-bold text-stone-800">
              {selectedCategory === "vitrin" && !searchQuery.trim()
                ? "Vitrin İçin Henüz Ürün Seçilmedi"
                : "Ürün Bulunamadı"}
            </h3>
            <p className="text-xs text-stone-500 mt-1">
              {selectedCategory === "vitrin" && !searchQuery.trim()
                ? "Koleksiyonları keşfetmek için aşağıdan bir kategori seçebilirsiniz."
                : "Arama veya kategori kriterinize uygun ürün bulunamadı."}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              {configuredCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedSizeFilter("all");
                    setSelectedColorFilter("all");
                    setOnlyDiscountFilter(false);
                    handleCategorySelect(cat);
                  }}
                  className="bg-white hover:bg-pink-50 text-stone-800 hover:text-[#d82b7d] border border-stone-200 hover:border-pink-200 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                >
                  {cat}
                </button>
              ))}
            </div>
            {(selectedCategory !== "vitrin" || searchQuery.trim() !== "") && (
              <button
                type="button"
                onClick={() => {
                  handleClearAllFilters();
                  setSearchQuery("");
                }}
                className="mt-4 bg-[#d82b7d] hover:bg-[#c2256b] text-white px-4 py-2 rounded-lg text-xs font-bold cursor-pointer"
              >
                Vitrine Dön
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">
            {filteredProducts.map((product) => {
              const discountPct = calculateDiscountPercent(product.price, product.discountPrice);
              const cardPrimaryImage = getProductImages(product)[0] || "";

              return (
                <div
                  key={product.id}
                  className="group bg-white rounded-lg border border-stone-200 overflow-hidden shadow-xs hover:shadow-md transition-all duration-300 flex flex-col justify-between"
                >
                  {/* Image Container with Badges */}
                  <div className="relative aspect-[3/4] bg-stone-100 overflow-hidden cursor-pointer">
                    {cardPrimaryImage ? (
                      <img
                        src={toOptimizedImageUrl(cardPrimaryImage)}
                        alt={product.title}
                        width={600}
                        height={800}
                        loading="lazy"
                        decoding="async"
                        className={`w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500 ${
                          product.inStock === false ? "opacity-60 grayscale-[35%]" : ""
                        }`}
                        onClick={() => handleOpenQuickView(product)}
                      />
                    ) : (
                      <div
                        onClick={() => handleOpenQuickView(product)}
                        className="w-full h-full flex flex-col items-center justify-center text-stone-400 bg-stone-100 gap-2 p-4"
                      >
                        <ImageIcon className="w-8 h-8 opacity-50" />
                        <span className="text-[11px] font-medium">Görsel Bekleniyor</span>
                      </div>
                    )}

                    {/* Out of Stock / "KARGO BEDAVA" badge */}
                    <div className="absolute top-2 left-2 z-10 flex flex-col gap-1">
                      {product.inStock === false && (
                        <span className="bg-stone-900/90 text-white text-[10px] sm:text-[11px] font-extrabold uppercase px-2.5 py-1 rounded shadow-xs tracking-wider">
                          TÜKENDİ
                        </span>
                      )}
                      {product.freeShipping === true && product.inStock !== false && (
                        <span className="bg-[#15803d] text-white text-[10px] sm:text-[11px] font-extrabold uppercase px-2.5 py-1 rounded shadow-xs tracking-wider">
                          KARGO BEDAVA
                        </span>
                      )}
                    </div>

                    {/* Quick View Hover Button */}
                    <button
                      onClick={() => handleOpenQuickView(product)}
                      className="absolute inset-x-2 bottom-2 bg-stone-950/85 hover:bg-stone-950 text-white text-xs font-bold py-2 rounded opacity-0 group-hover:opacity-100 transition-all duration-200 flex items-center justify-center gap-1.5 shadow-md"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Hızlı İncele
                    </button>
                  </div>

                  {/* Card Content (Title, Price Group, Actions) */}
                  <div className="p-3 sm:p-4 flex flex-col flex-1 justify-between gap-3">
                    <div>
                      <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest block">
                        {product.category}
                      </span>

                      <h3 
                        onClick={() => handleOpenQuickView(product)}
                        className="text-xs sm:text-sm font-semibold text-stone-900 mt-1 line-clamp-2 cursor-pointer hover:text-[#d82b7d] transition-colors"
                      >
                        {product.title}
                      </h3>
                    </div>

                    {/* Price Group: Left Discount Box + Right Prices */}
                    <div>
                      <div className="flex items-center gap-2 mb-3">
                        {discountPct && (
                          <div className="bg-[#d82b7d] text-white text-xs font-extrabold px-2 py-1 rounded">
                            %{discountPct}
                          </div>
                        )}

                        <div className="flex flex-col">
                          {product.discountPrice ? (
                            <>
                              <span className="text-xs text-stone-400 line-through">
                                {product.price.toLocaleString("tr-TR")},00 TL
                              </span>
                              <span className="text-sm sm:text-base font-extrabold text-[#d82b7d]">
                                {product.discountPrice.toLocaleString("tr-TR")},00 TL
                              </span>
                            </>
                          ) : (
                            <span className="text-sm sm:text-base font-extrabold text-stone-950">
                              {product.price.toLocaleString("tr-TR")},00 TL
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Direct Buttons: Open Product for Size Selection & WhatsApp */}
                      <div className="grid grid-cols-4 gap-1.5">
                        <button
                          onClick={() => handleOpenQuickView(product)}
                          className="col-span-3 bg-[#d82b7d] hover:bg-[#c2256b] text-white py-2 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                          title="Beden Seç ve Sepete Ekle"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span className="truncate">Beden Seç / İncele</span>
                        </button>

                        <button
                          onClick={() => handleWhatsAppOrder(product, product.sizes?.[0] || "", product.colors?.[0] || "")}
                          className="col-span-1 bg-[#25D366] hover:bg-[#1EBE5D] text-white py-2 rounded-lg flex items-center justify-center transition-colors cursor-pointer shadow-xs"
                          title="WhatsApp ile Sor / Sipariş Ver"
                        >
                          <MessageCircle className="w-3.5 h-3.5 fill-white" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* 7. TRUST & QUALITY BADGES (NO Credit Card or Installment claims) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-16">
        <div className="bg-stone-50 rounded-xl border border-stone-200 p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 text-stone-800">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-lg bg-pink-100 flex items-center justify-center text-[#d82b7d] shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs sm:text-sm font-bold text-stone-950">256-Bit SSL Güvenli Ödeme</h4>
              <p className="text-[11px] text-stone-500 mt-0.5">TCMB lisanslı 3D Secure altyapısıyla korunan alışveriş</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-700 shrink-0">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs sm:text-sm font-bold text-stone-950">Aynı Gün Hızlı Kargo</h4>
              <p className="text-[11px] text-stone-500 mt-0.5">Tüm Türkiye'ye özenle hazırlanmış paket teslimatı</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-lg bg-amber-100 flex items-center justify-center text-amber-700 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs sm:text-sm font-bold text-stone-950">%100 Orijinal Ürün</h4>
              <p className="text-[11px] text-stone-500 mt-0.5">Konya Karatay mağazamızdan birebir butik kalitesi</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
              <MessageCircle className="w-5 h-5 fill-emerald-600" />
            </div>
            <div>
              <h4 className="text-xs sm:text-sm font-bold text-stone-950">WhatsApp Canlı Destek</h4>
              <p className="text-[11px] text-stone-500 mt-0.5">Beden, kombin ve sipariş danışmanlığı</p>
            </div>
          </div>
        </div>
      </section>

      {/* 8. PHYSICAL STORE & GOOGLE MAPS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-12">
        <div className="bg-stone-900 text-white rounded-xl p-6 sm:p-8 border border-stone-800">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            <div>
              <span className="text-[#ec95a3] text-xs font-bold uppercase tracking-widest block mb-1">
                Fiziki Butik Mağazamız
              </span>
              <h3 className="text-xl sm:text-2xl font-serif font-bold text-white">
                {settings.name} — Konya Karatay
              </h3>
              <p className="text-xs text-stone-300 mt-2 leading-relaxed">
                {settings.description}
              </p>

              <div className="space-y-2 mt-4 text-xs text-stone-300">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{settings.address}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>{settings.openingHours}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-emerald-400 shrink-0" />
                  <a href={`tel:${settings.phone.replace(/[^0-9]/g, '')}`} className="hover:underline">
                    {settings.phone}
                  </a>
                </div>
              </div>

              <div className="flex items-center gap-3 mt-5">
                {/^https?:\/\//i.test(String(settings.googleMapsUrl || "").trim()) && (
                  <a
                    href={settings.googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-white text-stone-950 px-4 py-2 rounded-lg text-xs font-bold hover:bg-stone-100 transition-colors flex items-center gap-1.5"
                  >
                    <MapPin className="w-3.5 h-3.5 text-rose-600" />
                    <span>Google Haritalar'da Yol Tarifi Al ↗</span>
                  </a>
                )}
              </div>
            </div>

            <div className="bg-stone-800 rounded-lg p-4 border border-stone-700">
              <div className="flex items-center justify-between border-b border-stone-700 pb-2 mb-3">
                <div className="flex items-center gap-1 text-amber-400">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-amber-400" />
                  ))}
                  <span className="font-bold text-white text-xs ml-1">5.0</span>
                  <span className="text-[10px] text-stone-400">(4 Google Yorumu)</span>
                </div>
                <span className="bg-emerald-500/20 text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded">
                  Açık
                </span>
              </div>
              <p className="text-xs text-stone-300 italic">
                "Konya Karatay Sarıyakup'ta şık takımlar, abiyeler ve günlük parçalar için mağazamıza bekleriz."
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 9. QUICK VIEW MODAL */}
      {selectedProduct && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={closeProductModal}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
        >
          <div 
            className="bg-white rounded-xl max-w-2xl w-full overflow-y-auto md:overflow-hidden shadow-2xl border border-stone-200 max-h-[90vh] flex flex-col md:flex-row relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label="Kapat"
              onClick={closeProductModal}
              className="absolute right-3 top-3 z-10 bg-white/90 hover:bg-white text-stone-700 p-2 rounded-full border border-stone-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Left: Multi-Image Carousel & Gallery */}
            {(() => {
              const modalImages = getProductImages(selectedProduct);
              const activeImg = modalImages[activeImageIndex] || modalImages[0] || "";
              return (
                <div className="md:w-1/2 flex flex-col bg-stone-100">
                  <div className="aspect-[3/4] md:aspect-auto md:h-full relative overflow-hidden flex-1 min-h-[240px] sm:min-h-[320px]">
                    {activeImg ? (
                      <img
                        src={toOptimizedImageUrl(activeImg)}
                        alt={selectedProduct.title}
                        width={600}
                        height={800}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover transition-opacity duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-stone-400 bg-stone-100 gap-2 p-6">
                        <ImageIcon className="w-10 h-10 opacity-50" />
                        <span className="text-xs font-medium">Görsel Bekleniyor</span>
                      </div>
                    )}
                    {selectedProduct.freeShipping === true && selectedProduct.inStock !== false && (
                      <span className="absolute top-3 left-3 bg-[#15803d] text-white text-[10px] font-bold px-2 py-0.5 rounded shadow">
                        KARGO BEDAVA
                      </span>
                    )}

                    {/* Navigation Arrows (if > 1 image) */}
                    {modalImages.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveImageIndex((prev) => (prev > 0 ? prev - 1 : modalImages.length - 1));
                          }}
                          className="absolute left-2.5 top-1/2 -translate-y-1/2 bg-white/80 hover:bg-white text-stone-800 p-1.5 rounded-full shadow-md transition-colors cursor-pointer"
                          aria-label="Önceki Görsel"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveImageIndex((prev) => (prev < modalImages.length - 1 ? prev + 1 : 0));
                          }}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 bg-white/80 hover:bg-white text-stone-800 p-1.5 rounded-full shadow-md transition-colors cursor-pointer"
                          aria-label="Sonraki Görsel"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>

                        {/* Image Counter Badge */}
                        <span className="absolute bottom-3 right-3 bg-black/70 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow">
                          {activeImageIndex + 1} / {modalImages.length}
                        </span>
                      </>
                    )}
                  </div>

                  {/* Thumbnail Row */}
                  {modalImages.length > 1 && (
                    <div className="flex items-center gap-1.5 p-2 bg-stone-200/70 overflow-x-auto no-scrollbar">
                      {modalImages.map((thumbUrl, tIdx) => (
                        <button
                          key={tIdx}
                          type="button"
                          onClick={() => setActiveImageIndex(tIdx)}
                          className={`w-12 h-14 rounded-md overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                            activeImageIndex === tIdx
                              ? "border-[#d82b7d] ring-1 ring-[#d82b7d]"
                              : "border-transparent opacity-70 hover:opacity-100"
                          }`}
                        >
                          <img
                            src={toOptimizedImageUrl(thumbUrl)}
                            alt=""
                            width={96}
                            height={112}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="md:w-1/2 p-5 flex flex-col justify-between overflow-y-auto">
              <div>
                <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">
                  {selectedProduct.category}
                </span>

                <h3 className="text-base font-bold text-stone-900 mt-1">
                  {selectedProduct.title}
                </h3>

                <div className="flex items-baseline gap-2 mt-2">
                  {selectedProduct.discountPrice ? (
                    <>
                      <span className="text-lg font-extrabold text-[#d82b7d]">
                        {selectedProduct.discountPrice.toLocaleString("tr-TR")},00 TL
                      </span>
                      <span className="text-xs text-stone-400 line-through">
                        {selectedProduct.price.toLocaleString("tr-TR")},00 TL
                      </span>
                    </>
                  ) : (
                    <span className="text-lg font-extrabold text-stone-950">
                      {selectedProduct.price.toLocaleString("tr-TR")},00 TL
                    </span>
                  )}
                </div>

                <p className="text-xs text-stone-600 mt-3 leading-relaxed">
                  {selectedProduct.description}
                </p>

                {/* Colors Selection First (Driven by Variants) */}
                {(() => {
                  const colors = getProductAllColors(selectedProduct);
                  if (colors.length === 0) return null;
                  return (
                    <div className="mt-3.5">
                      <label className="text-xs font-bold text-stone-800 block mb-1">
                        Renk: <span className="font-semibold text-[#d82b7d]">{selectedColor}</span>
                      </label>
                      <div className="flex flex-wrap gap-1">
                        {colors.map((color) => (
                          <button
                            key={color}
                            onClick={() => {
                              setSelectedColor(color);
                              const sizesForColor = getProductSizesForColor(selectedProduct, color);
                              if (sizesForColor.length > 0) {
                                if (!sizesForColor.includes(selectedSize)) {
                                  setSelectedSize(sizesForColor[0]);
                                }
                              } else {
                                setSelectedSize("");
                              }
                            }}
                            className={`px-2.5 py-1 text-xs rounded-md border font-medium transition-colors cursor-pointer ${
                              selectedColor === color
                                ? "border-[#d82b7d] bg-[#d82b7d] text-white shadow-2xs"
                                : "border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-700"
                            }`}
                          >
                            {color}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* Sizes for Selected Color */}
                {(() => {
                  const sizes = getProductSizesForColor(selectedProduct, selectedColor);
                  const hasColorVariants = Boolean(
                    selectedProduct.colorVariants && selectedProduct.colorVariants.length > 0
                  );
                  const displaySizes = hasColorVariants
                    ? sizes
                    : (sizes.length > 0 ? sizes : (selectedProduct.sizes || []));
                  if (displaySizes.length === 0) return null;
                  return (
                    <div className="mt-3.5">
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-bold text-stone-800">
                          Beden: <span className="font-semibold text-[#d82b7d]">{selectedSize}</span>
                        </label>
                        {selectedColor && sizes.length > 0 && (
                          <span className="text-[10px] text-stone-500 font-medium">
                            {selectedColor} için mevcut
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {displaySizes.map((size) => {
                          const stock = getProductSizeStock(selectedProduct, size, selectedColor);
                          const isOutOfStock = stock !== undefined && stock <= 0;
                          return (
                            <button
                              key={size}
                              onClick={() => setSelectedSize(size)}
                              className={`px-2.5 py-1 text-xs rounded-md border font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
                                selectedSize === size
                                  ? "border-[#d82b7d] bg-[#d82b7d] text-white shadow-2xs"
                                  : isOutOfStock
                                    ? "border-stone-200 bg-stone-100 text-stone-400 line-through"
                                    : "border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-700"
                              }`}
                            >
                              <span>{size}</span>
                              {stock !== undefined && (
                                <span className={`text-[9px] px-1 py-0.2 rounded font-normal ${
                                  selectedSize === size
                                    ? "bg-white/20 text-white"
                                    : stock <= 3 && stock > 0
                                      ? "bg-rose-100 text-rose-700 font-bold"
                                      : "bg-stone-200/70 text-stone-600"
                                }`}>
                                  {stock > 0 ? `${stock} ad.` : "Tükendi"}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {/* Selected Size Stock Note */}
                      {selectedSize && (() => {
                        const stock = getProductSizeStock(selectedProduct, selectedSize, selectedColor);
                        if (stock === undefined) return null;
                        if (stock <= 0) {
                          return (
                            <div className="mt-2 text-[11px] font-semibold text-rose-600 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-lg">
                              ⚠️ Seçilen bedenin stoğu tükenmiştir. WhatsApp üzerinden stok durumu için sorabilirsiniz.
                            </div>
                          );
                        }
                        if (stock <= 3) {
                          return (
                            <div className="mt-2 text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg">
                              ⚡ Bu bedenden son {stock} adet kaldı!
                            </div>
                          );
                        }
                        return (
                          <div className="mt-2 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                            ✓ Stokta mevcut ({stock} adet)
                          </div>
                        );
                      })()}
                    </div>
                  );
                })()}
              </div>

              <div className="space-y-2 pt-4 mt-4 border-t border-stone-100">
                {(() => {
                  const isProductUnavailable = selectedProduct.inStock === false;
                  const availableSizes = getProductSizesForColor(selectedProduct, selectedColor);
                  const hasSizes = availableSizes.length > 0;
                  const isSizeChosen = !hasSizes || (selectedSize && selectedSize.trim() !== "");
                  const currentStock = selectedSize ? getProductSizeStock(selectedProduct, selectedSize, selectedColor) : undefined;
                  const isStockZero = isProductUnavailable || (currentStock !== undefined && currentStock <= 0);

                  return (
                    <>
                      <button
                        onClick={() => {
                          if (isProductUnavailable) {
                            alert("Bu ürün şu anda stokta tükendi.");
                            return;
                          }
                          if (!isSizeChosen) {
                            alert("Lütfen devam etmek için bir beden seçiniz.");
                            return;
                          }
                          if (isStockZero) {
                            alert("Seçtiğiniz bedenin stoğu tükenmiştir.");
                            return;
                          }
                          const chosenSize = selectedSize || "Standart";
                          const chosenColor = selectedColor || selectedProduct.colors?.[0] || "Standart";
                          addItem(selectedProduct, chosenSize, chosenColor, 1);
                          closeProductModal();
                        }}
                        disabled={isProductUnavailable || !isSizeChosen || isStockZero}
                        className={`w-full py-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-2 shadow-xs transition-all ${
                          isStockZero
                            ? "bg-rose-100 text-rose-500 cursor-not-allowed"
                            : !isSizeChosen
                            ? "bg-stone-200 text-stone-500 cursor-not-allowed"
                            : "bg-[#d82b7d] hover:bg-[#c2256b] text-white cursor-pointer"
                        }`}
                      >
                        <ShoppingBag className="w-4 h-4" />
                        <span>
                          {isStockZero
                            ? "Stokta Tükendi"
                            : !isSizeChosen
                            ? "Lütfen Beden Seçiniz"
                            : `Sepete Ekle (${selectedSize})`}
                        </span>
                      </button>

                      <button
                        onClick={() => handleWhatsAppOrder(selectedProduct, selectedSize, selectedColor)}
                        className="w-full bg-[#25D366] hover:bg-[#1EBE5D] text-white py-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-2 shadow-xs"
                      >
                        <MessageCircle className="w-4 h-4 fill-white" />
                        <span>WhatsApp ile Sipariş Ver</span>
                      </button>
                    </>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 9.1 TRENDYOL-STYLE OFF-CANVAS FILTER DRAWER */}
      {isFilterDrawerOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden" role="dialog" aria-modal="true">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity duration-300"
            onClick={() => setIsFilterDrawerOpen(false)}
          />

          {/* Drawer Container (Sliding in from the right like Trendyol) */}
          <div className="fixed inset-y-0 right-0 max-w-md w-full bg-white shadow-2xl flex flex-col z-10 transition-transform duration-300 ease-out transform translate-x-0">
            {/* Drawer Header */}
            <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between bg-stone-50/90">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#d82b7d]" />
                <h3 className="text-base font-bold text-stone-900 tracking-tight">Filtreler</h3>
                {activeFilterCount > 0 && (
                  <span className="bg-[#d82b7d] text-white text-[11px] font-black px-2 py-0.5 rounded-full">
                    {activeFilterCount}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3">
                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAllFilters}
                    className="text-xs font-semibold text-rose-600 hover:text-rose-800 transition-colors cursor-pointer"
                  >
                    Temizle
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsFilterDrawerOpen(false)}
                  className="p-1.5 rounded-full hover:bg-stone-200 text-stone-500 hover:text-stone-800 transition-colors cursor-pointer"
                  aria-label="Filtreleri Kapat"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Drawer Body (Scrollable Sections) */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6 divide-y divide-stone-100 text-sm">
              {/* 1. Kategori Seçimi */}
              <div className="pt-1">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-xs font-bold uppercase text-stone-500 tracking-wider">
                    Kategori
                  </h4>
                  {selectedCategory !== "vitrin" && (
                    <button
                      type="button"
                      onClick={() => setSelectedCategory("vitrin")}
                      className="text-[11px] text-stone-400 hover:text-rose-600 cursor-pointer"
                    >
                      Vitrine Dön
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {categories.map((cat) => {
                    const isSelected = selectedCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategory(cat.id)}
                        className={`text-xs px-3.5 py-2 rounded-lg font-bold transition-all cursor-pointer ${
                          isSelected
                            ? "bg-[#d82b7d] text-white shadow-xs"
                            : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                        }`}
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Beden Seçimi */}
              <div className="pt-4">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-xs font-bold uppercase text-stone-500 tracking-wider">
                    Beden
                  </h4>
                  {selectedSizeFilter !== "all" && (
                    <button
                      type="button"
                      onClick={() => setSelectedSizeFilter("all")}
                      className="text-[11px] text-stone-400 hover:text-rose-600 cursor-pointer"
                    >
                      Sıfırla
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedSizeFilter("all")}
                    className={`text-xs py-2.5 rounded-lg font-bold border transition-all cursor-pointer text-center ${
                      selectedSizeFilter === "all"
                        ? "bg-stone-900 text-white border-stone-900 shadow-xs"
                        : "bg-white text-stone-700 border-stone-200 hover:border-stone-400"
                    }`}
                  >
                    Tümü
                  </button>
                  {availableFilterSizes.map((sz) => {
                    const isSelected = selectedSizeFilter === sz;
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setSelectedSizeFilter(isSelected ? "all" : sz)}
                        className={`text-xs py-2.5 rounded-lg font-bold border transition-all cursor-pointer text-center ${
                          isSelected
                            ? "bg-[#d82b7d] text-white border-[#d82b7d] shadow-xs"
                            : "bg-white text-stone-700 border-stone-200 hover:border-stone-400"
                        }`}
                      >
                        {sz}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Renk Seçimi */}
              <div className="pt-4">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-xs font-bold uppercase text-stone-500 tracking-wider">
                    Renk
                  </h4>
                  {selectedColorFilter !== "all" && (
                    <button
                      type="button"
                      onClick={() => setSelectedColorFilter("all")}
                      className="text-[11px] text-stone-400 hover:text-rose-600 cursor-pointer"
                    >
                      Sıfırla
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedColorFilter("all")}
                    className={`text-xs p-2.5 rounded-lg font-semibold border flex items-center gap-2.5 transition-all cursor-pointer ${
                      selectedColorFilter === "all"
                        ? "bg-stone-900 text-white border-stone-900 shadow-xs"
                        : "bg-white text-stone-700 border-stone-200 hover:border-stone-400"
                    }`}
                  >
                    <span className="w-3.5 h-3.5 rounded-full border border-stone-300 bg-linear-to-r from-stone-200 via-stone-400 to-stone-800" />
                    <span>Tüm Renkler</span>
                  </button>
                  {availableFilterColors.map((col) => {
                    const isSelected =
                      selectedColorFilter !== "all" &&
                      selectedColorFilter.toLocaleLowerCase("tr-TR") === col.toLocaleLowerCase("tr-TR");
                    const swatch = getColorSwatch(col);
                    return (
                      <button
                        key={col}
                        type="button"
                        onClick={() => setSelectedColorFilter(isSelected ? "all" : col)}
                        className={`text-xs p-2.5 rounded-lg font-semibold border flex items-center gap-2.5 transition-all cursor-pointer ${
                          isSelected
                            ? "bg-[#d82b7d] text-white border-[#d82b7d] shadow-xs"
                            : "bg-white text-stone-700 border-stone-200 hover:border-stone-400"
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-stone-300 shrink-0"
                          style={{ backgroundColor: swatch }}
                        />
                        <span className="truncate">{col}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4. Sıralama Seçenekleri */}
              <div className="pt-4">
                <h4 className="text-xs font-bold uppercase text-stone-500 tracking-wider mb-3">
                  Sıralama Seçeneği
                </h4>
                <div className="space-y-1.5">
                  {SORT_OPTIONS.map((opt) => {
                    const isSelected = selectedSort === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSelectedSort(opt.id)}
                        className={`w-full text-xs p-3 rounded-xl font-medium flex items-center justify-between transition-all cursor-pointer ${
                          isSelected
                            ? "bg-pink-50 text-[#d82b7d] font-bold border border-pink-200"
                            : "text-stone-700 hover:bg-stone-50 border border-transparent"
                        }`}
                      >
                        <span>{opt.label}</span>
                        {isSelected && <Check className="w-4 h-4 text-[#d82b7d]" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 5. Özel Fırsatlar */}
              <div className="pt-4 pb-2">
                <h4 className="text-xs font-bold uppercase text-stone-500 tracking-wider mb-3">
                  Özel Fırsatlar
                </h4>
                <label className="flex items-center justify-between p-3 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 transition-colors cursor-pointer">
                  <div className="flex items-center gap-2.5">
                    <Sparkles className="w-4 h-4 text-[#d82b7d]" />
                    <div>
                      <span className="text-xs font-bold text-stone-900 block">
                        Sadece İndirimli Ürünler
                      </span>
                      <span className="text-[11px] text-stone-500 block">
                        Özel fiyatlı fırsat ürünlerini filtrele
                      </span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={onlyDiscountFilter}
                    onChange={(e) => setOnlyDiscountFilter(e.target.checked)}
                    className="w-4 h-4 accent-[#d82b7d] rounded border-stone-300 focus:ring-[#d82b7d] cursor-pointer"
                  />
                </label>
              </div>
            </div>

            {/* Drawer Sticky Footer */}
            <div className="p-4 border-t border-stone-200 bg-white flex items-center gap-3">
              <button
                type="button"
                onClick={handleClearAllFilters}
                className="w-1/3 py-3 border border-stone-300 hover:bg-stone-100 text-stone-700 rounded-xl text-xs font-bold transition-all cursor-pointer"
              >
                Temizle
              </button>
              <button
                type="button"
                onClick={() => setIsFilterDrawerOpen(false)}
                className="w-2/3 py-3 bg-[#d82b7d] hover:bg-[#c2256b] text-white rounded-xl text-xs font-bold transition-all shadow-md cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span>Ürünleri Gör ({filteredProducts.length})</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 10. FOOTER WITH PAYTR COMPLIANCE, LEGAL AGREEMENTS & 11HOPEM SIGNATURE */}
      <footer className="mt-20 border-t border-stone-200 bg-white pt-16 pb-12 text-stone-600 font-sans">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Main 4-Column Footer Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 pb-12 border-b border-stone-200">
            {/* Col 1: Brand & Contact Info */}
            <div className="space-y-4">
              <div className="flex items-center gap-1.5 text-xl font-black tracking-tight text-stone-900">
                <span className="text-[#d82b7d]">miss betyy</span>
                <span className="text-[10px] bg-pink-100 text-[#d82b7d] font-bold px-1.5 py-0.5 rounded">BUTİK</span>
              </div>
              <p className="text-xs text-stone-500 leading-relaxed">
                Konya Karatay Sarıyakup&apos;ta özel tasarım elbiseler, şık ikili ve üçlü takımlar, ipek kupra gömlekler.
                Zarafet ve kalitenin güvenilir adresi.
              </p>
              <div className="text-xs text-stone-600 space-y-2 pt-1">
                <p className="flex items-start gap-2">
                  <MapPin className="w-3.5 h-3.5 text-[#d82b7d] shrink-0 mt-0.5" />
                  <span>{settings.address} (Resmi: Musalla Bağları Mah. Hayrakoşan Sk. No: 31/1 Selçuklu / KONYA)</span>
                </p>
                <p className="text-[11px] text-stone-500 pl-5">
                  Resmi Unvan: Fatih Özkulu • Selçuk VD / VKN: 7010302920
                </p>
                <p className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <a href={`tel:${settings.phone.replace(/[^0-9]/g, "")}`} className="hover:text-emerald-700 font-semibold">
                    {settings.phone}
                  </a>
                </p>
                <p className="flex items-center gap-2">
                  <Instagram className="w-3.5 h-3.5 text-pink-600 shrink-0" />
                  {(() => {
                    const cleanHandle = String(settings.instagramHandle || "").replace(/[^a-zA-Z0-9._]/g, "");
                    return (
                      <a
                        href={`https://instagram.com/${cleanHandle}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-pink-600"
                      >
                        @{cleanHandle}
                      </a>
                    );
                  })()}
                </p>
              </div>
            </div>

            {/* Col 2: Categories & Quick Links */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-900">Koleksiyonlar</h3>
              <ul className="text-xs text-stone-600 space-y-2">
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToCatalog("vitrin")}
                    className="hover:text-[#d82b7d] transition-colors cursor-pointer text-left"
                  >
                    Vitrin
                  </button>
                </li>
                {configuredCategories.map((cat) => (
                  <li key={cat}>
                    <button
                      type="button"
                      onClick={() => scrollToCatalog(cat)}
                      className="hover:text-[#d82b7d] transition-colors cursor-pointer text-left"
                    >
                      {cat}
                    </button>
                  </li>
                ))}
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToCatalog("indirim")}
                    className="text-[#d82b7d] font-bold hover:underline cursor-pointer text-left flex items-center gap-1"
                  >
                    <span>Fırsat & İndirimler</span>
                    <span className="text-[10px] bg-pink-100 px-1 rounded">-%</span>
                  </button>
                </li>
              </ul>
            </div>

            {/* Col 3: Legal Agreements & Policies (Mandatory for PayTR) */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-900">Yasal & Sözleşmeler</h3>
              <ul className="text-xs text-stone-600 space-y-2">
                <li>
                  <Link href="/sozlesmeler/mesafeli-satis-sozlesmesi" className="hover:text-[#d82b7d] transition-colors">
                    Mesafeli Satış Sözleşmesi
                  </Link>
                </li>
                <li>
                  <Link href="/sozlesmeler/on-bilgilendirme-formu" className="hover:text-[#d82b7d] transition-colors">
                    Ön Bilgilendirme Formu
                  </Link>
                </li>
                <li>
                  <Link href="/sozlesmeler/iade-ve-iptal-kosullari" className="hover:text-[#d82b7d] transition-colors">
                    İptal ve İade Koşulları
                  </Link>
                </li>
                <li>
                  <Link href="/sozlesmeler/gizlilik-ve-guvenlik-politikasi" className="hover:text-[#d82b7d] transition-colors">
                    Gizlilik ve Güvenlik Politikası
                  </Link>
                </li>
                <li>
                  <Link href="/sozlesmeler/kvkk-ve-cerez-politikasi" className="hover:text-[#d82b7d] transition-colors">
                    KVKK ve Çerez Politikası
                  </Link>
                </li>
              </ul>
            </div>

            {/* Col 4: Corporate & PayTR Safe Payment Badges */}
            <div className="space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-900">Kurumsal & Güvenlik</h3>
              <ul className="text-xs text-stone-600 space-y-1.5">
                <li>
                  <Link href="/hakkimizda" className="hover:text-[#d82b7d] transition-colors font-medium">
                    Hakkımızda
                  </Link>
                </li>
                <li>
                  <Link href="/iletisim" className="hover:text-[#d82b7d] transition-colors font-medium">
                    İletişim ve Ticari Künye
                  </Link>
                </li>
                <li>
                  <Link
                    href="/yonetici-masasi-mb2026"
                    prefetch={false}
                    className="hover:text-[#d82b7d] transition-colors font-medium inline-flex items-center gap-1.5 text-stone-500"
                  >
                    <Lock className="w-3 h-3" />
                    <span>Yönetim Paneli</span>
                  </Link>
                </li>
              </ul>

              {/* PayTR Safe Payment Badge Box */}
              <div className="bg-stone-50 border border-stone-200/90 rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-black text-stone-900 text-xs tracking-tight">
                    <span className="text-[#0f2b5b]">PayTR</span>
                    <span className="text-[10px] font-bold text-stone-500">ile güvenli öde</span>
                  </div>
                  <span className="text-[9px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.5 rounded">3D SECURE</span>
                </div>

                <div className="flex items-center gap-1.5">
                  {/* Visa Badge */}
                  <span className="px-2 py-1 bg-white border border-stone-200 rounded text-[10px] font-black italic tracking-wider text-blue-900 shadow-2xs">
                    VISA
                  </span>
                  {/* Mastercard Badge */}
                  <span className="px-2 py-1 bg-white border border-stone-200 rounded text-[10px] font-black text-amber-700 shadow-2xs flex items-center gap-0.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block opacity-90 -mr-1" />
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block opacity-90" />
                  </span>
                  {/* Troy Badge */}
                  <span className="px-2 py-1 bg-white border border-stone-200 rounded text-[10px] font-black text-teal-800 shadow-2xs">
                    TROY
                  </span>
                  {/* SSL Badge */}
                  <span className="px-2 py-1 bg-white border border-stone-200 rounded text-[10px] font-bold text-stone-700 shadow-2xs flex items-center gap-1">
                    <Lock className="w-2.5 h-2.5 text-emerald-600" />
                    <span>256-BIT</span>
                  </span>
                </div>

                <p className="text-[10px] text-stone-500 leading-tight">
                  Tüm ödemeleriniz TCMB lisanslı <strong>PayTR</strong> Sanal POS güvencesiyle 256-bit SSL şifrelemeli olarak korunur.
                </p>
              </div>
            </div>
          </div>

          {/* Bottom Bar: Copyright & 11Hopem Signature */}
          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-stone-500">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3">
              <p className="text-center sm:text-left">
                © {new Date().getFullYear()} <span className="font-semibold text-stone-700">{settings.name}</span>. Tüm hakları saklıdır.
              </p>
              <span className="text-stone-300">•</span>
              <Link
                href="/sozlesmeler/mesafeli-satis-sozlesmesi"
                className="hover:text-[#d82b7d] transition-colors"
              >
                Sözleşmeler
              </Link>
              <span className="text-stone-300">•</span>
              <Link
                href="/yonetici-masasi-mb2026"
                prefetch={false}
                className="hover:text-[#d82b7d] transition-colors inline-flex items-center gap-1"
              >
                <Lock className="w-3 h-3" />
                <span>Yönetim Paneli</span>
              </Link>
            </div>

            {/* 11Hopem signature */}
            <a href="https://11hopem.com" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-[.35em] text-xs text-stone-500">
              Created by <HopemLogo />
            </a>
          </div>
        </div>
      </footer>

      {/* Persistent Native Cart Drawer */}
      <CartDrawer
        boutiqueSlug="misbetyy"
        whatsappNumber={settings.whatsappNumber}
        boutiqueName="Miss Betyy Butik"
      />
    </div>
  );
}
