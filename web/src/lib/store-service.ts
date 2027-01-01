/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import type { Boutique, Product, ColorVariant, CouponConfig, ReturnAgreementConfig } from "../types/index.ts";
export type { ColorVariant, CouponConfig, ReturnAgreementConfig };

export interface AnnouncementBarConfig {
  enabled: boolean;
  text: string;
  badge?: string;
  linkText?: string;
  linkUrl?: string;
}

export interface MarqueeTickerConfig {
  enabled: boolean;
  text: string;
}

export interface ShowcaseBanner {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  imageUrl: string;
  category: string;
  actionText: string;
}

export interface HeroBannerConfig {
  imageUrl: string;
  badge: string;
  title: string;
  subtitle: string;
  shopierLinkText?: string;
  shopierLinkUrl?: string;
  categoryButtonText?: string;
  categoryButtonCategory?: string;
}

export type LogoFontOption = "comfortaa" | "outfit" | "playfair" | "montserrat";

export const DEFAULT_PRODUCT_CATEGORIES: string[] = [
  "Elbise",
  "Takım",
  "Gömlek & Tunik",
  "Dış Giyim",
  "Büyük Beden",
  "İç Giyim",
  "Çocuk Giyim",
];

export interface SizePresetConfig {
  label: string;
  sizes: string[];
}

export const MAX_SIZE_PRESETS = 30;
export const MAX_PRESET_SIZES = 25;
export const MAX_COMMON_PRESETS = 50;

export const DEFAULT_SIZE_PRESETS: SizePresetConfig[] = [
  { label: "1 - 2 - 3 - 4 - 5 Seri", sizes: ["1", "2", "3", "4", "5"] },
  { label: "1 - 2 Numara", sizes: ["1", "2"] },
  { label: "36 - 42 Seri", sizes: ["36", "38", "40", "42"] },
  { label: "36 - 44 Seri", sizes: ["36", "38", "40", "42", "44"] },
  { label: "40 - 48 Seri (Büyük Beden)", sizes: ["40", "42", "44", "46", "48"] },
  { label: "52 - 54 - 56 - 58 - 60 (Büyük Beden)", sizes: ["52", "54", "56", "58", "60"] },
  { label: "XS - S - M - L - XL", sizes: ["XS", "S", "M", "L", "XL"] },
  { label: "2XL - 3XL - 4XL - 5XL", sizes: ["2XL", "3XL", "4XL", "5XL"] },
  { label: "Standart", sizes: ["Standart"] },
  { label: "Büyük Beden (44-50)", sizes: ["44", "46", "48", "50"] },
];

export function sanitizePresetToken(raw: unknown, maxLength = 30): string {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

export function normalizePresetTokens(
  raw: unknown,
  fallback: readonly string[],
  maxItems = MAX_COMMON_PRESETS,
  maxLength = 30
): string[] {
  if (!Array.isArray(raw)) return [...fallback];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of raw) {
    const clean = sanitizePresetToken(item, maxLength);
    if (!clean) continue;
    const key = clean.toLocaleLowerCase("tr-TR");
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
    if (result.length >= maxItems) break;
  }
  return result.length > 0 ? result : [...fallback];
}

export function normalizeSizePresets(raw?: unknown): SizePresetConfig[] {
  if (!Array.isArray(raw)) return DEFAULT_SIZE_PRESETS.map((p) => ({ label: p.label, sizes: [...p.sizes] }));
  const seenLabels = new Set<string>();
  const result: SizePresetConfig[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const candidate = item as { label?: unknown; sizes?: unknown };
    const label = sanitizePresetToken(candidate.label, 50);
    if (!label) continue;
    const key = label.toLocaleLowerCase("tr-TR");
    if (seenLabels.has(key)) continue;
    const sizes = normalizePresetTokens(candidate.sizes, [], MAX_PRESET_SIZES, 24);
    if (sizes.length === 0) continue;
    seenLabels.add(key);
    result.push({ label, sizes });
    if (result.length >= MAX_SIZE_PRESETS) break;
  }
  return result.length > 0
    ? result
    : DEFAULT_SIZE_PRESETS.map((p) => ({ label: p.label, sizes: [...p.sizes] }));
}

export const MAX_PRODUCT_CATEGORIES = 20;
export const MAX_CATEGORY_NAME_LENGTH = 40;
export const MAX_SHOWCASE_PRODUCTS = 60;

const RESERVED_CATEGORY_IDS = new Set([
  "all",
  "vitrin",
  "indirim",
  "tümü",
  "tüm ürünler",
  "indirimdekiler",
]);

export function normalizeFeaturedProductIds(raw?: unknown): string[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const clean = item.trim().slice(0, 100);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    result.push(clean);
    if (result.length >= MAX_SHOWCASE_PRODUCTS) break;
  }
  return result;
}

export function resolveVitrinProducts(
  products: StoreProduct[],
  featuredProductIds?: string[]
): StoreProduct[] {
  if (Array.isArray(featuredProductIds)) {
    const byId = new Map(products.map((p) => [p.id, p]));
    const selected: StoreProduct[] = [];
    for (const id of featuredProductIds) {
      const match = byId.get(id);
      if (match) selected.push(match);
    }
    return selected;
  }
  const marked = products.filter((p) => p.isFeatured === true);
  if (marked.length > 0) return marked;
  return products.slice(0, 8);
}

export function sanitizeCategoryName(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_CATEGORY_NAME_LENGTH);
}

export function isReservedCategoryName(name: string): boolean {
  return RESERVED_CATEGORY_IDS.has(name.toLocaleLowerCase("tr-TR"));
}

