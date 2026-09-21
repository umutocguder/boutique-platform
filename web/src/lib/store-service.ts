/**
 * Created by 11hopem (11 Hopem Software Ltd. Şti.)
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11 Hopem Software Proprietary License.
 */

import type { Boutique, Product } from "../types/index.ts";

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

export type LogoFontOption = "comfortaa" | "outfit" | "playfair" | "montserrat";

export interface BoutiqueSettings extends Boutique {
  phone: string;
  announcement: AnnouncementBarConfig;
  ticker: MarqueeTickerConfig;
  showcases: ShowcaseBanner[];
  freeShippingThreshold: number;
  logoFont?: LogoFontOption;
}

export type StoreProduct = Product & {
  shopierUrl?: string;
  discountPrice?: number;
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
  address: "Sarıyakup, Karaman Cd., 42020 Karatay/Konya",
  city: "Konya",
  rating: 5.0,
  reviewCount: 4,
  openingHours: "Açık · Kapanış saati: 20:00",
  paymentMethods: ["Shopier Güvenli Ödeme", "WhatsApp Canlı Sipariş"],
  googleMapsUrl: "https://www.google.com/maps/search/?api=1&query=Misbetyy+butik+Sarıyakup+Karaman+Cd+Karatay+Konya",
  freeShippingThreshold: 1500,
  announcement: {
    enabled: true,
    text: "TÜM TÜRKİYE'YE AYNI GÜN HIZLI KARGO • 1.500 TL VE ÜZERİ TÜM SİPARİŞLERDE KARGO BEDAVA!",
    badge: "FIRSAT",
    linkText: "Shopier'de İncele",
    linkUrl: "https://www.shopier.com/misbetyy"
  },
  ticker: {
    enabled: true,
    text: "✨ %50'YE VARAN SEZON İNDİRİMLERİ • YENİ SEZON TAKIM & ELBİSE KOLEKSİYONU • SHOPİER İLE 3D SECURE GÜVENLİ ÖDEME • MISS BETYY BUTİK KONYA KARATAY ✨"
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
    imageUrl: "/products/uclu-takim.jpg",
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
    imageUrl: "/products/007-kemer-detayli-takim.jpg",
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
    imageUrl: "/products/003-kabartma-cicek-desenli-elbise.jpg",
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
    imageUrl: "/products/etekli-takim.jpg",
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
    imageUrl: "/products/005-ozel-seri-elbise.jpg",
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
    imageUrl: "/products/006-spor-ikili-takim.jpg",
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
const PRODUCTS_STORAGE_KEY = "misbetyy_products_catalog";

export function getBoutiqueSettings(): BoutiqueSettings {
  if (typeof window === "undefined") {
    return DEFAULT_BOUTIQUE_SETTINGS;
  }
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_BOUTIQUE_SETTINGS;
    return { ...DEFAULT_BOUTIQUE_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_BOUTIQUE_SETTINGS;
  }
}

export function saveBoutiqueSettings(settings: BoutiqueSettings): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    window.dispatchEvent(new Event("misbetyy_store_updated"));
  } catch (err) {
    console.error("Failed to save boutique settings:", err);
  }
}

export function getStoreProducts(): StoreProduct[] {
  if (typeof window === "undefined") {
    return DEFAULT_STORE_PRODUCTS;
  }
  try {
    const raw = localStorage.getItem(PRODUCTS_STORAGE_KEY);
    if (!raw) return DEFAULT_STORE_PRODUCTS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_STORE_PRODUCTS;
  } catch {
    return DEFAULT_STORE_PRODUCTS;
  }
}

export function saveStoreProducts(products: StoreProduct[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(products));
    window.dispatchEvent(new Event("misbetyy_store_updated"));
  } catch (err) {
    console.error("Failed to save store products:", err);
  }
}

export function resetStoreToDefaults(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(SETTINGS_STORAGE_KEY);
    localStorage.removeItem(PRODUCTS_STORAGE_KEY);
    window.dispatchEvent(new Event("misbetyy_store_updated"));
  } catch (err) {
    console.error("Failed to reset store to defaults:", err);
  }
}

export function calculateDiscountPercent(listPrice: number, salePrice?: number): number | null {
  if (!salePrice || salePrice >= listPrice) return null;
  const pct = Math.round(((listPrice - salePrice) / listPrice) * 100);
  return pct > 0 ? pct : null;
}
