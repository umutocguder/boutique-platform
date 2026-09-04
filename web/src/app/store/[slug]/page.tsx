"use client";

import { useState } from "react";
import { ShoppingBag, MessageCircle, Instagram, Sparkles, Check, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Product } from "@/types";

const STORE_PRODUCTS: Product[] = [
  {
    id: "p1",
    boutiqueId: "b1",
    title: "İpek Karışımlı Kruvaze Ceket",
    slug: "ipek-kruvaze-ceket",
    description: "Özel altın düğme detaylı, astarlı ve terzi işçiliği kesim. Şık ve zamansız.",
    price: 3250,
    discountPrice: 2750,
    category: "Ceket",
    sizes: ["S", "M", "L"],
    colors: ["Krem", "Siyah", "Taba"],
    inStock: true,
    isFeatured: true
  },
  {
    id: "p2",
    boutiqueId: "b1",
    title: "Piliseli Keten Palazzo Pantolon",
    slug: "keten-palazzo-pantolon",
    description: "Yüksek bel, dökümlü kumaş ve nefes alan %100 keten yapı.",
    price: 1850,
    category: "Pantolon",
    sizes: ["36", "38", "40"],
    colors: ["Taş", "Haki"],
    inStock: true,
    isFeatured: true
  },
  {
    id: "p3",
    boutiqueId: "b1",
    title: "Saten Askılı Gece Elbisesi",
    slug: "saten-gece-elbisesi",
    description: "Zarif sırt dekolteli, akıcı kumaş ve özel davet şıklığı.",
    price: 2400,
    discountPrice: 1950,
    category: "Elbise",
    sizes: ["XS", "S", "M"],
    colors: ["Zümrüt Yeşili", "Bordo"],
    inStock: true,
    isFeatured: true
  },
  {
    id: "p4",
    boutiqueId: "b1",
    title: "Oversize Poplin Gömlek",
    slug: "oversize-poplin-gomlek",
    description: "%100 pamuk, rahat kesim, manşet işlemeli modern gömlek.",
    price: 1450,
    category: "Gömlek",
    sizes: ["Standart"],
    colors: ["Beyaz", "Bebek Mavisi"],
    inStock: true,
    isFeatured: false
  }
];