export function normalizeProductCategories(raw?: unknown): string[] {
  if (!Array.isArray(raw)) return [...DEFAULT_PRODUCT_CATEGORIES];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of raw) {
    const clean = sanitizeCategoryName(item);
    if (!clean || isReservedCategoryName(clean)) continue;
    const key = clean.toLocaleLowerCase("tr-TR");
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
    if (result.length >= MAX_PRODUCT_CATEGORIES) break;
  }
  return result.length > 0 ? result : [...DEFAULT_PRODUCT_CATEGORIES];
}

export interface BoutiqueSettings extends Boutique {
  phone: string;
  announcement: AnnouncementBarConfig;
  ticker: MarqueeTickerConfig;
  heroBanner?: HeroBannerConfig;
  showcases: ShowcaseBanner[];
  featuredProductIds?: string[];
  categories?: string[];
  sizePresets?: SizePresetConfig[];
  commonSizes?: string[];
  commonColors?: string[];
  freeShippingThreshold: number;
  shippingFee: number;
  logoFont?: LogoFontOption;
  coupons?: CouponConfig[];
  returnAgreement?: ReturnAgreementConfig;
}

export type StoreProduct = Product & {
  shopierUrl?: string;
  discountPrice?: number;
  images?: string[];
  colorVariants?: ColorVariant[];
};

export const DEFAULT_BOUTIQUE_SETTINGS: BoutiqueSettings = {
  id: "b_misbetyy",
  name: "Miss Betyy Butik",
  logoFont: "comfortaa",
  slug: "misbetyy",
  tagline: "Konya Karatay'ın En Özel Kadın Giyim & Butik Koleksiyonları",
  description: "Sarıyakup, Karaman Caddesi'ndeki mağazamızda kabartma çiçekli elbiseler, ipek kupra gömlekler, şık takımlar ve spor kombinleri sizlerle buluşturuyoruz.",
  phone: "0532 053 20 85",
  whatsappNumber: "+905320532085",
  instagramHandle: "misbetyy",
  themePreset: "luxury",
  address: "Sarıyakup Mah. Karaman Cad. No: 42, 42020 Karatay/Konya",
  city: "Konya",
  rating: 5.0,
  reviewCount: 4,
  openingHours: "Açık · Kapanış saati: 20:00",
  paymentMethods: ["256-Bit SSL 3D Secure Ödeme", "WhatsApp Canlı Sipariş"],
  googleMapsUrl: "https://www.google.com/maps/search/?api=1&query=Misbetyy+butik+Sarıyakup+Karaman+Cd+Karatay+Konya",
  freeShippingThreshold: 1500,
  shippingFee: 125,
  categories: [...DEFAULT_PRODUCT_CATEGORIES],
  sizePresets: DEFAULT_SIZE_PRESETS.map((p) => ({ label: p.label, sizes: [...p.sizes] })),
  commonSizes: [
    "1", "2", "3", "4", "5", "1-2", "3-4",
    "36", "38", "40", "42", "44", "46", "48", "50", "52", "54", "56", "58", "60",
    "XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL",
    "Standart", "Standart (36-42)", "Geniş Kalıp"
  ],
  commonColors: [
    "Siyah", "Beyaz", "Ekru", "Ekru / Bej", "Pudra", "Bej", "Pembe",
    "Haki", "Taş", "Vizon", "Krem", "Bordo", "Zümrüt Yeşili", "Lacivert", "Gri Melanj"
  ],
  coupons: [
    {
      code: "BETTY10",
      type: "percent",
      value: 10,
      minOrderAmount: 0,
      active: true,
      description: "Tüm ürünlerde %10 sepet indirimi"
    },
    {
      code: "ILKSIPARIS",
      type: "fixed",
      value: 100,
      minOrderAmount: 500,
      active: true,
      firstOrderOnly: true,
      description: "500 ₺ ve üzeri ilk siparişlerde 100 ₺ indirim"
    }
  ],
  returnAgreement: {
    carrierName: "Aras Kargo",
    // Set in the admin settings or RETURN_AGREEMENT_CODE; no carrier agreement code ships in source.
    agreementCode: "",
    policyDays: 14
  },
  announcement: {
    enabled: true,
    text: "TÜM TÜRKİYE'YE AYNI GÜN HIZLI KARGO • 1.500 TL VE ÜZERİ TÜM SİPARİŞLERDE KARGO BEDAVA!",
    badge: "FIRSAT",
    linkText: "Koleksiyonu İncele",
    linkUrl: "#koleksiyon"
  },
  ticker: {
    enabled: true,
    text: "✨ %50'YE VARAN SEZON İNDİRİMLERİ • YENİ SEZON TAKIM & ELBİSE KOLEKSİYONU • 3D SECURE GÜVENLİ ÖDEME • MISS BETYY BUTİK KONYA KARATAY ✨"
  },
  heroBanner: {
    imageUrl: "/products/003-kabartma-cicek-desenli-elbise.jpg",
    badge: "YENİ SEZON KOLEKSİYONU",
    title: "Özel Tasarım Elbiseler & Şık Takımlar",
    subtitle: "Konya Karatay mağazamızdan özenle seçilmiş en yeni modeller ve doğrudan güvenli ödeme ayrıcalığı.",
    shopierLinkText: "Koleksiyonu İncele",
    shopierLinkUrl: "#koleksiyon",
    categoryButtonText: "Takımları Gör",
    categoryButtonCategory: "Takım"
  },
  showcases: [
    {
      id: "sc-1",
      title: "Özel Tasarım Elbiseler",
      subtitle: "Kabartma çiçek dokulu, ipek saten kumaş zarafeti",
      badge: "YENİ SEZON",
      imageUrl: "/products/003-kabartma-cicek-desenli-elbise.jpg",
      category: "Elbise",
      actionText: "Elbiseleri İncele"
    },
    {
      id: "sc-2",
      title: "Lüks İkili & Üçlü Takımlar",
      subtitle: "Kemer detaylı ve taş işlemeli özel davet kombinleri",
      badge: "ÇOK SATAN",
      imageUrl: "/products/uclu-takim.jpg",
      category: "Takım",
      actionText: "Takımları Keşfet"
    },
    {
      id: "sc-3",
      title: "İpek Kupra Gömlek & Tunik",
      subtitle: "Transparan şifon dokunuşlu modern silüetler",
      badge: "ÖZEL SERİ",
      imageUrl: "/products/002-ipek-kupra-gomlek.jpg",
      category: "Gömlek & Tunik",
      actionText: "Koleksiyonu Gör"
    }
  ]
};

