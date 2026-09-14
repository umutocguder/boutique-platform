/**
 * Created by 11hopem (11 Hopem Software Ltd. Şti.)
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11 Hopem Software Proprietary License.
 */

"use client";

import { useState } from "react";
import { 
  ShoppingBag, 
  MessageCircle, 
  Instagram, 
  Sparkles, 
  MapPin, 
  Clock, 
  Phone, 
  Star, 
  CreditCard, 
  Wifi, 
  ExternalLink,
  Navigation,
  ShieldCheck,
  Truck,
  Check
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Product, Boutique } from "@/types";
import { useCart } from "@/context/cart-context";
import CartDrawer from "@/components/cart-drawer";

const MISBETYY_BOUTIQUE: Boutique = {
  id: "b_misbetyy",
  name: "Miss Betyy Butik",
  slug: "misbetyy",
  tagline: "Konya Karatay'ın En Özel Kadın Giyim Koleksiyonları & Takımları",
  description: "Sarıyakup, Karaman Caddesi'ndeki mağazamızda kabartma çiçekli elbiseler, ipek kupra gömlekler, şık takımlar ve spor kombinleri sizlerle buluşturuyoruz.",
  whatsappNumber: "+905320532085",
  instagramHandle: "misbetyy",
  themePreset: "luxury",
  address: "Sarıyakup, Karaman Cd., 42020 Karatay/Konya",
  city: "Konya",
  rating: 5.0,
  reviewCount: 4,
  openingHours: "Açık · Kapanış saati: 20:00",
  paymentMethods: ["Banka kartları", "Kredi kartı", "NFC ile mobil ödeme", "Shopier Güvenli Ödeme"],
  googleMapsUrl: "https://www.google.com/maps/search/?api=1&query=Misbetyy+butik+Sarıyakup+Karaman+Cd+Karatay+Konya"
};

const REAL_MISBETYY_PRODUCTS: (Product & { shopierUrl?: string })[] = [
  {
    id: "mb-01",
    boutiqueId: "b_misbetyy",
    title: "Üçlü Takım",
    slug: "uclu-takim",
    description: "Özel gün ve davetler için tasarlanmış, dökümlü ve kaliteli kumaş işçiliğine sahip lüks üçlü kombin takım.",
    price: 4000,
    category: "Takım",
    sizes: ["36", "38", "40", "42", "44"],
    colors: ["Siyah", "Taş", "Haki"],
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
    price: 3800,
    category: "Takım",
    sizes: ["Standart (36-42)", "Geniş Kalıp"],
    colors: ["Vizon", "Antrasit", "Lacivert"],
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
    price: 3200,
    category: "Elbise",
    sizes: ["36", "38", "40", "42"],
    colors: ["Ekru / Bej", "Pudra", "Siyah"],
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
    price: 3200,
    category: "Takım",
    sizes: ["38", "40", "42", "44"],
    colors: ["Krem", "Haki", "Siyah"],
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
    price: 3000,
    category: "Elbise",
    sizes: ["36", "38", "40", "42", "44"],
    colors: ["Zümrüt Yeşili", "Bordo", "Siyah"],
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
    price: 2750,
    category: "Takım",
    sizes: ["S", "M", "L", "XL"],
    colors: ["Taş", "Gri Melanj", "Siyah"],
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
    price: 2600,
    category: "Takım",
    sizes: ["38", "40", "42", "44"],
    colors: ["Ekru", "Siyah"],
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
    price: 2400,
    category: "Gömlek & Tunik",
    sizes: ["36", "38", "40", "42", "44"],
    colors: ["Krem / Beyaz", "Bej", "Siyah"],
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
    price: 2400,
    category: "Elbise",
    sizes: ["36", "38", "40", "42"],
    colors: ["Beyaz / Kırık Beyaz", "Pudra"],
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
    price: 1600,
    category: "Takım",
    sizes: ["S", "M", "L", "XL"],
    colors: ["Siyah / Beyaz Şerit", "Lacivert"],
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
    price: 1000,
    category: "Elbise",
    sizes: ["Standart (36-42)"],
    colors: ["Toprak", "Haki", "Beyaz", "Hardal"],
    inStock: true,
    isFeatured: true,
    shopierUrl: "https://www.shopier.com/misbetyy/49401128"
  }
];

