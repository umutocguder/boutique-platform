/**
 * Created by 11hopem (11 Hopem Software Ltd. Şti.)
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11 Hopem Software Proprietary License.
 */

"use client";

import { useState, useEffect, useMemo } from "react";
import { 
  ShoppingBag, 
  MessageCircle, 
  Instagram, 
  Sparkles, 
  MapPin, 
  Clock, 
  Phone, 
  Star, 
  ShieldCheck, 
  Truck, 
  Search, 
  X, 
  Check, 
  ArrowRight, 
  RefreshCw,
  Eye,
  SlidersHorizontal,
  ChevronRight
} from "lucide-react";
import { 
  getBoutiqueSettings, 
  getStoreProducts, 
  calculateDiscountPercent, 
  StoreProduct, 
  BoutiqueSettings,
  DEFAULT_BOUTIQUE_SETTINGS,
  DEFAULT_STORE_PRODUCTS 
} from "@/lib/store-service";
import { logger } from "@/telemetry/logger";
import { isValidShopierUrl } from "@/lib/security";

export default function StorefrontView() {
  const [settings, setSettings] = useState<BoutiqueSettings>(DEFAULT_BOUTIQUE_SETTINGS);
  const [products, setProducts] = useState<StoreProduct[]>(DEFAULT_STORE_PRODUCTS);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedProduct, setSelectedProduct] = useState<StoreProduct | null>(null);
  const [selectedSize, setSelectedSize] = useState<string>("");
  const [selectedColor, setSelectedColor] = useState<string>("");
  const [copiedShopier, setCopiedShopier] = useState(false);

  // Load dynamic settings and products from store-service
  useEffect(() => {
    const loadStoreData = () => {
      setSettings(getBoutiqueSettings());
      setProducts(getStoreProducts());
    };

    loadStoreData();
    logger.trackPageView("storefront", { boutique: "Miss Betyy Butik" });

    const handleUpdate = () => {
      loadStoreData();
    };

    window.addEventListener("misbetyy_store_updated", handleUpdate);
    return () => window.removeEventListener("misbetyy_store_updated", handleUpdate);
  }, []);

  // Category list derived from products
  const categories = useMemo(() => {
    const rawCategories = Array.from(new Set(products.map((p) => p.category)));
    return ["all", ...rawCategories, "İndirimdekiler"];
  }, [products]);

  // Filtered products based on category and live search query
  const filteredProducts = useMemo(() => {
    let result = products;

    if (selectedCategory === "İndirimdekiler") {
      result = result.filter((p) => p.discountPrice && p.discountPrice < p.price);
    } else if (selectedCategory !== "all") {
      result = result.filter((p) => p.category.toLowerCase() === selectedCategory.toLowerCase());
    }

    if (searchQuery.trim() !== "") {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter((p) => 
        p.title.toLowerCase().includes(q) || 
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        (p.colors && p.colors.some((c) => c.toLowerCase().includes(q)))
      );
    }

    return result;
  }, [products, selectedCategory, searchQuery]);

  // Handle Search Input Change
  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setSearchQuery(val);
    if (val.trim().length >= 3) {
      logger.trackSearch(val, filteredProducts.length);
    }
  };

  // Handle Category Click
  const handleCategorySelect = (cat: string) => {
    setSelectedCategory(cat);
    logger.trackCategoryFilter(cat);
  };

  // Handle Quick View Modal Open
  const handleOpenQuickView = (product: StoreProduct) => {
    setSelectedProduct(product);
    setSelectedSize(product.sizes && product.sizes.length > 0 ? product.sizes[0] : "");
    setSelectedColor(product.colors && product.colors.length > 0 ? product.colors[0] : "");
    logger.trackProductView(product.id, product.title, product.discountPrice || product.price);
  };

  // Handle Shopier Direct Checkout
  const handleShopierClick = (product: StoreProduct) => {
    const url = product.shopierUrl;
    if (isValidShopierUrl(url)) {
      logger.trackShopierRedirect(product.id, url, product.discountPrice || product.price);
      window.open(url, "_blank", "noopener,noreferrer");
    } else {
      window.open("https://www.shopier.com/misbetyy", "_blank", "noopener,noreferrer");
    }
  };

  // Handle WhatsApp Order Trigger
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
      `Merhaba Miss Betyy Butik! 👋\n\nWeb sitenizden "${product.title}"${sizeText}${colorText} ürününüzü inceledim (Fiyat: ${price} ₺). Beden/stok durumu ve sipariş hakkında bilgi alabilir miyim?`
    );

    const cleanNumber = settings.whatsappNumber.replace(/[^0-9]/g, "");
    window.open(`https://wa.me/${cleanNumber}?text=${msg}`, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="min-h-screen bg-[#fafaf9] text-stone-900 font-sans selection:bg-stone-900 selection:text-white pb-24">
      {/* 1. TOP ANNOUNCEMENT BAR (Zirkon Campaign Bar) */}
      {settings.announcement?.enabled && (
        <div className="bg-[#831843] text-rose-50 text-[11px] sm:text-xs py-2 px-4 border-b border-rose-950/40 relative z-50">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 tracking-wide font-medium">
            <div className="flex items-center gap-2 mx-auto sm:mx-0">
              {settings.announcement.badge && (
                <span className="bg-white text-[#831843] text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full tracking-wider animate-pulse">
                  {settings.announcement.badge}
                </span>
              )}
              <span>{settings.announcement.text}</span>
            </div>
            {settings.announcement.linkText && (
              <a
                href={settings.announcement.linkUrl || "https://www.shopier.com/misbetyy"}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden md:inline-flex items-center gap-1 hover:underline text-amber-200 font-semibold"
              >
                {settings.announcement.linkText} ↗
              </a>
            )}
          </div>
        </div>
      )}

      {/* 2. SCROLLING MARQUEE TICKER (Zirkon Fashion Ribbon) */}
      {settings.ticker?.enabled && (
        <div className="bg-stone-900 text-stone-300 py-1.5 overflow-hidden border-b border-stone-800 text-[11px] tracking-wider font-medium">
          <div className="whitespace-nowrap flex gap-8 animate-pulse">
            <span className="inline-block px-4">{settings.ticker.text}</span>
            <span className="inline-block px-4">{settings.ticker.text}</span>
            <span className="inline-block px-4">{settings.ticker.text}</span>
          </div>
        </div>
      )}

      {/* 3. STORE HEADER (Zirkon Clean White Header) */}
      <header className="bg-white border-b border-stone-200 sticky top-0 z-40 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Top Bar: Store Contact & Quick Channels */}
          <div className="flex items-center justify-between py-3 border-b border-stone-100 text-xs text-stone-600">
            <div className="flex items-center gap-3 sm:gap-4">
              <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200/60">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                {settings.openingHours}
              </span>
              <span className="hidden sm:inline text-stone-300">|</span>
              <a 
                href={`tel:${settings.phone.replace(/[^0-9]/g, '')}`} 
                className="hidden sm:flex items-center gap-1.5 hover:text-stone-900 font-medium transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-stone-500" />
                {settings.phone}
              </a>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <a
                href={`https://instagram.com/${settings.instagramHandle}`}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-pink-600 transition-colors p-1.5"
                title="Instagram"
              >
                <Instagram className="w-4 h-4" />
              </a>

              <a
                href={`https://wa.me/${settings.whatsappNumber.replace(/[^0-9]/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all shadow-xs"
              >
                <MessageCircle className="w-3.5 h-3.5 fill-white" />
                <span className="hidden xs:inline">WhatsApp Sipariş</span>
              </a>

              <a
                href="https://www.shopier.com/misbetyy"
                target="_blank"
                rel="noopener noreferrer"
                className="bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all shadow-xs"
              >
                <ShoppingBag className="w-3.5 h-3.5 fill-white" />
                <span>Shopier Mağaza</span>
              </a>
            </div>
          </div>

          {/* Center Brand Identity (Zirkon Luxury Logo) */}
          <div className="py-6 sm:py-8 text-center">
            <a href="/" className="inline-block group">
              <span className="text-3xl sm:text-4xl lg:text-5xl font-serif font-black tracking-tight text-stone-950 block transition-transform group-hover:scale-101">
                {settings.name.toUpperCase()}
              </span>
              <div className="flex items-center justify-center gap-2 mt-1.5 text-stone-400">
                <div className="h-[1px] w-8 bg-stone-300"></div>
                <span className="text-[10px] sm:text-xs uppercase tracking-[0.3em] font-semibold text-stone-500">
                  HAUTE COUTURE & FASHION
                </span>
                <div className="h-[1px] w-8 bg-stone-300"></div>
              </div>
            </a>
          </div>

          {/* Interactive Live Search Bar */}
          <div className="pb-4 max-w-xl mx-auto">
            <div className="relative">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={handleSearchChange}
                placeholder="Elbise, takım, gömlek veya renk ara... (Örn: Çiçekli, Keten, Bordo)"
                className="w-full pl-10 pr-9 py-2.5 text-xs sm:text-sm bg-stone-100 hover:bg-stone-100/80 focus:bg-white border border-stone-200 focus:border-stone-900 rounded-full outline-none transition-all placeholder:text-stone-400 text-stone-900"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Category Navigation Pills (Zirkon Category Strip) */}
          <nav className="flex items-center justify-center gap-1.5 sm:gap-2 pb-3 overflow-x-auto no-scrollbar text-xs font-semibold uppercase tracking-wider">
            {categories.map((cat) => {
              const isSelected = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => handleCategorySelect(cat)}
                  className={`px-3.5 py-1.5 rounded-full transition-all whitespace-nowrap cursor-pointer ${
                    isSelected
                      ? "bg-stone-900 text-white shadow-xs"
                      : "bg-stone-100 text-stone-600 hover:bg-stone-200/70 hover:text-stone-900"
                  }`}
                >
                  {cat === "all" ? "TÜM ÜRÜNLER" : cat}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* 4. HERO SHOWCASE PROMOTIONAL BANNERS (Zirkon Style Cards) */}
      {selectedCategory === "all" && !searchQuery && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {settings.showcases?.map((banner) => (
              <div
                key={banner.id}
                onClick={() => handleCategorySelect(banner.category)}
                className="group relative rounded-2xl overflow-hidden cursor-pointer shadow-xs border border-stone-200/70 bg-stone-900 h-52 sm:h-64"
              >
                <img
                  src={banner.imageUrl}
                  alt={banner.title}
                  className="w-full h-full object-cover object-center opacity-85 group-hover:scale-105 group-hover:opacity-90 transition-all duration-700 ease-out"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-5 flex flex-col justify-end text-white">
                  <span className="inline-block text-[10px] font-bold tracking-widest uppercase bg-rose-600/90 text-white px-2 py-0.5 rounded w-max mb-1.5">
                    {banner.badge}
                  </span>
                  <h3 className="text-lg font-serif font-bold tracking-tight text-white group-hover:text-amber-200 transition-colors">
                    {banner.title}
                  </h3>
                  <p className="text-xs text-stone-300 mt-0.5 line-clamp-1">
                    {banner.subtitle}
                  </p>
                  <div className="flex items-center gap-1 text-xs font-semibold text-amber-300 mt-2">
                    <span>{banner.actionText}</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 5. MAIN PRODUCT CATALOG GRID (Zirkon Butik Style Cards) */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10">
        <div className="flex items-center justify-between mb-6 pb-2 border-b border-stone-200">
          <div>
            <h2 className="text-xl sm:text-2xl font-serif font-bold text-stone-950">
              {selectedCategory === "all" ? "Öne Çıkan Koleksiyon" : selectedCategory}
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              {filteredProducts.length} adet seçkin ürün listeleniyor
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-stone-400 font-medium hidden sm:inline">
              Shopier 3D Secure Güvencesiyle
            </span>
          </div>
        </div>

        {/* Product Cards Grid */}
        {filteredProducts.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-2xl border border-stone-200 p-8">
            <ShoppingBag className="w-12 h-12 mx-auto text-stone-300 mb-3" />
            <h3 className="text-lg font-semibold text-stone-800">Ürün Bulunamadı</h3>
            <p className="text-xs text-stone-500 mt-1 max-w-sm mx-auto">
              Arama kriterlerinize uygun ürün bulunamadı. Lütfen farklı bir kelime deneyin veya filtreyi sıfırlayın.
            </p>
            <button
              onClick={() => {
                setSelectedCategory("all");
                setSearchQuery("");
              }}
              className="mt-4 bg-stone-900 text-white px-4 py-2 rounded-full text-xs font-semibold hover:bg-stone-800 transition-colors"
            >
              Tüm Ürünleri Göster
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">
            {filteredProducts.map((product) => {
              const discountPct = calculateDiscountPercent(product.price, product.discountPrice);

              return (
                <div
                  key={product.id}
                  className="group bg-white rounded-xl sm:rounded-2xl border border-stone-200/80 overflow-hidden shadow-xs hover:shadow-xl transition-all duration-300 flex flex-col justify-between"
                >
                  {/* Image Container with Badges */}
                  <div className="relative aspect-[3/4] bg-stone-100 overflow-hidden cursor-pointer">
                    <img
                      src={product.imageUrl || "/products/uclu-takim.jpg"}
                      alt={product.title}
                      className="w-full h-full object-cover object-top group-hover:scale-106 transition-transform duration-500 ease-out"
                      onClick={() => handleOpenQuickView(product)}
                    />

                    {/* Zirkon Badges (Top-Left) */}
                    <div className="absolute top-2.5 left-2.5 flex flex-col gap-1.5 z-10">
                      {/* Free Shipping Badge */}
                      <span className="bg-emerald-600 text-white text-[9px] sm:text-[10px] font-extrabold uppercase px-2 py-0.5 rounded shadow-xs tracking-wider">
                        KARGO BEDAVA
                      </span>

                      {/* Discount Percentage Badge */}
                      {discountPct && (
                        <span className="bg-[#831843] text-white text-[9px] sm:text-[10px] font-extrabold uppercase px-2 py-0.5 rounded shadow-xs tracking-wider">
                          -%{discountPct} İNDİRİM
                        </span>
                      )}

                      {/* New / Featured Badge */}
                      {product.isFeatured && !discountPct && (
                        <span className="bg-amber-600 text-white text-[9px] sm:text-[10px] font-extrabold uppercase px-2 py-0.5 rounded shadow-xs tracking-wider">
                          YENİ SEZON
                        </span>
                      )}
                    </div>

                    {/* Quick View Hover Button */}
                    <button
                      onClick={() => handleOpenQuickView(product)}
                      className="absolute inset-x-3 bottom-3 bg-stone-900/90 hover:bg-stone-900 text-white text-xs font-semibold py-2 rounded-lg opacity-0 group-hover:opacity-100 transition-all duration-200 flex items-center justify-center gap-1.5 backdrop-blur-xs shadow-md"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Hızlı İncele
                    </button>
                  </div>

                  {/* Card Content */}
                  <div className="p-3 sm:p-4 flex flex-col flex-1 justify-between gap-3">
                    <div>
                      {/* Category Label */}
                      <span className="text-[10px] sm:text-[11px] font-bold text-stone-400 uppercase tracking-widest block">
                        {product.category}
                      </span>

                      {/* Title */}
                      <h3 
                        onClick={() => handleOpenQuickView(product)}
                        className="text-xs sm:text-sm font-semibold text-stone-900 mt-1 line-clamp-2 cursor-pointer hover:text-stone-600 transition-colors"
                      >
                        {product.title}
                      </h3>

                      {/* Available Sizes Pills */}
                      {product.sizes && product.sizes.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {product.sizes.slice(0, 4).map((size) => (
                            <span 
                              key={size}
                              className="text-[9px] text-stone-500 bg-stone-100 px-1.5 py-0.5 rounded border border-stone-200/60 font-mono"
                            >
                              {size}
                            </span>
                          ))}
                          {product.sizes.length > 4 && (
                            <span className="text-[9px] text-stone-400 py-0.5 font-mono">
                              +{product.sizes.length - 4}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Price & Action Section */}
                    <div>
                      <div className="flex items-baseline gap-2 mb-3">
                        {product.discountPrice ? (
                          <>
                            <span className="text-base sm:text-lg font-extrabold text-[#831843]">
                              {product.discountPrice.toLocaleString("tr-TR")} ₺
                            </span>
                            <span className="text-xs text-stone-400 line-through">
                              {product.price.toLocaleString("tr-TR")} ₺
                            </span>
                          </>
                        ) : (
                          <span className="text-base sm:text-lg font-extrabold text-stone-950">
                            {product.price.toLocaleString("tr-TR")} ₺
                          </span>
                        )}
                      </div>

                      {/* Direct Buttons: Shopier & WhatsApp */}
                      <div className="grid grid-cols-4 gap-1.5">
                        <button
                          onClick={() => handleShopierClick(product)}
                          className="col-span-3 bg-stone-900 hover:bg-stone-800 text-white py-2 px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                          title="Shopier Güvenli Ödeme Sayfasına Git"
                        >
                          <ShoppingBag className="w-3.5 h-3.5 text-amber-400" />
                          <span className="truncate">Shopier ile Al</span>
                        </button>

                        <button
                          onClick={() => handleWhatsAppOrder(product, product.sizes?.[0] || "", product.colors?.[0] || "")}
                          className="col-span-1 bg-emerald-600 hover:bg-emerald-700 text-white py-2 rounded-lg flex items-center justify-center transition-colors cursor-pointer shadow-xs"
                          title="WhatsApp ile Sipariş Ver / Bilgi Al"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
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

      {/* 6. TRUST & ASSURANCE BADGES STRIP (Zirkon Guarantee Strip) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-16">
        <div className="bg-white rounded-2xl border border-stone-200/90 p-6 sm:p-8 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 text-stone-800">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-stone-950">Shopier 3D Secure</h4>
              <p className="text-xs text-stone-500 mt-0.5">256-Bit SSL güvencesiyle BDDK onaylı kartlı ödeme</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 shrink-0">
              <Truck className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-stone-950">Aynı Gün Hızlı Kargo</h4>
              <p className="text-xs text-stone-500 mt-0.5">Tüm Türkiye'ye özenle paketlenmiş sigortalı gönderim</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-stone-950">%100 Orijinal Ürün</h4>
              <p className="text-xs text-stone-500 mt-0.5">Konya Karatay mağazamızdan birebir butik dikim ve kalite</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600 shrink-0">
              <MessageCircle className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-stone-950">WhatsApp Canlı Destek</h4>
              <p className="text-xs text-stone-500 mt-0.5">Beden, boy ve kombin sorularınız için anında yanıt</p>
            </div>
          </div>
        </div>
      </section>

      {/* 7. PHYSICAL BOUTIQUE LOCATION & GOOGLE MAPS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-12">
        <div className="bg-stone-900 text-white rounded-2xl p-6 sm:p-8 relative overflow-hidden shadow-lg border border-stone-800">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
            <div>
              <span className="text-amber-400 text-xs font-bold uppercase tracking-widest mb-2 block">
                Fiziki Mağazamız & Konum
              </span>
              <h3 className="text-2xl sm:text-3xl font-serif font-bold text-white tracking-tight">
                {settings.name} Karatay Mağazası
              </h3>
              <p className="text-xs sm:text-sm text-stone-300 mt-3 leading-relaxed">
                {settings.description}
              </p>

              <div className="space-y-2.5 mt-5 text-xs sm:text-sm text-stone-300">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{settings.address}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>{settings.openingHours}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-emerald-400 shrink-0" />
                  <a href={`tel:${settings.phone.replace(/[^0-9]/g, '')}`} className="hover:text-white underline">
                    {settings.phone}
                  </a>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 mt-6">
                <a
                  href={settings.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-white text-stone-950 hover:bg-stone-100 px-4 py-2.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-colors"
                >
                  <MapPin className="w-3.5 h-3.5 text-rose-600" />
                  Google Haritalar'da Aç ↗
                </a>

                <a
                  href={`https://instagram.com/${settings.instagramHandle}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-pink-600/20 text-pink-300 border border-pink-500/40 hover:bg-pink-600/30 px-4 py-2.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <Instagram className="w-3.5 h-3.5" />
                  @{settings.instagramHandle}
                </a>
              </div>
            </div>

            {/* Google Maps Embed Card */}
            <div className="bg-stone-800/80 rounded-xl p-5 border border-stone-700/60">
              <div className="flex items-center justify-between border-b border-stone-700 pb-3 mb-4">
                <div>
                  <div className="flex items-center gap-1 text-amber-400">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-amber-400" />
                    ))}
                    <span className="font-bold text-white text-xs ml-1">5.0</span>
                  </div>
                  <span className="text-[11px] text-stone-400">Google Haritalar Doğrulanmış İşletme</span>
                </div>
                <span className="bg-emerald-500/20 text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded border border-emerald-500/30">
                  Açık
                </span>
              </div>
              <p className="text-xs text-stone-300 italic mb-4">
                "Konya Karatay Sarıyakup'ta en kaliteli kadın giyim takımları, abiyeler ve şık kombinler için mağazamıza davetlisiniz."
              </p>
              <a
                href={settings.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full bg-stone-700 hover:bg-stone-600 text-stone-200 py-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <span>Yol Tarifi Al (Karatay / Konya)</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 8. QUICK VIEW MODAL (Hızlı İncele) */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div 
            className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl border border-stone-200 max-h-[90vh] flex flex-col md:flex-row relative"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close Button */}
            <button
              onClick={() => setSelectedProduct(null)}
              className="absolute right-3.5 top-3.5 z-10 bg-white/80 hover:bg-white text-stone-700 hover:text-stone-950 p-2 rounded-full shadow-xs border border-stone-200 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Product Image */}
            <div className="md:w-1/2 aspect-[3/4] md:aspect-auto bg-stone-100 relative">
              <img
                src={selectedProduct.imageUrl || "/products/uclu-takim.jpg"}
                alt={selectedProduct.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute top-3 left-3 flex flex-col gap-1">
                <span className="bg-emerald-600 text-white text-[10px] font-extrabold uppercase px-2 py-0.5 rounded shadow-xs">
                  KARGO BEDAVA
                </span>
                {calculateDiscountPercent(selectedProduct.price, selectedProduct.discountPrice) && (
                  <span className="bg-[#831843] text-white text-[10px] font-extrabold uppercase px-2 py-0.5 rounded shadow-xs">
                    -%{calculateDiscountPercent(selectedProduct.price, selectedProduct.discountPrice)} İNDİRİM
                  </span>
                )}
              </div>
            </div>

            {/* Product Details & Actions */}
            <div className="md:w-1/2 p-6 flex flex-col justify-between overflow-y-auto">
              <div>
                <span className="text-[11px] font-bold text-stone-400 uppercase tracking-widest">
                  {selectedProduct.category}
                </span>

                <h3 className="text-lg font-serif font-bold text-stone-900 mt-1">
                  {selectedProduct.title}
                </h3>

                {/* Price */}
                <div className="flex items-baseline gap-2.5 mt-2">
                  {selectedProduct.discountPrice ? (
                    <>
                      <span className="text-xl font-extrabold text-[#831843]">
                        {selectedProduct.discountPrice.toLocaleString("tr-TR")} ₺
                      </span>
                      <span className="text-xs text-stone-400 line-through">
                        {selectedProduct.price.toLocaleString("tr-TR")} ₺
                      </span>
                    </>
                  ) : (
                    <span className="text-xl font-extrabold text-stone-950">
                      {selectedProduct.price.toLocaleString("tr-TR")} ₺
                    </span>
                  )}
                </div>

                {/* Description */}
                <p className="text-xs text-stone-600 mt-3 leading-relaxed">
                  {selectedProduct.description}
                </p>

                {/* Sizes Selector */}
                {selectedProduct.sizes && selectedProduct.sizes.length > 0 && (
                  <div className="mt-4">
                    <label className="text-xs font-bold text-stone-800 block mb-1.5">
                      Beden Seçimi: <span className="font-normal text-stone-500">{selectedSize}</span>
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedProduct.sizes.map((size) => (
                        <button
                          key={size}
                          onClick={() => setSelectedSize(size)}
                          className={`px-3 py-1.5 text-xs rounded-lg font-medium border transition-colors cursor-pointer ${
                            selectedSize === size
                              ? "border-stone-900 bg-stone-900 text-white"
                              : "border-stone-200 bg-stone-50 text-stone-700 hover:border-stone-400"
                          }`}
                        >
                          {size}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Colors Selector */}
                {selectedProduct.colors && selectedProduct.colors.length > 0 && (
                  <div className="mt-4">
                    <label className="text-xs font-bold text-stone-800 block mb-1.5">
                      Renk: <span className="font-normal text-stone-500">{selectedColor}</span>
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedProduct.colors.map((color) => (
                        <button
                          key={color}
                          onClick={() => setSelectedColor(color)}
                          className={`px-2.5 py-1 text-xs rounded-full border transition-colors cursor-pointer ${
                            selectedColor === color
                              ? "border-stone-900 bg-stone-900 text-white"
                              : "border-stone-200 bg-stone-50 text-stone-700 hover:border-stone-400"
                          }`}
                        >
                          {color}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="space-y-2 pt-6 mt-4 border-t border-stone-100">
                <button
                  onClick={() => handleShopierClick(selectedProduct)}
                  className="w-full bg-stone-900 hover:bg-stone-800 text-white py-3 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-md"
                >
                  <ShoppingBag className="w-4 h-4 text-amber-400" />
                  <span>Shopier ile Güvenli Satın Al (3D Secure)</span>
                </button>

                <button
                  onClick={() => handleWhatsAppOrder(selectedProduct, selectedSize, selectedColor)}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-md"
                >
                  <MessageCircle className="w-4 h-4 fill-white" />
                  <span>WhatsApp ile Sipariş Ver</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 9. BOTTOM FOOTER */}
      <footer className="mt-20 border-t border-stone-200 pt-8 pb-12 text-center text-xs text-stone-500 max-w-7xl mx-auto px-4">
        <p className="font-medium text-stone-700">
          © 2026 {settings.name} — Konya Karatay Kadın Butiği. Tüm hakları saklıdır.
        </p>
        <p className="mt-1 text-[11px] text-stone-400">
          Tüm kredi kartı ve banka kartı ödemeleri 256-Bit SSL güvencesiyle Shopier altyapısı üzerinden BDDK lisanslı bankalarla tamamlanmaktadır.
        </p>
      </footer>
    </div>
  );
}