export const DEFAULT_STORE_PRODUCTS: StoreProduct[] = [
  {
    id: "mb-01",
    boutiqueId: "b_misbetyy",
    title: "Üçlü Takım",
    slug: "uclu-takim",
    description: "Özel gün ve davetler için tasarlanmış, dökümlü ve kaliteli kumaş işçiliğine sahip lüks üçlü kombin takım.",
    price: 4500,
    discountPrice: 4000,
    category: "Takım",
    sizes: ["36", "38", "40", "42", "44"],
    colors: ["Siyah", "Taş", "Haki"],
    colorVariants: [
      { color: "Siyah", sizes: ["36", "38"] },
      { color: "Taş", sizes: ["40", "42"] },
      { color: "Haki", sizes: ["38", "40", "44"] }
    ],
    imageUrl: "/products/uclu-takim.jpg",
    images: [
      "/products/uclu-takim.jpg",
      "/products/007-kemer-detayli-takim.jpg",
      "/products/tas-islemeli-pantolonlu-takim.jpg"
    ],
    inStock: true,
    isFeatured: true,
    shopierUrl: "https://www.shopier.com/misbetyy/49577981"
  },
  {
    id: "mb-02",
    boutiqueId: "b_misbetyy",
    title: "007 Kemer Detaylı Takım",
    slug: "007-kemer-detayli-takim",
    description: "Şık kemer aksesuarı, üst gömlek uzunluğu 85 cm olan modern kesim pantolonlu kombin takım.",
    price: 4200,
    discountPrice: 3800,
    category: "Takım",
    sizes: ["Standart (36-42)", "Geniş Kalıp"],
    colors: ["Vizon", "Antrasit", "Lacivert"],
    colorVariants: [
      { color: "Vizon", sizes: ["Standart (36-42)"] },
      { color: "Antrasit", sizes: ["Standart (36-42)", "Geniş Kalıp"] },
      { color: "Lacivert", sizes: ["Geniş Kalıp"] }
    ],
    imageUrl: "/products/007-kemer-detayli-takim.jpg",
    images: [
      "/products/007-kemer-detayli-takim.jpg",
      "/products/uclu-takim.jpg"
    ],
    inStock: true,
    isFeatured: true,
    shopierUrl: "https://www.shopier.com/misbetyy/49405055"
  },
  {
    id: "mb-03",
    boutiqueId: "b_misbetyy",
    title: "003 Kabartma Çiçek Desenli Elbise",
    slug: "003-kabartma-cicek-desenli-elbise",
    description: "Kabartmalı çiçek desenli dokulu kumaşıyla dikkat çeken bu gömlek yaka elbise, belde ayarlanabilir. Tam kalıptır, astarlıdır.",
    price: 3600,
    discountPrice: 3200,
    category: "Elbise",
    sizes: ["36", "38", "40", "42"],
    colors: ["Ekru / Bej", "Pudra", "Siyah"],
    colorVariants: [
      { color: "Ekru / Bej", sizes: ["36", "38"] },
      { color: "Pudra", sizes: ["38", "40"] },
      { color: "Siyah", sizes: ["40", "42"] }
    ],
    imageUrl: "/products/003-kabartma-cicek-desenli-elbise.jpg",
    images: [
      "/products/003-kabartma-cicek-desenli-elbise.jpg",
      "/products/005-ozel-seri-elbise.jpg",
      "/products/gupurlu-elbise.jpg"
    ],
    inStock: true,
    isFeatured: true,
    shopierUrl: "https://www.shopier.com/misbetyy/49407822"
  },
  {
    id: "mb-04",
    boutiqueId: "b_misbetyy",
    title: "Etekli Takım",
    slug: "etekli-takim",
    description: "Zarif silüetli etek ve uyumlu üst parça ile davetlerin ve özel buluşmaların vazgeçilmez tasarımı.",
    price: 3500,
    discountPrice: 3200,
    category: "Takım",
    sizes: ["38", "40", "42", "44"],
    colors: ["Krem", "Haki", "Siyah"],
    colorVariants: [
      { color: "Krem", sizes: ["38", "40"] },
      { color: "Haki", sizes: ["40", "42"] },
      { color: "Siyah", sizes: ["42", "44"] }
    ],
    imageUrl: "/products/etekli-takim.jpg",
    images: [
      "/products/etekli-takim.jpg",
      "/products/tas-islemeli-pantolonlu-takim.jpg"
    ],
    inStock: true,
    isFeatured: false,
    shopierUrl: "https://www.shopier.com/misbetyy/49402519"
  },
  {
    id: "mb-05",
    boutiqueId: "b_misbetyy",
    title: "005 Özel Seri Elbise",
    slug: "005-ozel-seri-elbise",
    description: "Akıcı kumaş yapısı, dökümlü boy kesimi ve modern detaylarıyla zarafeti ön plana çıkaran özel tasarım elbise.",
    price: 3400,
    discountPrice: 3000,
    category: "Elbise",
    sizes: ["36", "38", "40", "42", "44"],
    colors: ["Zümrüt Yeşili", "Bordo", "Siyah"],
    colorVariants: [
      { color: "Zümrüt Yeşili", sizes: ["36", "38"] },
      { color: "Bordo", sizes: ["38", "40", "42"] },
      { color: "Siyah", sizes: ["40", "42", "44"] }
    ],
    imageUrl: "/products/005-ozel-seri-elbise.jpg",
    images: [
      "/products/005-ozel-seri-elbise.jpg",
      "/products/003-kabartma-cicek-desenli-elbise.jpg"
    ],
    inStock: true,
    isFeatured: true,
    shopierUrl: "https://www.shopier.com/misbetyy/49425670"
  },
  {
    id: "mb-06",
    boutiqueId: "b_misbetyy",
    title: "006 Spor İkili Takım",
    slug: "006-spor-ikili-takim",
    description: "Günlük şıklık ve konforu bir arada sunan, kaliteli kumaş dokusuyla formunu koruyan ikili spor takım.",
    price: 3100,
    discountPrice: 2750,
    category: "Takım",
    sizes: ["S", "M", "L", "XL"],
    colors: ["Taş", "Gri Melanj", "Siyah"],
    colorVariants: [
      { color: "Taş", sizes: ["S", "M"] },
      { color: "Gri Melanj", sizes: ["M", "L"] },
      { color: "Siyah", sizes: ["L", "XL"] }
    ],
    imageUrl: "/products/006-spor-ikili-takim.jpg",
    images: [
      "/products/006-spor-ikili-takim.jpg",
      "/products/001-spor-ikili-takim.jpg"
    ],
    inStock: true,
    isFeatured: true,
    shopierUrl: "https://www.shopier.com/misbetyy/49402883"
  },
  {
    id: "mb-07",
    boutiqueId: "b_misbetyy",
    title: "Taş İşlemeli Pantolonlu Takım",
    slug: "tas-islemeli-pantolonlu-takim",
    description: "Zarif taş işleme detaylı üst ve dökümlü pantolonuyla hem şık hem asil bir duruş sergileyen takım.",
    price: 2900,
    discountPrice: 2600,
    category: "Takım",
    sizes: ["38", "40", "42", "44"],
    colors: ["Ekru", "Siyah"],
    imageUrl: "/products/tas-islemeli-pantolonlu-takim.jpg",
    inStock: true,
    isFeatured: false,
    shopierUrl: "https://www.shopier.com/misbetyy/49402229"
  },
  {
    id: "mb-08",
    boutiqueId: "b_misbetyy",
    title: "002 İpek Kupra Gömlek / Tunik",
    slug: "002-ipek-kupra-gomlek",
    description: "İpek kupra kumaş, ön kısımda transparan şifon detaylarla birleşip modern bir hava kazandırıyor. Tunik boy: 80 cm.",
    price: 2700,
    discountPrice: 2400,
    category: "Gömlek & Tunik",
    sizes: ["36", "38", "40", "42", "44"],
    colors: ["Krem / Beyaz", "Bej", "Siyah"],
    imageUrl: "/products/002-ipek-kupra-gomlek.jpg",
    inStock: true,
    isFeatured: true,
    shopierUrl: "https://www.shopier.com/misbetyy/49407353"
  },
  {
    id: "mb-09",
    boutiqueId: "b_misbetyy",
    title: "Güpürlü Elbise",
    slug: "gupurlu-elbise",
    description: "Romantik güpür dantel işlemeli, astarlı ve şık davet elbisesi.",
    price: 2800,
    discountPrice: 2400,
    category: "Elbise",
    sizes: ["36", "38", "40", "42"],
    colors: ["Beyaz / Kırık Beyaz", "Pudra"],
    imageUrl: "/products/gupurlu-elbise.jpg",
    inStock: true,
    isFeatured: false,
    shopierUrl: "https://www.shopier.com/misbetyy/49392994"
  },
  {
    id: "mb-10",
    boutiqueId: "b_misbetyy",
    title: "001 Spor İkili Takım",
    slug: "001-spor-ikili-takim",
    description: "Rahat kesim, dinamik çizgili spor tarz ikili günlük takım.",
    price: 1900,
    discountPrice: 1600,
    category: "Takım",
    sizes: ["S", "M", "L", "XL"],
    colors: ["Siyah / Beyaz Şerit", "Lacivert"],
    imageUrl: "/products/001-spor-ikili-takim.jpg",
    inStock: true,
    isFeatured: false,
    shopierUrl: "https://www.shopier.com/misbetyy/49399232"
  },
  {
    id: "mb-11",
    boutiqueId: "b_misbetyy",
    title: "Müslin Elbise",
    slug: "muslin-elbise",
    description: "%100 doğal pamuk müslin kumaş, hafif, nefes alan ve terletmeyen yazlık elbise.",
    price: 1250,
    discountPrice: 1000,
    category: "Elbise",
    sizes: ["Standart (36-42)"],
    colors: ["Toprak", "Haki", "Beyaz", "Hardal"],
    imageUrl: "/products/muslin-elbise.jpg",
    inStock: true,
    isFeatured: true,
    shopierUrl: "https://www.shopier.com/misbetyy/49401128"
  }
];