export default function StorefrontPage() {
  const router = useRouter();
  const { addItem, totalItems, setIsCartOpen } = useCart();

  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedProduct, setSelectedProduct] = useState<(Product & { shopierUrl?: string }) | null>(null);
  const [selectedSize, setSelectedSize] = useState<string>("");
  const [selectedColor, setSelectedColor] = useState<string>("");

  const categories = ["all", "Elbise", "Takım", "Gömlek & Tunik"];

  const filteredProducts = selectedCategory === "all"
    ? REAL_MISBETYY_PRODUCTS
    : REAL_MISBETYY_PRODUCTS.filter(p => p.category === selectedCategory);

  const formatWhatsAppMessage = (product: Product, size: string, color: string) => {
    const sizeText = size ? ` (Beden: ${size})` : "";
    const colorText = color ? ` (Renk: ${color})` : "";
    return encodeURIComponent(
      `Merhaba Miss Betyy Butik! 👋\n\nInstagram / Web vitrininizden "${product.title}"${sizeText}${colorText} ürününüzü beğendim (Fiyat: ${product.price} ₺). Stok durumu ve sipariş için bilgi alabilir miyim?`
    );
  };

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 pb-28">
      {/* Top Location & Opening Status Bar */}
      <div className="bg-stone-950 text-stone-300 text-xs py-2 px-4 border-b border-stone-800">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-emerald-400 font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              {MISBETYY_BOUTIQUE.openingHours}
            </span>
            <span className="hidden sm:inline text-stone-600">|</span>
            <span className="hidden sm:inline flex items-center gap-1 text-stone-400">
              <MapPin className="w-3 h-3 text-rose-400" />
              {MISBETYY_BOUTIQUE.address}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button 
              onClick={() => setIsCartOpen(true)}
              className="relative flex items-center gap-1.5 bg-amber-400 hover:bg-amber-300 text-stone-950 px-2.5 py-0.5 rounded text-[11px] font-bold transition-all shadow-sm"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Sepetim</span>
              {totalItems > 0 && (
                <span className="bg-stone-950 text-amber-400 text-[10px] font-extrabold px-1.5 py-0.2 rounded-full">
                  {totalItems}
                </span>
              )}
            </button>

            <a 
              href="tel:05320532085" 
              className="hover:text-white flex items-center gap-1 font-semibold text-stone-300"
            >
              <Phone className="w-3 h-3 text-amber-400" />
              0532 053 20 85
            </a>
            <Link 
              href="/" 
              className="bg-stone-800 hover:bg-stone-700 text-white px-2.5 py-0.5 rounded text-[11px] font-medium transition-colors"
            >
              Yönetim Paneli
            </Link>
          </div>
        </div>
      </div>

      {/* Store Header Banner */}
      <header className="bg-gradient-to-b from-stone-900 via-stone-900 to-stone-800 text-white py-12 px-4 relative overflow-hidden shadow-md">
        <div className="max-w-4xl mx-auto text-center relative z-10">
          <div className="inline-flex items-center gap-2 bg-amber-400/10 border border-amber-400/30 px-3 py-1 rounded-full text-amber-300 text-xs font-semibold uppercase tracking-widest mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            Konya Karatay • Kadın Butiği & Özel Dikim
          </div>

          <h1 className="text-4xl sm:text-5xl font-serif font-extrabold tracking-tight text-white drop-shadow-sm">
            {MISBETYY_BOUTIQUE.name}
          </h1>

          <p className="text-sm sm:text-base text-stone-300 mt-3 max-w-xl mx-auto leading-relaxed">
            {MISBETYY_BOUTIQUE.tagline}
          </p>

          {/* Badges and Links */}
          <div className="flex flex-wrap items-center justify-center gap-3 mt-5">
            <button
              onClick={() => setIsCartOpen(true)}
              className="inline-flex items-center gap-2 bg-amber-400 hover:bg-amber-300 text-stone-950 px-4 py-1.5 rounded-full text-xs font-bold transition-all shadow-md scale-105 hover:scale-110 transform"
            >
              <ShoppingBag className="w-4 h-4 text-stone-950" />
              <span>Sepeti Görüntüle</span>
              {totalItems > 0 && (
                <span className="bg-stone-950 text-amber-400 text-[10px] font-extrabold px-2 py-0.5 rounded-full">
                  {totalItems}
                </span>
              )}
            </button>

            <div className="inline-flex items-center gap-1.5 bg-white/10 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-white/10 text-xs text-stone-200">
              <div className="flex text-amber-400">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                ))}
              </div>
              <span className="font-bold text-white">5.0</span>
              <span className="text-stone-400">(4 Google Yorumu)</span>
            </div>

            <a
              href="https://www.instagram.com/misbetyy?igsh=MWNiNTc3eWxudDk5bg=="
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 bg-pink-600/20 hover:bg-pink-600/30 border border-pink-500/40 text-pink-200 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all"
            >
              <Instagram className="w-3.5 h-3.5 text-pink-400" />
              @misbetyy
            </a>

            <a
              href="https://www.shopier.com/misbetyy"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-amber-400" />
              Shopier Online Mağazamız
            </a>

            <a
              href={MISBETYY_BOUTIQUE.googleMapsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-blue-200 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all"
            >
              <Navigation className="w-3.5 h-3.5 text-blue-400" />
              Yol Tarifi Al
            </a>
          </div>

          {/* Payment Badges */}
          <div className="flex flex-wrap items-center justify-center gap-2 mt-4 text-[11px] text-stone-400">
            <span className="inline-flex items-center gap-1 bg-stone-800/80 px-2.5 py-1 rounded-md border border-stone-700">
              <CreditCard className="w-3 h-3 text-emerald-400" /> Kredi Kartı & Banka Kartı
            </span>
            <span className="inline-flex items-center gap-1 bg-stone-800/80 px-2.5 py-1 rounded-md border border-stone-700">
              <Wifi className="w-3 h-3 text-amber-400" /> NFC ile Mobil Ödeme
            </span>
            <span className="inline-flex items-center gap-1 bg-stone-800/80 px-2.5 py-1 rounded-md border border-stone-700">
              <Clock className="w-3 h-3 text-cyan-400" /> Hızlı Ziyaret & Mağazada Deneme
            </span>
            <span className="inline-flex items-center gap-1 bg-stone-800/80 px-2.5 py-1 rounded-md border border-stone-700">
              <Truck className="w-3 h-3 text-violet-400" /> Tüm Türkiye'ye Kargo
            </span>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-6xl mx-auto px-4 mt-8">
        {/* Category Navigation */}
        <div className="flex items-center justify-between gap-4 border-b border-stone-200 pb-4">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                  selectedCategory === cat
                    ? "bg-stone-900 text-white shadow-sm"
                    : "bg-white text-stone-600 border border-stone-200 hover:border-stone-400"
                }`}
              >
                {cat === "all" ? "Tüm Ürünler" : cat}
              </button>
            ))}
          </div>

          <span className="text-xs text-stone-500 font-medium hidden md:inline">
            Miss Betyy Butik'te <strong className="text-stone-900">{filteredProducts.length}</strong> aktif parça
          </span>
        </div>

        {/* Product Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mt-6">
          {filteredProducts.map((product) => (
            <div
              key={product.id}
              className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col justify-between group"
            >
              <div className="p-4">
                {/* Visual Card Header */}
                <div className="aspect-[3/4] bg-gradient-to-br from-stone-100 via-stone-50 to-stone-200 rounded-xl flex flex-col items-center justify-center text-stone-400 mb-4 relative overflow-hidden group-hover:scale-[1.01] transition-transform">
                  <ShoppingBag className="w-14 h-14 opacity-25 text-stone-700" />
                  <span className="text-xs font-bold text-stone-600 mt-2">
                    Miss Betyy Butik
                  </span>
                  <span className="text-[10px] text-stone-400">
                    Orijinal Mağaza Ürünü
                  </span>

                  <span className="absolute bottom-3 right-3 bg-white/90 backdrop-blur-sm text-stone-800 text-[10px] font-bold px-2 py-0.5 rounded border border-stone-200 shadow-sm">
                    {product.sizes.join(", ")}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-stone-500 mb-1">
                  <span>{product.category}</span>
                  <span className="text-emerald-700 flex items-center gap-1 font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                    Stokta Mevcut
                  </span>
                </div>

                <h3 className="font-bold text-base text-stone-900 group-hover:text-amber-800 transition-colors">
                  {product.title}
                </h3>
                <p className="text-xs text-stone-500 mt-1.5 line-clamp-2 leading-relaxed">
                  {product.description}
                </p>

                {/* Available colors */}
                <div className="flex items-center gap-1.5 mt-3 flex-wrap">
                  {product.colors.map((c, i) => (
                    <span key={i} className="text-[10px] bg-stone-100 text-stone-600 px-2 py-0.5 rounded border border-stone-200 font-medium">
                      {c}
                    </span>
                  ))}
                </div>

                {/* Pricing */}
                <div className="mt-4 flex items-baseline justify-between">
                  <span className="text-2xl font-extrabold text-stone-950">{product.price} ₺</span>
                  {product.shopierUrl && (
                    <a
                      href={product.shopierUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] font-bold text-amber-700 hover:text-amber-800 flex items-center gap-1"
                    >
                      Shopier'da İncele ↗
                    </a>
                  )}
                </div>
              </div>

              <div className="p-4 pt-0 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => {
                      setSelectedProduct(product);
                      setSelectedSize(product.sizes[0] || "");
                      setSelectedColor(product.colors[0] || "");
                    }}
                    className="w-full py-2.5 bg-amber-400 hover:bg-amber-300 text-stone-950 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    <ShoppingBag className="w-3.5 h-3.5 text-stone-950" />
                    Sepete Ekle
                  </button>

                  <button
                    onClick={() => {
                      setSelectedProduct(product);
                      setSelectedSize(product.sizes[0] || "");
                      setSelectedColor(product.colors[0] || "");
                    }}
                    className="w-full py-2.5 bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
                    WhatsApp
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Boutique Location & Contact Section */}
        <section className="mt-14 bg-white rounded-3xl p-6 sm:p-8 border border-stone-200 shadow-sm">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-amber-700">
                KONYA KARATAY MAĞAZAMIZ
              </span>
              <h2 className="text-2xl font-bold font-serif text-stone-900 mt-1">
                {MISBETYY_BOUTIQUE.name}
              </h2>
              <p className="text-xs sm:text-sm text-stone-600 mt-2 leading-relaxed">
                {MISBETYY_BOUTIQUE.description}
              </p>

              <div className="space-y-3 mt-5 text-xs text-stone-700">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                  <div>
                    <strong>Adres:</strong>
                    <p className="text-stone-600 mt-0.5">{MISBETYY_BOUTIQUE.address}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                  <div>
                    <strong>Çalışma Saatleri:</strong>
                    <span className="text-stone-600 ml-1.5">{MISBETYY_BOUTIQUE.openingHours}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-emerald-600 shrink-0" />
                  <div>
                    <strong>Telefon & WhatsApp:</strong>
                    <a href="tel:05320532085" className="text-stone-900 font-bold ml-1.5 hover:underline">
                      0532 053 20 85
                    </a>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <Instagram className="w-4 h-4 text-pink-600 shrink-0" />
                  <div>
                    <strong>Resmi Instagram:</strong>
                    <a 
                      href="https://www.instagram.com/misbetyy?igsh=MWNiNTc3eWxudDk5bg==" 
                      target="_blank" 
                      rel="noreferrer" 
                      className="text-stone-900 font-bold ml-1.5 hover:underline"
                    >
                      @misbetyy
                    </a>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0" />
                  <div>
                    <strong>Ödeme Seçenekleri:</strong>
                    <span className="text-stone-600 ml-1.5">
                      Banka kartları, Kredi kartı, NFC Temassız, Shopier
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 mt-6">
                <a
                  href={MISBETYY_BOUTIQUE.googleMapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2.5 bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold rounded-xl flex items-center gap-2 transition-colors"
                >
                  <Navigation className="w-4 h-4 text-amber-400" />
                  Google Haritalar'da Aç
                </a>
                <a
                  href="https://wa.me/905320532085?text=Merhaba%20Miss%20Betyy%20Butik,%20bilgi%20almak%20istiyorum."
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center gap-2 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp Sipariş & Destek
                </a>
              </div>
            </div>

            {/* Google Rating & Location Summary Box */}
            <div className="bg-stone-50 rounded-2xl p-6 border border-stone-200 text-center flex flex-col items-center justify-center">
              <div className="w-16 h-16 rounded-full bg-amber-100 flex items-center justify-center mb-3">
                <Star className="w-8 h-8 fill-amber-500 text-amber-500" />
              </div>
              <h3 className="text-3xl font-extrabold text-stone-900">5.0 / 5.0</h3>
              <p className="text-xs text-stone-500 mt-1">Google Haritalar Doğrulanmış İşletme</p>
              
              <div className="w-full bg-white rounded-xl p-3.5 border border-stone-200 mt-4 text-left text-xs text-stone-600 space-y-1.5">
                <div className="flex items-center justify-between font-semibold text-stone-800">
                  <span>Mağazada Alışveriş</span>
                  <span className="text-emerald-600">✓ Aktif</span>
                </div>
                <div className="flex items-center justify-between font-semibold text-stone-800">
                  <span>Hızlı Ziyaret & Kabin Deneme</span>
                  <span className="text-emerald-600">✓ Aktif</span>
                </div>
                <div className="flex items-center justify-between font-semibold text-stone-800">
                  <span>NFC & Mobil Ödeme</span>
                  <span className="text-emerald-600">✓ Aktif</span>
                </div>
                <div className="flex items-center justify-between font-semibold text-stone-800">
                  <span>Shopier Güvenli Ödeme</span>
                  <span className="text-emerald-600">✓ Aktif</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Floating Bottom Quick Action Bar for Mobile */}
      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 w-[94%] max-w-md bg-stone-900/95 backdrop-blur-md text-white py-2 px-3 rounded-2xl shadow-2xl z-40 flex items-center justify-between border border-stone-700">
        <a 
          href="tel:05320532085"
          className="flex flex-col items-center gap-1 text-[10px] text-stone-300 hover:text-white"
        >
          <Phone className="w-4 h-4 text-amber-400" />
          <span>Ara</span>
        </a>

        <a 
          href={MISBETYY_BOUTIQUE.googleMapsUrl}
          target="_blank"
          rel="noreferrer"
          className="flex flex-col items-center gap-1 text-[10px] text-stone-300 hover:text-white"
        >
          <Navigation className="w-4 h-4 text-blue-400" />
          <span>Yol Tarifi</span>
        </a>

        <button 
          onClick={() => setIsCartOpen(true)}
          className="relative flex flex-col items-center gap-1 text-[10px] text-amber-300 font-bold"
        >
          <div className="relative">
            <ShoppingBag className="w-4 h-4" />
            {totalItems > 0 && (
              <span className="absolute -top-1.5 -right-2 bg-amber-400 text-stone-950 text-[9px] font-extrabold px-1 rounded-full min-w-4 text-center">
                {totalItems}
              </span>
            )}
          </div>
          <span>Sepetim</span>
        </button>

        <a 
          href="https://www.instagram.com/misbetyy?igsh=MWNiNTc3eWxudDk5bg=="
          target="_blank"
          rel="noreferrer"
          className="flex flex-col items-center gap-1 text-[10px] text-stone-300 hover:text-white"
        >
          <Instagram className="w-4 h-4 text-pink-400" />
          <span>Instagram</span>
        </a>

        <a 
          href="https://wa.me/905320532085?text=Merhaba%20Miss%20Betyy%20Butik,%20siparis%20vermek%20istiyorum."
          target="_blank"
          rel="noreferrer"
          className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-2.5 py-1.5 rounded-xl flex items-center gap-1 shadow-sm"
        >
          <MessageCircle className="w-3.5 h-3.5" />
          <span>WhatsApp</span>
        </a>
      </div>

      {/* Product Detail / E-Commerce Order Modal */}
      {selectedProduct && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl relative border border-stone-200">
            <button
              onClick={() => setSelectedProduct(null)}
              className="absolute top-4 right-4 text-stone-400 hover:text-stone-700 font-bold text-lg"
            >
              ✕
            </button>

            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
              {selectedProduct.category}
            </span>
            <h3 className="text-xl font-bold text-stone-900 mt-1">{selectedProduct.title}</h3>
            <p className="text-xs text-stone-600 mt-2 leading-relaxed">{selectedProduct.description}</p>

            <div className="my-4 p-3.5 bg-stone-50 rounded-2xl flex items-center justify-between border border-stone-200">
              <span className="text-xs text-stone-600 font-medium">Satış Fiyatı:</span>
              <span className="text-2xl font-extrabold text-stone-950">
                {selectedProduct.price} ₺
              </span>
            </div>

            {/* Beden Seçimi */}
            <div className="mb-3">
              <label className="block text-xs font-bold text-stone-700 mb-1.5">Beden Seçin:</label>
              <div className="flex gap-2 flex-wrap">
                {selectedProduct.sizes.map((size) => (
                  <button
                    key={size}
                    onClick={() => setSelectedSize(size)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                      selectedSize === size
                        ? "bg-stone-900 text-white border-stone-900 shadow-sm"
                        : "bg-white text-stone-700 border-stone-200 hover:border-stone-400"
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>

            {/* Renk Seçimi */}
            <div className="mb-5">
              <label className="block text-xs font-bold text-stone-700 mb-1.5">Renk Seçin:</label>
              <div className="flex gap-2 flex-wrap">
                {selectedProduct.colors.map((color) => (
                  <button
                    key={color}
                    onClick={() => setSelectedColor(color)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                      selectedColor === color
                        ? "bg-stone-900 text-white border-stone-900 shadow-sm"
                        : "bg-white text-stone-700 border-stone-200 hover:border-stone-400"
                    }`}
                  >
                    {color}
                  </button>
                ))}
              </div>
            </div>

            {/* Actions: Add to Cart, Quick Checkout, WhatsApp, Shopier */}
            <div className="space-y-2">
              <button
                onClick={() => {
                  addItem(selectedProduct, selectedSize, selectedColor, 1);
                  setSelectedProduct(null);
                }}
                className="w-full py-3 bg-amber-400 hover:bg-amber-300 text-stone-950 font-extrabold text-xs rounded-xl flex items-center justify-center gap-2 shadow-md transition-all"
              >
                <ShoppingBag className="w-4 h-4 text-stone-950" />
                Sepete Ekle ({selectedProduct.price} ₺)
              </button>

              <button
                onClick={() => {
                  addItem(selectedProduct, selectedSize, selectedColor, 1);
                  setSelectedProduct(null);
                  router.push(`/store/${MISBETYY_BOUTIQUE.slug}/checkout`);
                }}
                className="w-full py-2.5 bg-stone-950 hover:bg-stone-900 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 shadow-sm transition-colors"
              >
                <CreditCard className="w-4 h-4 text-amber-400" />
                Hemen Satın Al (Kart / Havale / Kapıda Ödeme)
              </button>

              <a
                href={`https://wa.me/905320532085?text=${formatWhatsAppMessage(
                  selectedProduct,
                  selectedSize,
                  selectedColor
                )}`}
                target="_blank"
                rel="noreferrer"
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 shadow-sm transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp ile Sipariş & Beden Danış
              </a>

              {selectedProduct.shopierUrl && (
                <a
                  href={selectedProduct.shopierUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold text-xs rounded-xl flex items-center justify-center gap-2 border border-amber-200 transition-colors"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  Shopier Üzerinden Kartla Hemen Al
                </a>
              )}
            </div>

            <p className="text-[10px] text-center text-stone-400 mt-2">
              Siparişiniz Sarıyakup, Karaman Cd. / Karatay Konya mağazamıza iletilir.
            </p>
          </div>
        </div>
      )}

      {/* Cart Drawer Component */}
      <CartDrawer 
        boutiqueSlug={MISBETYY_BOUTIQUE.slug}
        whatsappNumber={MISBETYY_BOUTIQUE.whatsappNumber}
        boutiqueName={MISBETYY_BOUTIQUE.name}
      />
    </div>
  );
}
