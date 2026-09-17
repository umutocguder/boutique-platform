/**
 * Created by 11hopem (11 Hopem Software Ltd. Şti.)
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11 Hopem Software Proprietary License.
 */

"use client";

import { useState, useEffect } from "react";
import { 
  ShoppingBag, 
  Palette, 
  Share2, 
  Sparkles, 
  Layout, 
  Instagram, 
  MessageCircle, 
  Plus, 
  Calendar, 
  Clock, 
  ExternalLink,
  Sliders,
  CheckCircle2,
  Copy,
  MapPin,
  Phone,
  Star,
  CreditCard,
  Wifi,
  Edit3,
  Package,
  Truck,
  TrendingUp,
  RefreshCw,
  User,
  AlertCircle,
  Mail,
  Lock,
  LogOut
} from "lucide-react";
import Link from "next/link";
import { Boutique, Product, ThemePreset, SocialPost, Order } from "@/types";

const INITIAL_BOUTIQUE: Boutique = {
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

const INITIAL_PRODUCTS: Product[] = [
  {
    id: "mb-01",
    boutiqueId: "b_misbetyy",
    title: "Saten Dökümlü Kuşaklı Abiye Elbise",
    slug: "saten-dokumlu-kusakli-abiye-elbise",
    description: "Özel davetler ve cemiyetler için dökümlü ithal saten kumaş, kuşak ve gizli fermuar detayı.",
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
    description: "Nefes alan doğal keten kumaş. Yüksek bel palazzo pantolon ve kruvaze düğmeli yelek.",
    price: 2150,
    discountPrice: 1750,
    category: "Takım & Ceket",
    sizes: ["S", "M", "L", "XL"],
    colors: ["Taş", "Krem", "Haki"],
    inStock: true,
    isFeatured: true
  },
  {
    id: "mb-03",
    boutiqueId: "b_misbetyy",
    title: "Oversize Klasik Kuşaklı Trençkot",
    slug: "oversize-klasik-kusakli-trenckot",
    description: "Su itici lüks gabardin kumaş, apolet detayları, astarlı yapı ve geniş kemer tokası.",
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
    colors: ["Mavi Çizgili", "Pembe Çizgili"],
    inStock: true,
    isFeatured: false
  }
];

const INITIAL_POSTS: SocialPost[] = [
  {
    id: "post1",
    boutiqueId: "b_misbetyy",
    platform: "instagram",
    caption: "Yeni sezonun en göz alıcı parçası: Saten Dökümlü Abiye Elbisemiz Konya Karatay mağazamızda ve web vitrinimizde yayında! 💚 Hızlı ziyaret ve deneme için mağazamıza bekliyoruz. WhatsApp üzerinden de sipariş verebilirsiniz.",
    hashtags: ["misbetyy", "konyabutik", "karataybutik", "abiyeelbise", "konyamoda"],
    status: "scheduled",
    scheduledAt: "Bugün 18:30"
  },
  {
    id: "post2",
    boutiqueId: "b_misbetyy",
    platform: "instagram",
    caption: "Keten İkili Takımımızın duruşu ve zarafeti! Mağazamızda NFC temassız veya kredi kartı ile güvenle alışveriş yapabilirsiniz. ✨",
    hashtags: ["misbetyybutik", "ketentakim", "yazmodasi", "konyagiyim"],
    status: "draft"
  }
];

export default function DashboardPage() {
  const [activeTab, setActiveTab] = useState<"store" | "orders" | "branding" | "social" | "google">("store");
  const [boutique, setBoutique] = useState<Boutique>(INITIAL_BOUTIQUE);
  const [selectedTheme, setSelectedTheme] = useState<ThemePreset>("luxury");
  const [brandColor, setBrandColor] = useState("#1A1A1A");
  const [accentColor, setAccentColor] = useState("#D4AF37");
  const [copiedCaptionId, setCopiedCaptionId] = useState<string | null>(null);

  // Orders desk state
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  const fetchOrders = async () => {
    setOrdersLoading(true);
    try {
      const res = await fetch("/api/orders");
      if (res.ok) {
        const data = await res.json();
        if (data.orders) {
          setOrders(data.orders);
        }
      }
    } catch (e) {
      console.error("Failed to fetch orders", e);
    } finally {
      setOrdersLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const updateOrderStatus = async (orderNumber: string, status: Order["orderStatus"]) => {
    try {
      const res = await fetch("/api/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNumber, orderStatus: status })
      });
      if (res.ok) {
        setOrders((prev) =>
          prev.map((o) =>
            o.orderNumber === orderNumber ? { ...o, orderStatus: status } : o
          )
        );
      }
    } catch (e) {
      console.error("Failed to update status", e);
    }
  };

  // Social AI Generator state
  const [aiProduct, setAiProduct] = useState("Saten Dökümlü Abiye Elbise");
  const [aiTone, setAiTone] = useState("Zarif & Samimi Butik Dili");
  const [generatedCaption, setGeneratedCaption] = useState("");

  const handleGenerateCaption = () => {
    setGeneratedCaption(
      `Misbetyy Butik'te zarafetin yeni tanımı: ${aiProduct}! ✨ Özel davetlerinizde ve günlük kombinlerinizde stilinizi ön plana çıkaracak bu eşsiz parça Karatay / Konya mağazamızda sizleri bekliyor. Kapanış saatimiz 20:00'ye kadar mağazamızda deneyebilir veya bio'daki WhatsApp linkimizden anında sipariş verebilirsiniz! 🤍 #misbetyy #konyabutik`
    );
  };

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState(false);

  useEffect(() => {
    const authSession = sessionStorage.getItem("misbetyy_admin_auth");
    if (authSession === "true") {
      setIsAuthenticated(true);
    }
  }, []);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput === "2026" || pinInput === "betyy2026") {
      setIsAuthenticated(true);
      sessionStorage.setItem("misbetyy_admin_auth", "true");
      setPinError(false);
    } else {
      setPinError(true);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem("misbetyy_admin_auth");
    setIsAuthenticated(false);
    setPinInput("");
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCaptionId(id);
    setTimeout(() => setCopiedCaptionId(null), 2000);
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-stone-900 text-stone-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-stone-950 border border-stone-800 rounded-3xl p-8 shadow-2xl text-center space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-amber-400 text-stone-950 mx-auto flex items-center justify-center shadow-lg">
            <Lock className="w-8 h-8" />
          </div>

          <div>
            <h1 className="text-2xl font-bold font-serif text-white">Miss Betyy Butik</h1>
            <p className="text-xs text-stone-400 mt-1">
              Yönetim & Tasarım Masası — Yetkili Girişi
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4 text-left">
            <div>
              <label className="block text-xs font-bold text-stone-300 mb-1.5">
                Yönetici Giriş PIN Kodu
              </label>
              <input
                type="password"
                placeholder="••••"
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value);
                  setPinError(false);
                }}
                className="w-full bg-stone-900 border border-stone-700 rounded-xl px-4 py-3 text-white text-center tracking-widest font-mono text-lg focus:outline-none focus:border-amber-400"
                autoFocus
              />
              {pinError && (
                <p className="text-xs text-rose-400 mt-1.5 text-center font-medium">
                  Hatalı PIN kodu. Lütfen tekrar deneyiniz.
                </p>
              )}
            </div>

            <button
              type="submit"
              className="w-full py-3 bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold text-sm rounded-xl transition-all shadow-md"
            >
              Yönetim Masasına Giriş Yap
            </button>
          </form>

          <div className="pt-2 border-t border-stone-800 flex items-center justify-between text-[11px] text-stone-500">
            <Link href="/" className="hover:text-stone-300 transition-colors">
              ← Butik Vitrinine Dön
            </Link>
            <span>Güvenli Oturum</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      {/* Top Navbar */}
      <header className="bg-white border-b border-stone-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-stone-900 text-amber-400 flex items-center justify-center font-bold text-lg shadow-sm">
              M
            </div>
            <div>
              <h1 className="font-bold text-base leading-tight flex items-center gap-2">
                {boutique.name}
                <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full">
                  Canlıda
                </span>
              </h1>
              <p className="text-xs text-stone-500">
                {boutique.address ? `${boutique.city} • Yönetim ve Tasarım Masası` : "Butik Yönetim Masası"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-xl">
              <button
                onClick={() => setActiveTab("store")}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  activeTab === "store" ? "bg-white text-stone-900 shadow-sm" : "text-stone-600 hover:text-stone-900"
                }`}
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Vitrin</span>
              </button>

              <button
                onClick={() => setActiveTab("orders")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  activeTab === "orders" ? "bg-white text-stone-900 shadow-sm" : "text-stone-600 hover:text-stone-900"
                }`}
              >
                <Package className="w-3.5 h-3.5 text-indigo-600" />
                <span className="hidden sm:inline">Sipariş Masası</span>
                {orders.length > 0 && (
                  <span className="bg-indigo-600 text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full">
                    {orders.length}
                  </span>
                )}
              </button>

              <button
                onClick={() => setActiveTab("google")}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  activeTab === "google" ? "bg-white text-stone-900 shadow-sm" : "text-stone-600 hover:text-stone-900"
                }`}
              >
                <MapPin className="w-3.5 h-3.5 text-rose-500" />
                <span className="hidden sm:inline">Google İşletme</span>
              </button>

              <button
                onClick={() => setActiveTab("branding")}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  activeTab === "branding" ? "bg-white text-stone-900 shadow-sm" : "text-stone-600 hover:text-stone-900"
                }`}
              >
                <Palette className="w-3.5 h-3.5 text-amber-500" />
                <span className="hidden sm:inline">Marka Stüdyosu</span>
              </button>

              <button
                onClick={() => setActiveTab("social")}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  activeTab === "social" ? "bg-white text-stone-900 shadow-sm" : "text-stone-600 hover:text-stone-900"
                }`}
              >
                <Instagram className="w-3.5 h-3.5 text-pink-500" />
                <span className="hidden sm:inline">Sosyal Medya AI</span>
              </button>
            </div>

            <Link
              href="/"
              target="_blank"
              className="flex items-center gap-1.5 bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold px-3 py-2 rounded-xl transition-all shadow-sm"
            >
              <span>Canlı Vitrin</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>

            <button
              onClick={handleLogout}
              title="Güvenli Çıkış"
              className="flex items-center gap-1 bg-stone-100 hover:bg-rose-50 hover:text-rose-700 text-stone-600 text-xs font-bold px-3 py-2 rounded-xl transition-all border border-stone-200"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Çıkış</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 py-8">
        {/* TAB 1: STORE PREVIEW & CATALOG */}
        {activeTab === "store" && (
          <div className="space-y-6">
            {/* Quick Hero Banner */}
            <div className="bg-white rounded-3xl p-6 border border-stone-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div>
                <div className="inline-flex items-center gap-1.5 bg-amber-50 text-amber-800 border border-amber-200 px-3 py-1 rounded-full text-xs font-bold mb-2">
                  <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                  5.0 Google İşletme Puanı (4 Yorum) • Karatay / Konya
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold font-serif text-stone-900">
                  {boutique.name} Vitrini
                </h2>
                <p className="text-xs sm:text-sm text-stone-600 mt-1 max-w-xl">
                  {boutique.tagline} • Müşterileriniz doğrudan WhatsApp üzerinden beden seçip sipariş verebilir.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href={`/store/${boutique.slug}`}
                  target="_blank"
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-sm transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  Vitrine Git & WhatsApp Test Et
                </Link>
                <button
                  onClick={() => setActiveTab("google")}
                  className="px-4 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold rounded-xl flex items-center gap-2 transition-colors border border-stone-300"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Bilgileri Düzenle
                </button>
              </div>
            </div>

            {/* Product Showcase Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {INITIAL_PRODUCTS.map((prod) => (
                <div key={prod.id} className="bg-white rounded-2xl border border-stone-200 overflow-hidden p-4 shadow-sm flex flex-col justify-between">
                  <div>
                    <div className="aspect-[3/4] bg-stone-100 rounded-xl flex flex-col items-center justify-center text-stone-400 mb-3 relative">
                      <ShoppingBag className="w-10 h-10 opacity-30" />
                      <span className="text-[10px] font-semibold text-stone-500 mt-1">Misbetyy Koleksiyonu</span>
                      {prod.discountPrice && (
                        <span className="absolute top-2 left-2 bg-rose-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                          İndirim
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] font-bold text-amber-700 uppercase">{prod.category}</span>
                    <h3 className="font-bold text-sm text-stone-900 mt-0.5 line-clamp-1">{prod.title}</h3>
                    <p className="text-xs text-stone-500 mt-1 line-clamp-2">{prod.description}</p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between">
                    <div>
                      <span className="text-base font-extrabold text-stone-900">{prod.discountPrice || prod.price} ₺</span>
                      {prod.discountPrice && (
                        <span className="text-xs text-stone-400 line-through ml-1.5">{prod.price} ₺</span>
                      )}
                    </div>
                    <Link
                      href={`/store/${boutique.slug}`}
                      className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WhatsApp
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB: ORDERS & E-COMMERCE SALES DESK */}
        {activeTab === "orders" && (
          <div className="space-y-6">
            {/* Header & Stats Banner */}
            <div className="bg-white rounded-3xl p-6 border border-stone-200 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-100 pb-5">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                      Canlı E-Ticaret Sipariş Masası
                    </span>
                  </div>
                  <h2 className="text-2xl font-bold font-serif text-stone-900 mt-1">
                    Gelen Siparişler & Sevkiyat Takibi
                  </h2>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Miss Betyy Butik vitrininizden verilen online siparişleri yönetin, kargoya verin ve müşteriye anında WhatsApp ile bilgi iletin.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={fetchOrders}
                    disabled={ordersLoading}
                    className="flex items-center gap-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold px-3 py-2 rounded-xl transition-all"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${ordersLoading ? "animate-spin" : ""}`} />
                    <span>Yenile</span>
                  </button>
                  <Link
                    href={`/store/${boutique.slug}/checkout`}
                    target="_blank"
                    className="flex items-center gap-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-bold px-3 py-2 rounded-xl border border-indigo-200 transition-all"
                  >
                    <span>Ödeme Sayfasını Aç</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              {/* KPI Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
                <div className="bg-stone-50 rounded-2xl p-4 border border-stone-200/80">
                  <span className="text-[11px] font-bold text-stone-500 uppercase tracking-wider">
                    Toplam Ciro
                  </span>
                  <div className="text-2xl font-extrabold text-stone-950 mt-1">
                    {orders.reduce((acc, o) => acc + o.totalAmount, 0).toLocaleString("tr-TR")} ₺
                  </div>
                  <span className="text-[10px] text-emerald-600 font-semibold mt-1 inline-flex items-center gap-0.5">
                    <TrendingUp className="w-3 h-3" /> Canlı Satışlar Dahil
                  </span>
                </div>

                <div className="bg-stone-50 rounded-2xl p-4 border border-stone-200/80">
                  <span className="text-[11px] font-bold text-stone-500 uppercase tracking-wider">
                    Toplam Sipariş
                  </span>
                  <div className="text-2xl font-extrabold text-stone-950 mt-1">
                    {orders.length} Adet
                  </div>
                  <span className="text-[10px] text-stone-500 font-medium mt-1 block">
                    Online Mağaza Girişleri
                  </span>
                </div>

                <div className="bg-stone-50 rounded-2xl p-4 border border-stone-200/80">
                  <span className="text-[11px] font-bold text-stone-500 uppercase tracking-wider">
                    Hazırlanan Siparişler
                  </span>
                  <div className="text-2xl font-extrabold text-amber-700 mt-1">
                    {orders.filter((o) => o.orderStatus === "received" || o.orderStatus === "preparing").length} Adet
                  </div>
                  <span className="text-[10px] text-amber-600 font-medium mt-1 block">
                    Sevkiyat Bekliyor
                  </span>
                </div>

                <div className="bg-stone-50 rounded-2xl p-4 border border-stone-200/80">
                  <span className="text-[11px] font-bold text-stone-500 uppercase tracking-wider">
                    Teslim Edilenler
                  </span>
                  <div className="text-2xl font-extrabold text-emerald-700 mt-1">
                    {orders.filter((o) => o.orderStatus === "delivered").length} Adet
                  </div>
                  <span className="text-[10px] text-emerald-600 font-medium mt-1 block">
                    Başarıyla Tamamlandı
                  </span>
                </div>
              </div>
            </div>

            {/* Orders Feed */}
            {orders.length === 0 ? (
              <div className="bg-white rounded-3xl p-12 text-center border border-stone-200">
                <Package className="w-12 h-12 text-stone-300 mx-auto mb-3" />
                <h3 className="font-bold text-lg text-stone-800">Henüz Sipariş Bulunmuyor</h3>
                <p className="text-xs text-stone-500 mt-1 max-w-sm mx-auto">
                  Müşteriler vitrinden veya checkout sayfasından sipariş verdiğinde anında burada listelenecektir.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {orders.map((order) => {
                  const paymentLabels: Record<string, string> = {
                    credit_card: "Kredi Kartı / 3D Secure",
                    bank_transfer: "Havale / EFT",
                    cash_on_delivery: "Kapıda Nakit / Kart",
                    shopier: "Shopier Güvenli Ödeme"
                  };

                  const statusBadges: Record<string, { label: string; bg: string; text: string }> = {
                    received: { label: "Yeni Sipariş", bg: "bg-blue-100", text: "text-blue-800" },
                    preparing: { label: "Hazırlanıyor", bg: "bg-amber-100", text: "text-amber-800" },
                    shipped: { label: "Kargoya Verildi", bg: "bg-purple-100", text: "text-purple-800" },
                    delivered: { label: "Teslim Edildi", bg: "bg-emerald-100", text: "text-emerald-800" },
                    cancelled: { label: "İptal Edildi", bg: "bg-rose-100", text: "text-rose-800" }
                  };

                  const currentBadge = statusBadges[order.orderStatus] || statusBadges.received;

                  const whatsappMessage = encodeURIComponent(
                    `Merhaba Sayın ${order.customerName}! 👋\n\nMiss Betyy Butik'ten verdiğiniz ${order.orderNumber} numaralı siparişiniz (${order.totalAmount} ₺) ile ilgili durum güncellemesi:\nSipariş Durumu: ${currentBadge.label}${order.trackingNumber ? `\nKargo Takip No: ${order.trackingNumber}` : ""}\n\nBizi tercih ettiğiniz için teşekkür ederiz! ✨`
                  );

                  return (
                    <div
                      key={order.id}
                      className="bg-white rounded-3xl p-6 border border-stone-200 shadow-sm hover:shadow-md transition-all space-y-4"
                    >
                      {/* Top Order Row */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-100 pb-4">
                        <div className="flex flex-wrap items-center gap-3">
                          <div className="bg-stone-900 text-amber-400 font-mono font-extrabold text-sm px-3 py-1 rounded-xl">
                            {order.orderNumber}
                          </div>
                          <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${currentBadge.bg} ${currentBadge.text}`}>
                            {currentBadge.label}
                          </span>
                          <span className="text-xs text-stone-400">
                            {new Date(order.createdAt).toLocaleString("tr-TR", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit"
                            })}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <a
                            href={`https://wa.me/${order.customerPhone.replace(/[^0-9]/g, "")}?text=${whatsappMessage}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-1.5 rounded-xl transition-all shadow-sm"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>Müşteriye WhatsApp'tan Yaz</span>
                          </a>
                        </div>
                      </div>

                      {/* Customer & Shipping & Payment Info Grid */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                        {/* Customer Column */}
                        <div className="bg-stone-50 rounded-2xl p-3.5 space-y-1.5 border border-stone-100">
                          <span className="font-bold text-stone-500 uppercase tracking-wider text-[10px] block">
                            Müşteri Bilgileri
                          </span>
                          <div className="font-extrabold text-stone-900 flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5 text-stone-600" />
                            {order.customerName}
                          </div>
                          <div className="text-stone-600 flex items-center gap-1.5">
                            <Phone className="w-3.5 h-3.5 text-amber-600" />
                            {order.customerPhone}
                          </div>
                          {order.customerEmail && (
                            <div className="text-stone-500 flex items-center gap-1.5">
                              <Mail className="w-3.5 h-3.5 text-stone-400" />
                              {order.customerEmail}
                            </div>
                          )}
                        </div>

                        {/* Delivery Address Column */}
                        <div className="bg-stone-50 rounded-2xl p-3.5 space-y-1.5 border border-stone-100">
                          <span className="font-bold text-stone-500 uppercase tracking-wider text-[10px] block">
                            Teslimat Adresi
                          </span>
                          <div className="font-bold text-stone-800 flex items-start gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                            <span>
                              {order.shippingAddress}, {order.shippingDistrict} / {order.shippingCity}
                            </span>
                          </div>
                          {order.notes && (
                            <p className="text-[11px] text-amber-900 bg-amber-50 p-1.5 rounded-lg border border-amber-200">
                              <strong>Not:</strong> {order.notes}
                            </p>
                          )}
                        </div>

                        {/* Payment & Tracking Column */}
                        <div className="bg-stone-50 rounded-2xl p-3.5 space-y-1.5 border border-stone-100">
                          <span className="font-bold text-stone-500 uppercase tracking-wider text-[10px] block">
                            Ödeme & Kargo
                          </span>
                          <div className="flex items-center justify-between">
                            <span className="text-stone-600">Ödeme:</span>
                            <span className="font-bold text-stone-900">
                              {paymentLabels[order.paymentMethod] || order.paymentMethod}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-stone-600">Ödeme Durumu:</span>
                            <span className={`font-bold ${order.paymentStatus === "paid" ? "text-emerald-700" : "text-amber-700"}`}>
                              {order.paymentStatus === "paid" ? "✓ Ödendi" : "⏳ Tahsilat Bekliyor"}
                            </span>
                          </div>
                          {order.trackingNumber && (
                            <div className="flex items-center justify-between pt-1 border-t border-stone-200/60">
                              <span className="text-stone-600">Kargo Takip:</span>
                              <span className="font-mono font-bold text-indigo-700">
                                {order.trackingNumber}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Items Ordered Table */}
                      <div className="bg-stone-50 rounded-2xl p-4 border border-stone-100">
                        <span className="font-bold text-stone-700 text-xs block mb-2">
                          Sipariş Edilen Parçalar ({order.items.length})
                        </span>
                        <div className="divide-y divide-stone-200/70">
                          {order.items.map((item) => (
                            <div key={item.id} className="py-2 flex items-center justify-between text-xs">
                              <div>
                                <span className="font-bold text-stone-900">{item.productTitle}</span>
                                <div className="text-[11px] text-stone-500 mt-0.5">
                                  Beden: <strong className="text-stone-800">{item.size}</strong> • Renk: <strong className="text-stone-800">{item.color}</strong> • Adet: <strong className="text-stone-800">{item.quantity}</strong>
                                </div>
                              </div>
                              <div className="text-right">
                                <span className="font-extrabold text-stone-900">{item.subtotal} ₺</span>
                                <span className="text-[10px] text-stone-400 block">({item.unitPrice} ₺ / adet)</span>
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="border-t border-stone-200 pt-3 mt-2 flex items-center justify-between">
                          <span className="text-xs text-stone-500">
                            Kargo: {order.shippingFee === 0 ? "Ücretsiz Kargo" : `${order.shippingFee} ₺`}
                          </span>
                          <div className="text-right">
                            <span className="text-xs text-stone-500 mr-2">Genel Toplam:</span>
                            <span className="text-lg font-black text-stone-950">{order.totalAmount} ₺</span>
                          </div>
                        </div>
                      </div>

                      {/* Order Status Action Controls */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                        <div className="flex items-center gap-1.5 text-xs text-stone-500">
                          <Clock className="w-3.5 h-3.5" />
                          <span>Sipariş Durumunu Değiştir:</span>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          <button
                            onClick={() => updateOrderStatus(order.orderNumber, "preparing")}
                            className={`px-3 py-1 rounded-xl text-xs font-bold transition-all border ${
                              order.orderStatus === "preparing"
                                ? "bg-amber-600 text-white border-amber-600"
                                : "bg-white text-stone-700 border-stone-200 hover:border-stone-400"
                            }`}
                          >
                            Hazırlanıyor
                          </button>

                          <button
                            onClick={() => updateOrderStatus(order.orderNumber, "shipped")}
                            className={`px-3 py-1 rounded-xl text-xs font-bold transition-all border ${
                              order.orderStatus === "shipped"
                                ? "bg-purple-600 text-white border-purple-600"
                                : "bg-white text-stone-700 border-stone-200 hover:border-stone-400"
                            }`}
                          >
                            Kargoya Verildi
                          </button>

                          <button
                            onClick={() => updateOrderStatus(order.orderNumber, "delivered")}
                            className={`px-3 py-1 rounded-xl text-xs font-bold transition-all border ${
                              order.orderStatus === "delivered"
                                ? "bg-emerald-600 text-white border-emerald-600"
                                : "bg-white text-stone-700 border-stone-200 hover:border-stone-400"
                            }`}
                          >
                            Teslim Edildi
                          </button>

                          <button
                            onClick={() => updateOrderStatus(order.orderNumber, "cancelled")}
                            className={`px-3 py-1 rounded-xl text-xs font-bold transition-all border ${
                              order.orderStatus === "cancelled"
                                ? "bg-rose-600 text-white border-rose-600"
                                : "bg-white text-rose-600 border-rose-200 hover:bg-rose-50"
                            }`}
                          >
                            İptal
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: GOOGLE BUSINESS PROFILE & STORE SETTINGS */}
        {activeTab === "google" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Live Google Business Card */}
            <div className="bg-white rounded-3xl p-6 border border-stone-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-rose-600 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" /> Google Haritalar Kartı
                </span>
                <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                  Doğrulanmış
                </span>
              </div>

              <div className="border-b border-stone-100 pb-4">
                <h3 className="text-2xl font-bold font-serif text-stone-900">{boutique.name}</h3>
                <p className="text-xs text-stone-500 mt-0.5">Kadın Giyim & Butik Mağazası</p>

                <div className="flex items-center gap-1.5 mt-2">
                  <div className="flex text-amber-500">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-amber-500 text-amber-500" />
                    ))}
                  </div>
                  <span className="font-extrabold text-sm text-stone-900">5,0</span>
                  <span className="text-xs text-stone-500">(4 yorum)</span>
                </div>
              </div>

              <div className="space-y-3 text-xs text-stone-700">
                <div className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                  <span>{boutique.address}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-500 shrink-0" />
                  <span className="font-semibold text-emerald-700">{boutique.openingHours}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="font-bold">{boutique.whatsappNumber}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Instagram className="w-4 h-4 text-pink-500 shrink-0" />
                  <a href="https://www.instagram.com/misbetyy" target="_blank" rel="noreferrer" className="hover:underline">
                    instagram.com/{boutique.instagramHandle}
                  </a>
                </div>
              </div>

              <div className="bg-stone-50 rounded-2xl p-4 border border-stone-200">
                <span className="text-[11px] font-bold text-stone-600 uppercase tracking-wider block mb-2">
                  Kabul Edilen Ödeme Yöntemleri
                </span>
                <div className="flex flex-wrap gap-1.5 text-xs text-stone-700">
                  {boutique.paymentMethods?.map((pm, i) => (
                    <span key={i} className="bg-white px-2.5 py-1 rounded-lg border border-stone-200 font-medium">
                      ✓ {pm}
                    </span>
                  ))}
                </div>
              </div>

              <a
                href={boutique.googleMapsUrl}
                target="_blank"
                rel="noreferrer"
                className="w-full py-2.5 bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Google Haritalar'da Görüntüle
              </a>
            </div>

            {/* Dynamic Store Information Editor Form */}
            <div className="lg:col-span-2 bg-white rounded-3xl p-6 sm:p-8 border border-stone-200 shadow-sm">
              <h3 className="text-xl font-bold text-stone-900 mb-1">Butik ve İşletme Bilgilerini Düzenle</h3>
              <p className="text-xs text-stone-500 mb-6">
                Burada yapacağınız değişiklikler vitrin sayfasında ve WhatsApp sipariş şablonlarında dinamik olarak güncellenir.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Butik Adı</label>
                  <input
                    type="text"
                    value={boutique.name}
                    onChange={(e) => setBoutique({ ...boutique, name: e.target.value })}
                    className="w-full text-xs p-2.5 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-stone-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Şehir & İlçe</label>
                  <input
                    type="text"
                    value={boutique.city}
                    onChange={(e) => setBoutique({ ...boutique, city: e.target.value })}
                    className="w-full text-xs p-2.5 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-stone-900"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-stone-700 mb-1">Açık Adres</label>
                  <input
                    type="text"
                    value={boutique.address}
                    onChange={(e) => setBoutique({ ...boutique, address: e.target.value })}
                    className="w-full text-xs p-2.5 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-stone-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">WhatsApp & Telefon Numarası</label>
                  <input
                    type="text"
                    value={boutique.whatsappNumber}
                    onChange={(e) => setBoutique({ ...boutique, whatsappNumber: e.target.value })}
                    className="w-full text-xs p-2.5 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-stone-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Instagram Kullanıcı Adı</label>
                  <input
                    type="text"
                    value={boutique.instagramHandle}
                    onChange={(e) => setBoutique({ ...boutique, instagramHandle: e.target.value })}
                    className="w-full text-xs p-2.5 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-stone-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Çalışma & Kapanış Saati</label>
                  <input
                    type="text"
                    value={boutique.openingHours}
                    onChange={(e) => setBoutique({ ...boutique, openingHours: e.target.value })}
                    className="w-full text-xs p-2.5 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-stone-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Google Haritalar Linki</label>
                  <input
                    type="text"
                    value={boutique.googleMapsUrl}
                    onChange={(e) => setBoutique({ ...boutique, googleMapsUrl: e.target.value })}
                    className="w-full text-xs p-2.5 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-stone-900"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-stone-700 mb-1">Slogan / Tanıtım Başlığı</label>
                  <textarea
                    rows={2}
                    value={boutique.tagline}
                    onChange={(e) => setBoutique({ ...boutique, tagline: e.target.value })}
                    className="w-full text-xs p-2.5 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-stone-900"
                  />
                </div>
              </div>

              <div className="mt-6 flex justify-end">
                <button
                  onClick={() => alert("Bilgiler yerel oturumunuzda başarıyla güncellendi! Vitrin sayfasını inceleyebilirsiniz.")}
                  className="px-6 py-2.5 bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold rounded-xl shadow-sm transition-colors"
                >
                  Değişiklikleri Kaydet
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: BRANDING STUDIO & STORY PREVIEW */}
        {activeTab === "branding" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Color Palette Controls */}
            <div className="bg-white rounded-3xl p-6 border border-stone-200 shadow-sm space-y-6">
              <div>
                <h3 className="font-bold text-lg text-stone-900">Marka Renk Paleti</h3>
                <p className="text-xs text-stone-500 mt-1">
                  Butiğinizin hikaye şablonları ve vitrin rengini anlık özelleştirin.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-2">Ana Marka Rengi</label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={brandColor}
                    onChange={(e) => setBrandColor(e.target.value)}
                    className="w-10 h-10 rounded-xl cursor-pointer border border-stone-200 p-0.5"
                  />
                  <input
                    type="text"
                    value={brandColor}
                    onChange={(e) => setBrandColor(e.target.value)}
                    className="text-xs font-mono px-3 py-2 border border-stone-200 rounded-xl w-28 uppercase"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-2">Vurgu / Gold Rengi</label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="w-10 h-10 rounded-xl cursor-pointer border border-stone-200 p-0.5"
                  />
                  <input
                    type="text"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="text-xs font-mono px-3 py-2 border border-stone-200 rounded-xl w-28 uppercase"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-2">Hazır Tema Presetleri</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: "luxury", label: "Lüks Gold & Noir", p: "#1A1A1A", a: "#D4AF37" },
                    { id: "minimal", label: "Modern Taş Minimal", p: "#292524", a: "#A8A29E" },
                    { id: "streetwear", label: "Rose & Vizon", p: "#831843", a: "#F472B6" },
                    { id: "bohemian", label: "Sıcak Terakota", p: "#7C2D12", a: "#FB923C" }
                  ].map((t) => (
                    <button
                      key={t.id}
                      onClick={() => {
                        setSelectedTheme(t.id as ThemePreset);
                        setBrandColor(t.p);
                        setAccentColor(t.a);
                      }}
                      className={`p-3 rounded-2xl border text-left text-xs transition-all ${
                        selectedTheme === t.id ? "border-stone-900 bg-stone-50 font-bold shadow-sm" : "border-stone-200 hover:border-stone-300"
                      }`}
                    >
                      <div className="flex gap-1.5 mb-1.5">
                        <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: t.p }}></span>
                        <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: t.a }}></span>
                      </div>
                      <span>{t.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Live Instagram Story & Post Preview */}
            <div className="lg:col-span-2 bg-white rounded-3xl p-6 sm:p-8 border border-stone-200 shadow-sm">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="font-bold text-lg text-stone-900">Canlı Instagram Şablon Önizleme</h3>
                  <p className="text-xs text-stone-500">Seçtiğiniz renk paleti ve Misbetyy Butik bilgileriyle render edilir.</p>
                </div>
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-pink-50 text-pink-700 border border-pink-200">
                  @misbetyy
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center justify-items-center">
                {/* 9:16 Instagram Story Preview */}
                <div 
                  className="w-64 h-[440px] rounded-3xl p-5 shadow-2xl flex flex-col justify-between relative overflow-hidden transition-all"
                  style={{ backgroundColor: brandColor, color: "#FFFFFF" }}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold tracking-widest text-[11px]" style={{ color: accentColor }}>
                      {boutique.name.toUpperCase()}
                    </span>
                    <span className="text-[10px] opacity-70">KONYA</span>
                  </div>

                  <div className="my-auto text-center">
                    <div className="w-24 h-24 mx-auto rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center mb-3 border border-white/20">
                      <ShoppingBag className="w-10 h-10" style={{ color: accentColor }} />
                    </div>
                    <span className="text-[10px] uppercase tracking-widest font-semibold opacity-80">
                      YENİ SEZON KOLEKSİYONU
                    </span>
                    <h4 className="text-base font-bold font-serif mt-1">
                      Saten Abiye & Takımlar
                    </h4>
                    <p className="text-[11px] opacity-80 mt-1 max-w-[180px] mx-auto">
                      Sarıyakup, Karaman Cd. mağazamızda sizi bekliyor.
                    </p>
                  </div>

                  <div className="text-center pt-3 border-t border-white/10">
                    <span 
                      className="inline-block px-4 py-1.5 rounded-full text-[11px] font-bold shadow-sm"
                      style={{ backgroundColor: accentColor, color: "#1A1A1A" }}
                    >
                      WhatsApp'tan Sipariş Ver ↗
                    </span>
                    <p className="text-[9px] opacity-60 mt-1">0532 053 20 85</p>
                  </div>
                </div>

                {/* 1:1 Square Post Preview */}
                <div 
                  className="w-64 h-64 rounded-3xl p-5 shadow-xl flex flex-col justify-between relative overflow-hidden border border-stone-200 transition-all"
                  style={{ backgroundColor: "#FFFFFF", color: "#1A1A1A" }}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-extrabold tracking-wider text-xs" style={{ color: brandColor }}>
                      {boutique.name.toUpperCase()}
                    </span>
                    <span className="text-[10px] text-stone-500 font-medium">@misbetyy</span>
                  </div>

                  <div className="text-center my-auto">
                    <div className="inline-flex items-center gap-1 text-[9px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded mb-1">
                      ⭐ 5.0 Google Puanı
                    </div>
                    <h4 className="text-sm font-bold font-serif leading-tight">
                      Özel Tasarım Dökümlü Parçalar
                    </h4>
                    <p className="text-[10px] text-stone-500 mt-1">
                      Karatay, Konya • NFC & Kredi Kartı Geçerlidir
                    </p>
                  </div>

                  <div className="flex items-center justify-between text-[10px] font-bold pt-2 border-t border-stone-100">
                    <span className="text-emerald-600">Açık (Kapanış 20:00)</span>
                    <span style={{ color: brandColor }}>misbetyy.com ↗</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: SOCIAL MEDIA & AI PLANNER */}
        {activeTab === "social" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* AI Generator Box */}
            <div className="bg-white rounded-3xl p-6 border border-stone-200 shadow-sm space-y-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-amber-600 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" /> Butik Yapay Zekâ Asistanı
                </span>
                <h3 className="font-bold text-lg text-stone-900 mt-1">Instagram İçerik & Caption Üretici</h3>
                <p className="text-xs text-stone-500 mt-1">
                  Misbetyy Butik ürünleri için tek tıkla yüksek etkileşimli paylaşım metni ve hashtag oluşturun.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1.5">Öne Çıkarılacak Ürün</label>
                <select
                  value={aiProduct}
                  onChange={(e) => setAiProduct(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-xl border border-stone-200 bg-white"
                >
                  {INITIAL_PRODUCTS.map((p) => (
                    <option key={p.id} value={p.title}>{p.title} ({p.category})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1.5">İçerik Tonu</label>
                <select
                  value={aiTone}
                  onChange={(e) => setAiTone(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-xl border border-stone-200 bg-white"
                >
                  <option value="Zarif & Samimi Butik Dili">Zarif & Samimi Butik Dili (Önerilen)</option>
                  <option value="Özel İndirim & Fırsat Vurgusu">Özel İndirim & Fırsat Vurgusu</option>
                  <option value="Konya Mağaza Ziyareti Çağrısı">Konya Mağaza Ziyareti & Deneme Çağrısı</option>
                </select>
              </div>

              <button
                onClick={handleGenerateCaption}
                className="w-full py-2.5 bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 shadow-sm transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                Yapay Zekâ ile Üret
              </button>

              {generatedCaption && (
                <div className="p-4 bg-stone-50 rounded-2xl border border-stone-200 mt-3">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold text-stone-500 uppercase">Üretilen Gönderi Metni</span>
                    <button
                      onClick={() => copyToClipboard(generatedCaption, "ai-caption")}
                      className="text-xs text-stone-700 font-bold hover:text-stone-950 flex items-center gap-1"
                    >
                      {copiedCaptionId === "ai-caption" ? (
                        <>
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Kopyalandı
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" /> Kopyala
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-xs text-stone-700 leading-relaxed">{generatedCaption}</p>
                </div>
              )}
            </div>

            {/* Scheduled Posts Feed */}
            <div className="lg:col-span-2 bg-white rounded-3xl p-6 sm:p-8 border border-stone-200 shadow-sm">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="font-bold text-lg text-stone-900">Haftalık Yayın Akışı</h3>
                  <p className="text-xs text-stone-500">Planlanmış @misbetyy sosyal medya içerikleri</p>
                </div>
                <button
                  onClick={() => alert("Yeni gönderi planlama modalı açıldı.")}
                  className="px-3.5 py-1.5 bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5" /> Yeni Paylaşım Ekle
                </button>
              </div>

              <div className="space-y-4">
                {INITIAL_POSTS.map((post) => (
                  <div key={post.id} className="p-4 rounded-2xl border border-stone-200 hover:border-stone-300 transition-all bg-stone-50/50">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-pink-100 text-pink-800">
                          {post.platform}
                        </span>
                        {post.scheduledAt && (
                          <span className="text-[11px] text-stone-500 flex items-center gap-1 font-medium">
                            <Clock className="w-3 h-3" /> {post.scheduledAt}
                          </span>
                        )}
                      </div>
                      <button
                        onClick={() => copyToClipboard(post.caption, post.id)}
                        className="text-xs text-stone-600 hover:text-stone-900 flex items-center gap-1"
                      >
                        {copiedCaptionId === post.id ? <CheckCircle2 className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                        <span className="text-[11px]">Kopyala</span>
                      </button>
                    </div>

                    <p className="text-xs text-stone-800 leading-relaxed">{post.caption}</p>

                    <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                      {post.hashtags.map((tag, i) => (
                        <span key={i} className="text-[11px] text-blue-600 hover:underline">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