const SETTINGS_STORAGE_KEY = "misbetyy_boutique_settings";
const SETTINGS_CUSTOMIZED_KEY = "misbetyy_settings_customized";
const PRODUCTS_STORAGE_KEY = "misbetyy_products_catalog";
const CATALOG_CUSTOMIZED_KEY = "misbetyy_catalog_customized";

// --- IndexedDB Client-Side Storage Engine (No 5MB Storage Quota Limit) ---
const IDB_NAME = "misbetyy_boutique_db";
const IDB_VERSION = 1;
const IDB_STORE_NAME = "keyval";

function openIDB(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(IDB_NAME, IDB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(IDB_STORE_NAME)) {
          db.createObjectStore(IDB_STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function idbGet<T>(key: string): Promise<T | null> {
  try {
    const db = await openIDB();
    if (!db) return null;
    return new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE_NAME, "readonly");
      const store = tx.objectStore(IDB_STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result !== undefined ? req.result : null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function idbSet<T>(key: string, val: T): Promise<void> {
  try {
    const db = await openIDB();
    if (!db) return;
    return new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE_NAME, "readwrite");
      const store = tx.objectStore(IDB_STORE_NAME);
      store.put(val, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore
  }
}

export async function idbDelete(key: string): Promise<void> {
  try {
    const db = await openIDB();
    if (!db) return;
    return new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE_NAME, "readwrite");
      const store = tx.objectStore(IDB_STORE_NAME);
      store.delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore
  }
}

let inMemoryProductsCache: StoreProduct[] | null = null;
let inMemorySettingsCache: BoutiqueSettings | null = null;

export function isCatalogCustomized(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(CATALOG_CUSTOMIZED_KEY) === "true";
}

export function isSettingsCustomized(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(SETTINGS_CUSTOMIZED_KEY) === "true";
}

export function mergeWithDefaultSettings(saved?: Partial<BoutiqueSettings> | null): BoutiqueSettings {
  if (!saved || typeof saved !== "object") return DEFAULT_BOUTIQUE_SETTINGS;
  const parsedThreshold = Number(saved.freeShippingThreshold);
  const freeShippingThreshold =
    saved.freeShippingThreshold !== undefined &&
    saved.freeShippingThreshold !== null &&
    (saved.freeShippingThreshold as unknown) !== "" &&
    Number.isFinite(parsedThreshold) &&
    parsedThreshold >= 0
      ? Math.round(parsedThreshold)
      : DEFAULT_BOUTIQUE_SETTINGS.freeShippingThreshold;

  const parsedShippingFee = Number(saved.shippingFee);
  const shippingFee =
    saved.shippingFee !== undefined &&
    saved.shippingFee !== null &&
    (saved.shippingFee as unknown) !== "" &&
    Number.isFinite(parsedShippingFee) &&
    parsedShippingFee >= 0
      ? Math.round(parsedShippingFee * 100) / 100
      : DEFAULT_BOUTIQUE_SETTINGS.shippingFee;

  return {
    ...DEFAULT_BOUTIQUE_SETTINGS,
    ...saved,
    categories: normalizeProductCategories(saved.categories),
    sizePresets: normalizeSizePresets(saved.sizePresets),
    commonSizes: normalizePresetTokens(saved.commonSizes, COMMON_BOUTIQUE_SIZES, MAX_COMMON_PRESETS, 24),
    commonColors: normalizePresetTokens(saved.commonColors, COMMON_BOUTIQUE_COLORS, MAX_COMMON_PRESETS, 30),
    freeShippingThreshold,
    shippingFee,
    announcement: {
      ...DEFAULT_BOUTIQUE_SETTINGS.announcement,
      ...(saved.announcement || {})
    },
    ticker: {
      ...DEFAULT_BOUTIQUE_SETTINGS.ticker,
      ...(saved.ticker || {})
    },
    heroBanner: saved.heroBanner
      ? { ...DEFAULT_BOUTIQUE_SETTINGS.heroBanner, ...saved.heroBanner }
      : DEFAULT_BOUTIQUE_SETTINGS.heroBanner,
    showcases: Array.isArray(saved.showcases) && saved.showcases.length > 0
      ? saved.showcases
      : DEFAULT_BOUTIQUE_SETTINGS.showcases,
    featuredProductIds:
      saved.featuredProductIds !== undefined
        ? normalizeFeaturedProductIds(saved.featuredProductIds)
        : undefined,
    coupons: Array.isArray(saved.coupons)
      ? saved.coupons
      : DEFAULT_BOUTIQUE_SETTINGS.coupons,
    returnAgreement: saved.returnAgreement
      ? { ...DEFAULT_BOUTIQUE_SETTINGS.returnAgreement!, ...saved.returnAgreement }
      : DEFAULT_BOUTIQUE_SETTINGS.returnAgreement
  };
}

// Storefront visitors get the settings without admin-only presets, coupon codes, or carrier agreement.
export function toPublicBoutiqueSettings(
  settings: BoutiqueSettings
): Omit<BoutiqueSettings, "coupons" | "returnAgreement" | "sizePresets" | "commonSizes" | "commonColors"> {
  const {
    coupons: _coupons,
    returnAgreement: _returnAgreement,
    sizePresets: _sizePresets,
    commonSizes: _commonSizes,
    commonColors: _commonColors,
    ...publicSettings
  } = settings;
  return publicSettings;
}

export function getBoutiqueSettings(): BoutiqueSettings {
  if (typeof window === "undefined") {
    return DEFAULT_BOUTIQUE_SETTINGS;
  }
  if (inMemorySettingsCache !== null) {
    return inMemorySettingsCache;
  }
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_BOUTIQUE_SETTINGS;
    const parsed = JSON.parse(raw);
    const merged = mergeWithDefaultSettings(parsed);
    inMemorySettingsCache = merged;
    return merged;
  } catch {
    return DEFAULT_BOUTIQUE_SETTINGS;
  }
}

export async function getBoutiqueSettingsAsync(): Promise<BoutiqueSettings> {
  if (typeof window === "undefined") return DEFAULT_BOUTIQUE_SETTINGS;

  // 1. Server-first (Cloudflare D1 is the single source of truth)
  try {
    const res = await fetch("/api/settings", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      if (data && data.settings) {
        const merged = mergeWithDefaultSettings(data.settings);
        inMemorySettingsCache = merged;
        await idbSet(SETTINGS_STORAGE_KEY, merged);
        try {
          localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(merged));
          if (data.customized === true) {
            localStorage.setItem(SETTINGS_CUSTOMIZED_KEY, "true");
          } else {
            localStorage.removeItem(SETTINGS_CUSTOMIZED_KEY);
          }
        } catch {
          // Quota safe
        }
        return merged;
      }
    }
  } catch {
    // Offline fallback only
  }

  // 2. Fallback caches when network/API is unreachable
  if (inMemorySettingsCache !== null) {
    return inMemorySettingsCache;
  }

  const idbSettings = await idbGet<BoutiqueSettings>(SETTINGS_STORAGE_KEY);
  if (idbSettings && typeof idbSettings === "object") {
    const merged = mergeWithDefaultSettings(idbSettings);
    inMemorySettingsCache = merged;
    return merged;
  }

  return getBoutiqueSettings();
}

export async function saveBoutiqueSettingsAsync(settings: BoutiqueSettings, syncServer = true): Promise<void> {
  if (typeof window === "undefined") return;

  if (syncServer) {
    const res = await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ settings }),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({} as { error?: string }));
      throw new Error(errData.error || "Ayarlar sunucuya kaydedilemedi.");
    }
  }

  inMemorySettingsCache = settings;

  try {
    localStorage.setItem(SETTINGS_CUSTOMIZED_KEY, "true");
  } catch {
    // Non-blocking
  }

  await idbSet(SETTINGS_STORAGE_KEY, settings);

  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch (quotaError) {
    console.warn("localStorage quota exceeded for settings, indexedDB is primary:", quotaError);
  }

  window.dispatchEvent(new Event("misbetyy_store_updated"));
}

