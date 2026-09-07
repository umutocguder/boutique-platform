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
  ArrowLeft,
  MapPin,
  Clock,
  Phone,
  Star,
  CreditCard,
  Wifi,
  Share2,
  CheckCircle2,
  Navigation
} from "lucide-react";
import Link from "next/link";
import { Product, Boutique } from "@/types";

const MISBETYY_BOUTIQUE: Boutique = {
  id: "b_misbetyy",
  name: "Misbetyy Butik",
  slug: "misbetyy",
  tagline: "Konya Karatay'ın En Özel Kadın Giyim & Butik Koleksiyonları",
  description: "Sarıyakup, Karaman Caddesi'ndeki mağazamızda şık elbiseler, takımlar, dış giyim ve modern kombin parçalarını sizlerle buluşturuyoruz.",
  whatsappNumber: "+905320532085",
  instagramHandle: "misbetyy",
  themePreset: "luxury",
  address: "Sarıyakup, Karaman Cd., 42020 Karatay/Konya",
  city: "Konya",
  rating: 5.0,
  reviewCount: 4,
  openingHours: "Açık · Kapanış saati: 20:00",
  paymentMethods: ["Banka kartları", "Kredi kartı", "NFC ile mobil ödeme"],
  googleMapsUrl: "https://www.google.com/maps/search/?api=1&query=Misbetyy+butik+Sarıyakup+Karaman+Cd+Karatay+Konya"
};

const MISBETYY_PRODUCTS: Product[] = [
  {
    id: "mb-01",
    boutiqueId: "b_misbetyy",
    title: "Saten Dökümlü Kuşaklı Abiye Elbise",
    slug: "saten-dokumlu-kusakli-abiye-elbise",
    description: "Özel davetler ve düğünler için tasarlanmış dökümlü ithal saten kumaş, zarif kuşak ve gizli fermuar detayı.",
    price: 2450,
    discountPrice: 1950,
    category: "Elbise & Abiye",
    sizes: ["36", "38", "40", "42", "44"],
    colors: ["Zümrüt Yeşili", "Bordo", "Gece Mavisi", "Siyah"],
    inStock: true,
    isFeatured: true
  },
  {
    id: "mb-02",
    boutiqueId: "b_misbetyy",
    title: "Keten İkili Yelek & Palazzo Takım",
    slug: "keten-ikili-yelek-palazzo-takim",
    description: "Yaz ve bahar aylarına uygun nefes alan %100 doğal keten kumaş. Yüksek bel palazzo pantolon ve düğmeli kruvaze yelek.",
    price: 2150,
    discountPrice: 1750,
    category: "Takım & Ceket",
    sizes: ["S", "M", "L", "XL"],
    colors: ["Taş", "Krem", "Haki", "Taba"],
    inStock: true,
    isFeatured: true
  },
  {
    id: "mb-03",
    boutiqueId: "b_misbetyy",
    title: "Oversize Klasik Kuşaklı Trençkot",
    slug: "oversize-klasik-kusakli-trenckot",
    description: "Su itici kaplamalı lüks gabardin kumaş, apolet detayları, astarlı yapı ve geniş kemer tokası.",
    price: 2850,
    discountPrice: 2350,
    category: "Dış Giyim",
    sizes: ["Standart (36-44)"],
    colors: ["Camel", "Haki", "Siyah"],
    inStock: true,
    isFeatured: true
  },
  {
    id: "mb-04",
    boutiqueId: "b_misbetyy",
    title: "Çizgili Poplin Oversize Tunik Gömlek",
    slug: "cizgili-poplin-oversize-tunik-gomlek",
    description: "%100 koton poplin kumaş, dökümlü kalıp, manşetli ve gizli patlı modern tasarım.",
    price: 1250,
    discountPrice: 950,
    category: "Tunik & Gömlek",
    sizes: ["38", "40", "42", "44"],
    colors: ["Mavi Çizgili", "Pembe Çizgili", "Siyah Çizgili"],
    inStock: true,
    isFeatured: false
  },
  {
    id: "mb-05",
    boutiqueId: "b_misbetyy",
    title: "Yumuşak Doku Triko Pantolon & Kazak Takım",
    slug: "yumusak-doku-triko-pantolon-kazak-takim",
    description: "Kaşmir dokulu esnek triko örgü, yüksek bel rahat pantolon ve dik yaka kazak kombini.",
    price: 1850,
    discountPrice: 1490,
    category: "Takım & Ceket",
    sizes: ["Standart (36-42)"],
    colors: ["Vizon", "Antrasit", "Ekru"],
    inStock: true,
    isFeatured: true
  },
  {
    id: "mb-06",
    boutiqueId: "b_misbetyy",
    title: "Çiçek Desenli Kat Kat Şifon Elbise",
    slug: "cicek-desenli-kat-kat-sifon-elbise",
    description: "Tam boy astarlı, dökümlü İtalyan şifon kumaş, hakim yaka ve büzgülü kol detayları.",
    price: 1650,
    category: "Elbise & Abiye",
    sizes: ["36", "38", "40", "42"],
    colors: ["Gül Kurusu", "İndigo", "Yeşil"],
    inStock: true,
    isFeatured: false
  }
];