export default function StorefrontPage() {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedSize, setSelectedSize] = useState<string>("");

  const categories = ["all", "Ceket", "Pantolon", "Elbise", "Gömlek"];

  const filteredProducts = selectedCategory === "all"
    ? STORE_PRODUCTS
    : STORE_PRODUCTS.filter(p => p.category === selectedCategory);

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 pb-20">
      {/* Store Header */}
      <header className="bg-stone-900 text-white py-12 px-4 text-center relative">
        <div className="max-w-3xl mx-auto">
          <Link 
            href="/"
            className="absolute top-4 left-4 text-xs text-stone-400 hover:text-white flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Yönetim Masası
          </Link>

          <span className="text-[11px] uppercase tracking-[0.25em] text-amber-300 font-medium">
            ÖZEL BUTİK VİTRİNİ
          </span>
          <h1 className="text-3xl sm:text-4xl font-serif font-bold tracking-tight mt-2">
            Maison Blanche
          </h1>
          <p className="text-xs sm:text-sm text-stone-300 mt-2 max-w-md mx-auto">
            Zamansız Zarafet & İtalyan Çizgisiyle Tasarlanan Kapsül Koleksiyonlar
          </p>

          <div className="flex items-center justify-center gap-4 mt-5">
            <a 
              href="https://instagram.com/maisonblanche.boutique" 
              target="_blank" 
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-stone-300 hover:text-white bg-white/10 px-3 py-1.5 rounded-full"
            >
              <Instagram className="w-3.5 h-3.5" />
              @maisonblanche.boutique
            </a>
            <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400 font-semibold bg-emerald-950/60 border border-emerald-800 px-3 py-1.5 rounded-full">
              <MessageCircle className="w-3.5 h-3.5" />
              Hızlı WhatsApp Siparişi
            </span>
          </div>
        </div>
      </header>

      {/* Categories Filter Tabs */}
      <div className="max-w-5xl mx-auto px-4 mt-8">
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                selectedCategory === cat
                  ? "bg-stone-900 text-white shadow-sm"
                  : "bg-white text-stone-600 border border-stone-200 hover:border-stone-400"
              }`}
            >
              {cat === "all" ? "Tüm Koleksiyon" : cat}
            </button>
          ))}
        </div>

        {/* Product Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mt-6">
          {filteredProducts.map((product) => (
            <div
              key={product.id}
              className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div className="p-4">
                <div className="aspect-[3/4] bg-stone-100 rounded-xl flex items-center justify-center text-stone-400 mb-4 relative overflow-hidden">
                  <ShoppingBag className="w-12 h-12 opacity-30" />
                  {product.discountPrice && (
                    <span className="absolute top-3 left-3 bg-rose-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-sm">
                      ÖZEL FİYAT
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-stone-500 mb-1">
                  <span>{product.category}</span>
                  <span className="text-emerald-700">Stokta Var</span>
                </div>

                <h3 className="font-bold text-base text-stone-900 line-clamp-1">{product.title}</h3>
                <p className="text-xs text-stone-500 mt-1 line-clamp-2 leading-relaxed">{product.description}</p>

                <div className="mt-3 flex items-baseline gap-2">
                  {product.discountPrice ? (
                    <>
                      <span className="text-lg font-extrabold text-stone-900">{product.discountPrice} ₺</span>
                      <span className="text-xs text-stone-400 line-through">{product.price} ₺</span>
                    </>
                  ) : (
                    <span className="text-lg font-extrabold text-stone-900">{product.price} ₺</span>
                  )}
                </div>
              </div>

              <div className="p-4 pt-0">
                <button
                  onClick={() => {
                    setSelectedProduct(product);
                    setSelectedSize(product.sizes[0] || "");
                  }}
                  className="w-full py-2.5 bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  İncele & Sipariş Ver
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Product Detail / WhatsApp Order Modal */}
      {selectedProduct && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl relative">
            <button
              onClick={() => setSelectedProduct(null)}
              className="absolute top-4 right-4 text-stone-400 hover:text-stone-700 font-bold"
            >
              ✕
            </button>

            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
              {selectedProduct.category}
            </span>
            <h3 className="text-xl font-bold text-stone-900 mt-1">{selectedProduct.title}</h3>
            <p className="text-xs text-stone-600 mt-2 leading-relaxed">{selectedProduct.description}</p>

            <div className="my-4 p-3 bg-stone-50 rounded-xl flex items-center justify-between border border-stone-200">
              <span className="text-xs text-stone-600 font-medium">Satış Fiyatı:</span>
              <span className="text-lg font-bold text-stone-900">
                {selectedProduct.discountPrice || selectedProduct.price} ₺
              </span>
            </div>

            {/* Beden Seçimi */}
            <div className="mb-4">
              <label className="block text-xs font-bold text-stone-700 mb-1.5">Beden Seçimi</label>
              <div className="flex gap-2">
                {selectedProduct.sizes.map((size) => (
                  <button
                    key={size}
                    onClick={() => setSelectedSize(size)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                      selectedSize === size
                        ? "bg-stone-900 text-white border-stone-900"
                        : "bg-white text-stone-700 border-stone-200 hover:border-stone-400"
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>

            <a
              href={`https://wa.me/905074902605?text=${encodeURIComponent(
                `Merhaba Maison Blanche! Web sitenizden "${selectedProduct.title}" (Beden: ${selectedSize}) siparişi vermek istiyorum.`
              )}`}
              target="_blank"
              rel="noreferrer"
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp ile Hızlı Sipariş Tamamla
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