export function saveBoutiqueSettings(settings: BoutiqueSettings, syncServer = true): void {
  saveBoutiqueSettingsAsync(settings, syncServer);
}

export function getStoreProducts(): StoreProduct[] {
  if (typeof window === "undefined") {
    return DEFAULT_STORE_PRODUCTS;
  }
  if (inMemoryProductsCache !== null && inMemoryProductsCache.length > 0) {
    return inMemoryProductsCache;
  }
  try {
    const customized = localStorage.getItem(CATALOG_CUSTOMIZED_KEY) === "true";
    const raw = localStorage.getItem(PRODUCTS_STORAGE_KEY);
    if (!raw) {
      return customized ? [] : DEFAULT_STORE_PRODUCTS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      if (parsed.length === 0) {
        return customized ? [] : DEFAULT_STORE_PRODUCTS;
      }
      inMemoryProductsCache = parsed;
      return parsed;
    }
    return customized ? [] : DEFAULT_STORE_PRODUCTS;
  } catch {
    return DEFAULT_STORE_PRODUCTS;
  }
}

export async function getStoreProductsAsync(): Promise<StoreProduct[]> {
  if (typeof window === "undefined") return DEFAULT_STORE_PRODUCTS;

  // 1. Server-first (Cloudflare D1 is the single source of truth)
  try {
    const res = await fetch("/api/products", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      if (data && Array.isArray(data.products)) {
        inMemoryProductsCache = data.products;
        await saveStoreProductsAsync(data.products, false, data.customized === true);
        return data.products;
      }
    }
  } catch {
    // Offline fallback only
  }

  // 2. Fallback to IndexedDB / localStorage when offline
  const idbProducts = await idbGet<StoreProduct[]>(PRODUCTS_STORAGE_KEY);
  if (Array.isArray(idbProducts) && idbProducts.length > 0) {
    inMemoryProductsCache = idbProducts;
    return idbProducts;
  }

  return getStoreProducts();
}