export default function StorefrontPage() {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedSize, setSelectedSize] = useState<string>("");
  const [selectedColor, setSelectedColor] = useState<string>("");

  const categories = ["all", "Elbise & Abiye", "Takım & Ceket", "Dış Giyim", "Tunik & Gömlek"];

  const filteredProducts = selectedCategory === "all"
    ? MISBETYY_PRODUCTS
    : MISBETYY_PRODUCTS.filter(p => p.category === selectedCategory);

  const formatWhatsAppMessage = (product: Product, size: string, color: string) => {
    const sizeText = size ? ` (Beden: ${size})` : "";
    const colorText = color ? ` (Renk: ${color})` : "";
    const priceText = product.discountPrice ? `${product.discountPrice} ₺` : `${product.price} ₺`;
    return encodeURIComponent(
      `Merhaba Misbetyy Butik! 👋\n\nWeb sitenizden "${product.title}"${sizeText}${colorText} ürününüzü inceledim (${priceText}). Stok durumu ve sipariş için bilgi alabilir miyim?`
    );
  };

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 pb-28">
      {/* Top Notification / Location Bar */}
      <div className="bg-stone-950 text-stone-300 text-xs py-2 px-4 border-b border-stone-800">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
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
            Konya Karatay Kadın Butiği
          </div>

          <h1 className="text-4xl sm:text-5xl font-serif font-extrabold tracking-tight text-white drop-shadow-sm">
            {MISBETYY_BOUTIQUE.name}
          </h1>

          <p className="text-sm sm:text-base text-stone-300 mt-3 max-w-xl mx-auto leading-relaxed">
            {MISBETYY_BOUTIQUE.tagline}
          </p>

          {/* Google 5.0 Rating Badge */}
          <div className="flex flex-wrap items-center justify-center gap-3 mt-5">
            <div className="inline-flex items-center gap-1.5 bg-white/10 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-white/10 text-xs text-stone-200">
              <div className="flex text-amber-400">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                ))}
              </div>
              <span className="font-bold text-white">5.0</span>
              <span className="text-stone-400">(4 Google Değerlendirmesi)</span>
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
              <Clock className="w-3 h-3 text-cyan-400" /> Hızlı Ziyaret & Mağazadan Teslim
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
                {cat === "all" ? "Tüm Koleksiyon" : cat}
              </button>
            ))}
          </div>

          <span className="text-xs text-stone-500 font-medium hidden md:inline">
            Toplam <strong className="text-stone-900">{filteredProducts.length}</strong> seçkin parça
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
                {/* Product Showcase Visual Placeholder */}
                <div className="aspect-[3/4] bg-gradient-to-br from-stone-100 to-stone-200 rounded-xl flex flex-col items-center justify-center text-stone-400 mb-4 relative overflow-hidden group-hover:scale-[1.01] transition-transform">
                  <ShoppingBag className="w-14 h-14 opacity-25 text-stone-600" />
                  <span className="text-[11px] font-semibold text-stone-500 mt-2">
                    Misbetyy Butik Özel Seri
                  </span>

                  {product.discountPrice && (
                    <span className="absolute top-3 left-3 bg-rose-600 text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full shadow-sm">
                      İNDİRİM
                    </span>
                  )}

                  <span className="absolute bottom-3 right-3 bg-white/90 backdrop-blur-sm text-stone-800 text-[10px] font-bold px-2 py-0.5 rounded border border-stone-200">
                    {product.sizes.join(", ")}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-stone-500 mb-1">
                  <span>{product.category}</span>
                  <span className="text-emerald-700 flex items-center gap-1 font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                    Mağazada Mevcut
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
                <div className="mt-4 flex items-baseline gap-2">
                  {product.discountPrice ? (
                    <>
                      <span className="text-xl font-extrabold text-stone-950">{product.discountPrice} ₺</span>
                      <span className="text-xs text-stone-400 line-through">{product.price} ₺</span>
                      <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded">
                        %{Math.round(((product.price - product.discountPrice) / product.price) * 100)} İndirim
                      </span>
                    </>
                  ) : (
                    <span className="text-xl font-extrabold text-stone-950">{product.price} ₺</span>
                  )}
                </div>
              </div>

              <div className="p-4 pt-0">
                <button
                  onClick={() => {
                    setSelectedProduct(product);
                    setSelectedSize(product.sizes[0] || "");
                    setSelectedColor(product.colors[0] || "");
                  }}
                  className="w-full py-2.5 bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-2 shadow-sm"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
                  WhatsApp ile Sor / Sipariş Ver
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Boutique Location & Contact Section */}
        <section className="mt-14 bg-white rounded-3xl p-6 sm:p-8 border border-stone-200 shadow-sm">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-amber-700">
                MAĞAZAMIZI ZİYARET EDİN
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
                  <CreditCard className="w-4 h-4 text-indigo-600 shrink-0" />
                  <div>
                    <strong>Ödeme Seçenekleri:</strong>
                    <span className="text-stone-600 ml-1.5">
                      {MISBETYY_BOUTIQUE.paymentMethods?.join(", ")}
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
                  href="https://wa.me/905320532085?text=Merhaba%20Misbetyy%20Butik,%20bilgi%20almak%20istiyorum."
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center gap-2 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp Canlı Destek
                </a>
              </div>
            </div>

            {/* Google Maps / Rating Box */}
            <div className="bg-stone-50 rounded-2xl p-6 border border-stone-200 text-center flex flex-col items-center justify-center">
              <div className="w-16 h-16 rounded-full bg-amber-100 flex items-center justify-center mb-3">
                <Star className="w-8 h-8 fill-amber-500 text-amber-500" />
              </div>
              <h3 className="text-3xl font-extrabold text-stone-900">5.0 / 5.0</h3>
              <p className="text-xs text-stone-500 mt-1">Google İşletme Puanı (4 Değerlendirme)</p>
              
              <div className="w-full bg-white rounded-xl p-3 border border-stone-200 mt-4 text-left text-xs text-stone-600 space-y-1">
                <div className="flex items-center justify-between font-semibold text-stone-800">
                  <span>Mağazada Alışveriş</span>
                  <span className="text-emerald-600">✓ Aktif</span>
                </div>
                <div className="flex items-center justify-between font-semibold text-stone-800">
                  <span>Hızlı Ziyaret</span>
                  <span className="text-emerald-600">✓ Aktif</span>
                </div>
                <div className="flex items-center justify-between font-semibold text-stone-800">
                  <span>Temassız NFC Ödeme</span>
                  <span className="text-emerald-600">✓ Aktif</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Floating Bottom Quick Action Bar for Mobile */}
      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 w-[92%] max-w-md bg-stone-900/95 backdrop-blur-md text-white py-2.5 px-4 rounded-2xl shadow-2xl z-40 flex items-center justify-between border border-stone-700">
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
          href="https://wa.me/905320532085?text=Merhaba%20Misbetyy%20Butik,%20siparis%20vermek%20istiyorum."
          target="_blank"
          rel="noreferrer"
          className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-3 py-1.5 rounded-xl flex items-center gap-1.5 shadow-sm"
        >
          <MessageCircle className="w-3.5 h-3.5" />
          <span>WhatsApp</span>
        </a>
      </div>

      {/* Product Detail / WhatsApp Order Modal */}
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
              <div className="text-right">
                <span className="text-xl font-extrabold text-stone-950">
                  {selectedProduct.discountPrice || selectedProduct.price} ₺
                </span>
                {selectedProduct.discountPrice && (
                  <span className="block text-[11px] text-stone-400 line-through">
                    {selectedProduct.price} ₺
                  </span>
                )}
              </div>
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

            <a
              href={`https://wa.me/905320532085?text=${formatWhatsAppMessage(
                selectedProduct,
                selectedSize,
                selectedColor
              )}`}
              target="_blank"
              rel="noreferrer"
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 shadow-md transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp ile Bilgi Al & Sipariş Ver
            </a>

            <p className="text-[10px] text-center text-stone-400 mt-2">
              Siparişiniz doğrudan Karatay / Konya mağazamıza iletilir.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