// A change in one stock cell, relative to the value the editor loaded. The server applies it to the live stock.
export interface StockDelta {
  productId: string;
  color: string;
  size: string;
  delta: number;
}

export async function saveStoreProductsAsync(
  products: StoreProduct[],
  syncServer = true,
  markCustomized = true,
  stockDeltas: StockDelta[] = []
): Promise<StoreProduct[]> {
  if (typeof window === "undefined") return products;

  if (syncServer) {
    const res = await fetch("/api/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ products, stockDeltas }),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({} as { error?: string }));
      throw new Error(errData.error || "Ürünler sunucuya kaydedilemedi.");
    }
    // The server returns the stored catalog, so the editor sees the live stock.
    const saved = await res.json().catch(() => null);
    if (saved && Array.isArray(saved.products)) {
      products = saved.products;
    }
  }

  inMemoryProductsCache = products;

  try {
    if (markCustomized || syncServer) {
      localStorage.setItem(CATALOG_CUSTOMIZED_KEY, "true");
    } else {
      localStorage.removeItem(CATALOG_CUSTOMIZED_KEY);
    }
  } catch {
    // Non-blocking
  }

  await idbSet(PRODUCTS_STORAGE_KEY, products);

  try {
    localStorage.setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(products));
  } catch (quotaError) {
    console.warn("localStorage quota exceeded, saving lightweight version:", quotaError);
    try {
      const lightweight = products.map((p) => ({
        ...p,
        images: p.images && p.images.length > 1 ? [p.images[0]] : p.images,
      }));
      localStorage.setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(lightweight));
    } catch {
      // IndexedDB has the data
    }
  }

  // A cache refresh from getStoreProductsAsync must not fire the event: the storefront reloads on it, which looped forever.
  if (syncServer) {
    window.dispatchEvent(new Event("misbetyy_store_updated"));
  }
  return products;
}

// Stock cells whose value differs from the copy the editor loaded, as relative changes for the server.
export function computeStockDeltas(loaded: StoreProduct | undefined, edited: StoreProduct): StockDelta[] {
  const cells = (product?: StoreProduct) => {
    const map = new Map<string, { color: string; size: string; stock: number }>();
    for (const [sizeKey, stock] of Object.entries(product?.sizeStocks || {})) {
      const size = sizeKey.trim();
      map.set(`\u0000${size}`, { color: "", size, stock: Number(stock) || 0 });
    }
    for (const variant of product?.colorVariants || []) {
      const color = String(variant.color || "").trim().toLowerCase();
      for (const [sizeKey, stock] of Object.entries(variant.sizeStocks || {})) {
        const size = sizeKey.trim();
        map.set(`${color}\u0000${size}`, { color, size, stock: Number(stock) || 0 });
      }
    }
    return map;
  };

  const before = cells(loaded);
  const deltas: StockDelta[] = [];
  for (const [key, cell] of cells(edited)) {
    const previous = before.get(key);
    if (previous && previous.stock === cell.stock) continue;
    deltas.push({
      productId: edited.id,
      color: cell.color,
      size: cell.size,
      delta: cell.stock - (previous?.stock ?? 0),
    });
  }
  return deltas;
}

export function saveStoreProducts(products: StoreProduct[], syncServer = true): void {
  saveStoreProductsAsync(products, syncServer).catch((err) => {
    console.error("[StoreService] Failed to save products:", err);
  });
}

export async function resetStoreToDefaultsAsync(): Promise<void> {
  if (typeof window === "undefined") return;
  const [prodRes, setRes] = await Promise.all([
    fetch("/api/products?reset=true", { method: "DELETE" }),
    fetch("/api/settings?reset=true", { method: "DELETE" }),
  ]);
  if (!prodRes.ok || !setRes.ok) {
    throw new Error("Fabrika ayarlarına sıfırlama sunucuda başarısız oldu.");
  }

  inMemoryProductsCache = null;
  inMemorySettingsCache = null;
  try {
    localStorage.removeItem(SETTINGS_STORAGE_KEY);
    localStorage.removeItem(SETTINGS_CUSTOMIZED_KEY);
    localStorage.removeItem(PRODUCTS_STORAGE_KEY);
    localStorage.removeItem(CATALOG_CUSTOMIZED_KEY);
    await idbDelete(PRODUCTS_STORAGE_KEY);
    await idbDelete(SETTINGS_STORAGE_KEY);
    window.dispatchEvent(new Event("misbetyy_store_updated"));
  } catch (err) {
    console.error("Failed to clear local caches after reset:", err);
  }
}

export function resetStoreToDefaults(): void {
  resetStoreToDefaultsAsync().catch((err) => {
    console.error("Failed to reset store to defaults:", err);
  });
}

export function calculateDiscountPercent(listPrice: number, salePrice?: number): number | null {
  if (!salePrice || salePrice >= listPrice) return null;
  const pct = Math.round(((listPrice - salePrice) / listPrice) * 100);
  return pct > 0 ? pct : null;
}

export const EXISTING_CATALOG_IMAGES = [
  { url: "/products/003-kabartma-cicek-desenli-elbise.jpg", label: "Kabartma Çiçek Elbise", category: "Elbise" },
  { url: "/products/005-ozel-seri-elbise.jpg", label: "Özel Seri Elbise", category: "Elbise" },
  { url: "/products/gupurlu-elbise.jpg", label: "Güpürlü Elbise", category: "Elbise" },
  { url: "/products/muslin-elbise.jpg", label: "Müslin Elbise", category: "Elbise" },
  { url: "/products/001-spor-ikili-takim.jpg", label: "Spor İkili Takım (Açık)", category: "Takım" },
  { url: "/products/006-spor-ikili-takim.jpg", label: "Spor İkili Takım (Koyu)", category: "Takım" },
  { url: "/products/007-kemer-detayli-takim.jpg", label: "Kemer Detaylı Takım", category: "Takım" },
  { url: "/products/etekli-takim.jpg", label: "Etekli Takım", category: "Takım" },
  { url: "/products/tas-islemeli-pantolonlu-takim.jpg", label: "Taş İşlemeli Takım", category: "Takım" },
  { url: "/products/uclu-takim.jpg", label: "Üçlü Takım", category: "Takım" },
  { url: "/products/002-ipek-kupra-gomlek.jpg", label: "İpek Kupra Gömlek", category: "Gömlek & Tunik" },
];

/**
 * Validates whether a product image string is acceptable:
 * - relative local path (e.g. /products/...)
 * - data URL (e.g. data:image/jpeg;base64,...)
 * - external web URL (http:// or https://)
 */
export function isValidProductImageUrl(url?: string | null): boolean {
  if (!url || typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  if (trimmed.startsWith("data:image/")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Compresses an image file client-side using an offscreen canvas.
 * Produces a lightweight data URL (~30-50KB) ideal for storage and instant preview.
 */
export async function compressImageFile(
  file: File,
  maxWidth = 640,
  maxHeight = 850,
  quality = 0.70
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Dosya okunamadı."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () =>
        reject(new Error("Görsel tarayıcıda işlenemedi. Lütfen JPG, PNG veya WebP formatında bir görsel seçin."));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        if (height > maxHeight) {
          width = Math.round((width * maxHeight) / height);
          height = maxHeight;
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressedDataUrl = canvas.toDataURL("image/jpeg", quality);
        resolve(compressedDataUrl);
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export const COMMON_BOUTIQUE_SIZES = [
  "1",
  "2",
  "3",
  "4",
  "5",
  "1-2",
  "3-4",
  "36",
  "38",
  "40",
  "42",
  "44",
  "46",
  "48",
  "50",
  "52",
  "54",
  "56",
  "58",
  "60",
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "2XL",
  "3XL",
  "4XL",
  "5XL",
  "Standart",
  "Standart (36-42)",
  "Geniş Kalıp"
];

export const COMMON_BOUTIQUE_COLORS = [
  "Siyah",
  "Beyaz",
  "Ekru",
  "Ekru / Bej",
  "Pudra",
  "Bej",
  "Pembe",
  "Haki",
  "Taş",
  "Vizon",
  "Krem",
  "Bordo",
  "Zümrüt Yeşili",
  "Lacivert",
  "Gri Melanj"
];

export function getProductImages(product?: StoreProduct | Partial<StoreProduct> | null): string[] {
  if (!product) return [];
  if (Array.isArray(product.images) && product.images.length > 0) {
    const valid = product.images.filter((img) => img && typeof img === "string" && img.trim() !== "");
    if (valid.length > 0) return valid;
  }
  if (product.imageUrl && product.imageUrl.trim() !== "") {
    return [product.imageUrl.trim()];
  }
  return [];
}

export function getProductAllColors(product?: StoreProduct | null): string[] {
  if (!product) return [];
  const set = new Set<string>();
  if (Array.isArray(product.colors)) {
    product.colors.forEach((c) => c && typeof c === "string" && set.add(c.trim()));
  }
  if (Array.isArray(product.colorVariants)) {
    product.colorVariants.forEach((cv) => cv && cv.color && set.add(cv.color.trim()));
  }
  return Array.from(set);
}

export function getProductAllSizes(product?: StoreProduct | null): string[] {
  if (!product) return [];
  const set = new Set<string>();
  if (Array.isArray(product.sizes)) {
    product.sizes.forEach((s) => s && typeof s === "string" && set.add(s.trim()));
  }
  if (Array.isArray(product.colorVariants)) {
    product.colorVariants.forEach((cv) => {
      if (cv && Array.isArray(cv.sizes)) {
        cv.sizes.forEach((s) => s && typeof s === "string" && set.add(s.trim()));
      }
    });
  }
  return Array.from(set);
}

export function getProductSizesForColor(product?: StoreProduct | null, color?: string | null): string[] {
  if (!product) return [];
  if (!product.colorVariants || product.colorVariants.length === 0) {
    return product.sizes || [];
  }
  if (!color) {
    const firstWithSizes = product.colorVariants.find((cv) => Array.isArray(cv.sizes) && cv.sizes.length > 0);
    return firstWithSizes ? firstWithSizes.sizes : (product.sizes || []);
  }
  const normalizedColor = color.trim().toLowerCase();
  const matching = product.colorVariants.find(
    (cv) => cv && cv.color && cv.color.trim().toLowerCase() === normalizedColor
  );
  if (matching && Array.isArray(matching.sizes)) {
    return matching.sizes;
  }
  return product.sizes || [];
}

export function parseColorVariantsInput(input: string): ColorVariant[] {
  if (!input || !input.trim()) return [];
  const lines = input.split("\n");
  const variants: ColorVariant[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Check for "Siyah: 36, 38, 40" or "Beyaz - 40, 42"
    if (line.includes(":") || line.includes(" - ")) {
      const separator = line.includes(":") ? ":" : " - ";
      const parts = line.split(separator);
      const color = parts[0].trim();
      const sizesStr = parts.slice(1).join(separator);
      const sizes = sizesStr
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (color) {
        variants.push({ color, sizes });
      }
    } else {
      // Color name only
      variants.push({ color: line, sizes: [] });
    }
  }

  return variants;
}

export function formatColorVariantsToString(variants?: ColorVariant[]): string {
  if (!variants || !Array.isArray(variants) || variants.length === 0) return "";
  return variants
    .filter((v) => v && v.color)
    .map((v) => `${v.color}: ${(v.sizes || []).join(", ")}`)
    .join("\n");
}

export function getProductSizeStock(product?: StoreProduct | null, size?: string, color?: string): number | undefined {
  if (!product || !size) return undefined;
  const s = size.trim();
  if (color && product.colorVariants && product.colorVariants.length > 0) {
    const cLower = color.trim().toLowerCase();
    const cv = product.colorVariants.find((v) => v.color.trim().toLowerCase() === cLower);
    if (cv?.sizeStocks && Object.keys(cv.sizeStocks).length > 0) {
      return cv.sizeStocks[s];
    }
  }
  if (product.sizeStocks && product.sizeStocks[s] !== undefined) {
    return product.sizeStocks[s];
  }
  return undefined;
}

