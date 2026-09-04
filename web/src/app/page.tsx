"use client";

import { useState } from "react";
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
  Copy
} from "lucide-react";
import { Boutique, Product, ThemePreset, SocialPost } from "@/types";

const INITIAL_BOUTIQUE: Boutique = {
  id: "b1",
  name: "Maison Blanche",
  slug: "maison-blanche",
  tagline: "Zamansız Zarafet & Özel Tasarım Koleksiyonlar",
  description: "Doğal İtalyan ketenleri, ipek karışımları ve sofistike modern silüetler.",
  whatsappNumber: "+905074902605",
  instagramHandle: "maisonblanche.boutique",
  themePreset: "luxury"
};

const INITIAL_PRODUCTS: Product[] = [
  {
    id: "p1",
    boutiqueId: "b1",
    title: "İpek Karışımlı Kruvaze Ceket",
    slug: "ipek-kruvaze-ceket",
    description: "Özel altın düğme detaylı, astarlı ve terzi işçiliği kesim.",
    price: 3250,
    discountPrice: 2750,
    category: "Ceket",
    sizes: ["S", "M", "L"],
    colors: ["Krem", "Siyah"],
    inStock: true,
    isFeatured: true
  },
  {
    id: "p2",
    boutiqueId: "b1",
    title: "Piliseli Keten Palazzo Pantolon",
    slug: "keten-palazzo-pantolon",
    description: "Yüksek bel, dökümlü kumaş ve nefes alan yapı.",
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
  }
];

const INITIAL_POSTS: SocialPost[] = [
  {
    id: "post1",
    boutiqueId: "b1",
    platform: "instagram",
    caption: "Sonbaharın en zarif dokunuşu: İpek Kruvaze Ceketimiz şimdi sınırlı sayıda mağazamızda ve web sitemizde! 🤍 Bio'daki linke tıklayarak WhatsApp üzerinden anında sipariş oluşturabilirsiniz.",
    hashtags: ["butikstil", "zamansizmoda", "ceketkombinleri", "sonbaharmodasi"],
    status: "scheduled",
    scheduledAt: "Bugün 18:30"
  },
  {
    id: "post2",
    boutiqueId: "b1",
    platform: "tiktok",
    caption: "Keten palazzo pantolonla 3 farklı ofis kombini hazırladık! Hangisi senin tarzın? Yorumlarda buluşalım. ✨",
    hashtags: ["kombinonerisi", "ofisstili", "butik", "moda"],
    status: "draft"
  }
];

export default function DashboardPage() {
  const [activeTab, setActiveTab] = useState<"store" | "branding" | "social">("store");
  const [selectedTheme, setSelectedTheme] = useState<ThemePreset>("luxury");
  const [brandColor, setBrandColor] = useState("#1A1A1A");
  const [accentColor, setAccentColor] = useState("#D4AF37");
  const [copiedCaptionId, setCopiedCaptionId] = useState<string | null>(null);

  // Social AI Generator state
  const [aiProduct, setAiProduct] = useState("İpek Kruvaze Ceket");
  const [aiTone, setAiTone] = useState("Lüks & Zarafet Odaklı");
  const [generatedCaption, setGeneratedCaption] = useState("");

  const handleGenerateCaption = () => {
    setGeneratedCaption(
      `Zarafetin en asil hali: ${aiProduct} ile bu sezon tüm bakışlar üzerinizde olacak. ✨ Özenle seçilmiş dokular ve kusursuz terzi işçiliği Maison Blanche'da sizi bekliyor. Hemen keşfetmek ve gardırobunuza zamansız bir parça eklemek için profilimizdeki linke dokunun! 🤍`
    );
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCaptionId(id);
    setTimeout(() => setCopiedCaptionId(null), 2000);
  };

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      {/* Top Navbar */}
      <header className="bg-white border-b border-stone-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-stone-900 text-amber-400 flex items-center justify-center font-bold text-lg shadow-sm">
              B
            </div>
            <div>
              <h1 className="font-bold text-base leading-tight">Boutique Studio</h1>
              <p className="text-xs text-stone-500">Maison Blanche Butik Yönetim Masası</p>
            </div>
          </div>

          <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-xl">
            <button
              onClick={() => setActiveTab("store")}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === "store" ? "bg-white text-stone-900 shadow-sm" : "text-stone-600 hover:text-stone-900"
              }`}
            >
              <Layout className="w-3.5 h-3.5" />
              Dinamik Vitrin
            </button>
            <button
              onClick={() => setActiveTab("branding")}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === "branding" ? "bg-white text-stone-900 shadow-sm" : "text-stone-600 hover:text-stone-900"
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              Marka Kimliği
            </button>
            <button
              onClick={() => setActiveTab("social")}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === "social" ? "bg-white text-stone-900 shadow-sm" : "text-stone-600 hover:text-stone-900"
              }`}
            >
              <Share2 className="w-3.5 h-3.5" />
              Sosyal Medya & AI
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 py-8">
        {/* TAB 1: DİNAMİK VİTRİN MOTORU */}
        {activeTab === "store" && (
          <div className="space-y-8">
            <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-amber-600">Tema & Şablon Motoru</span>
                <h2 className="text-xl font-bold mt-1">Butik Vitrin Şablonu</h2>
                <p className="text-sm text-stone-500 mt-0.5">Tek tıkla butiğinize en uygun görsel kimliği ve vitrin temasını seçin.</p>
              </div>

              <div className="flex items-center gap-2">
                {(["luxury", "minimal", "streetwear", "bohemian"] as ThemePreset[]).map((theme) => (
                  <button
                    key={theme}
                    onClick={() => setSelectedTheme(theme)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold capitalize border transition-all ${
                      selectedTheme === theme 
                        ? "border-stone-900 bg-stone-900 text-white" 
                        : "border-stone-200 bg-white hover:border-stone-400 text-stone-700"
                    }`}
                  >
                    {theme}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Storefront Mockup Preview */}
            <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm">
              <div className="bg-stone-900 text-white p-6 text-center">
                <p className="text-xs uppercase tracking-widest text-amber-300 font-semibold mb-1">
                  {selectedTheme === "luxury" && "✦ LUXURY & COUTURE THEME ✦"}
                  {selectedTheme === "minimal" && "— MINIMALIST STUDIO THEME —"}
                  {selectedTheme === "streetwear" && "/// STREETWEAR & URBAN THEME ///"}
                  {selectedTheme === "bohemian" && "❀ BOHEMIAN NATURE THEME ❀"}
                </p>
                <h3 className="text-2xl md:text-3xl font-serif font-bold tracking-tight">
                  {INITIAL_BOUTIQUE.name}
                </h3>
                <p className="text-sm text-stone-300 mt-2 max-w-md mx-auto">
                  {INITIAL_BOUTIQUE.tagline}
                </p>
                <div className="flex justify-center items-center gap-4 mt-4">
                  <span className="inline-flex items-center gap-1.5 text-xs text-amber-300">
                    <Instagram className="w-3.5 h-3.5" /> @{INITIAL_BOUTIQUE.instagramHandle}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400 font-semibold">
                    <MessageCircle className="w-3.5 h-3.5" /> WhatsApp Sipariş Hattı
                  </span>
                </div>
              </div>

              {/* Product Showcase */}
              <div className="p-6 md:p-8">
                <div className="flex items-center justify-between mb-6">
                  <h4 className="text-lg font-bold">Öne Çıkan Koleksiyon</h4>
                  <span className="text-xs text-stone-500 font-medium">3 Ürün Listeleniyor</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {INITIAL_PRODUCTS.map((prod) => (
                    <div key={prod.id} className="group border border-stone-100 rounded-xl p-4 bg-stone-50/50 hover:bg-white hover:shadow-md transition-all">
                      <div className="aspect-[3/4] bg-stone-200 rounded-lg flex items-center justify-center text-stone-400 mb-4 relative overflow-hidden">
                        <ShoppingBag className="w-8 h-8 opacity-40" />
                        {prod.discountPrice && (
                          <span className="absolute top-2 left-2 bg-rose-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                            İNDİRİM
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">{prod.category}</span>
                      <h5 className="font-bold text-sm text-stone-900 mt-0.5">{prod.title}</h5>
                      <p className="text-xs text-stone-500 mt-1 line-clamp-2">{prod.description}</p>
                      
                      <div className="mt-3 flex items-baseline gap-2">
                        {prod.discountPrice ? (
                          <>
                            <span className="text-base font-extrabold text-stone-900">{prod.discountPrice} ₺</span>
                            <span className="text-xs text-stone-400 line-through">{prod.price} ₺</span>
                          </>
                        ) : (
                          <span className="text-base font-extrabold text-stone-900">{prod.price} ₺</span>
                        )}
                      </div>

                      <a
                        href={`https://wa.me/${INITIAL_BOUTIQUE.whatsappNumber}?text=Merhaba,%20${encodeURIComponent(prod.title)}%20siparişi%20vermek%20istiyorum.`}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-4 w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white py-2 rounded-lg text-xs font-bold transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        WhatsApp ile Sipariş Ver
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: MARKA KİMLİĞİ STÜDYOSU */}
        {activeTab === "branding" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm space-y-6">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-amber-600">Görsel Standartlar</span>
                <h3 className="text-lg font-bold mt-1">Renk & Tipografi Paleti</h3>
                <p className="text-xs text-stone-500 mt-1">Butiğinizin tüm platformlarda tutarlı görünmesini sağlayan renk ve yazı tipleri.</p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">Ana Renk (Primary)</label>
                  <div className="flex items-center gap-2">
                    <input 
                      type="color" 
                      value={brandColor} 
                      onChange={(e) => setBrandColor(e.target.value)}
                      className="w-8 h-8 rounded border border-stone-300 cursor-pointer"
                    />
                    <input 
                      type="text" 
                      value={brandColor} 
                      onChange={(e) => setBrandColor(e.target.value)}
                      className="text-xs font-mono p-2 border border-stone-200 rounded-lg flex-1"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">Vurgu Rengi (Accent)</label>
                  <div className="flex items-center gap-2">
                    <input 
                      type="color" 
                      value={accentColor} 
                      onChange={(e) => setAccentColor(e.target.value)}
                      className="w-8 h-8 rounded border border-stone-300 cursor-pointer"
                    />
                    <input 
                      type="text" 
                      value={accentColor} 
                      onChange={(e) => setAccentColor(e.target.value)}
                      className="text-xs font-mono p-2 border border-stone-200 rounded-lg flex-1"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Story / Post Mockup Generator */}
            <div className="md:col-span-2 bg-white p-6 rounded-2xl border border-stone-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold">Instagram Story & Post Şablon Önizlemesi</h3>
                  <p className="text-xs text-stone-500">Seçtiğiniz renk paleti ve tipografi doğrudan şablona uygulanır.</p>
                </div>
                <span className="text-xs bg-amber-100 text-amber-800 font-bold px-2.5 py-1 rounded-full">
                  Otomatik Üretim
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4">
                {/* Story Template */}
                <div 
                  style={{ backgroundColor: brandColor }}
                  className="aspect-[9/16] rounded-2xl p-6 text-white flex flex-col justify-between shadow-lg relative overflow-hidden"
                >
                  <div className="flex justify-between items-center text-xs opacity-75">
                    <span>Maison Blanche</span>
                    <span>YENİ SEZON</span>
                  </div>
                  <div className="text-center my-auto">
                    <div 
                      style={{ color: accentColor }}
                      className="text-xs tracking-widest font-bold uppercase mb-1"
                    >
                      Kapsül Koleksiyon
                    </div>
                    <div className="text-2xl font-serif font-bold">
                      Zarafet & Konfor
                    </div>
                    <p className="text-xs text-stone-300 mt-2">
                      Sınırlı sayıda üretilen keten parçalar mağazamızda.
                    </p>
                  </div>
                  <div className="text-center">
                    <span className="inline-block bg-white/20 backdrop-blur-md text-[11px] font-bold px-4 py-1.5 rounded-full">
                      Yukarı Kaydır / Link Bio'da
                    </span>
                  </div>
                </div>

                {/* Post Square Template */}
                <div 
                  style={{ backgroundColor: brandColor }}
                  className="aspect-square rounded-2xl p-6 text-white flex flex-col justify-between shadow-lg"
                >
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-bold tracking-wider">MAISON BLANCHE</span>
                    <span style={{ color: accentColor }} className="font-bold text-xs">ÖZEL SEÇKİ</span>
                  </div>
                  <div className="text-center py-6">
                    <div className="text-xl font-serif font-bold">
                      İpek Kruvaze Ceket
                    </div>
                    <div style={{ color: accentColor }} className="text-lg font-bold mt-1">
                      2.750 ₺
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-stone-300 border-t border-white/10 pt-3">
                    <span>Hızlı WhatsApp Siparişi</span>
                    <span>Ücretsiz Kargo</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: SOSYAL MEDYA & AI PLANLAYICI */}
        {activeTab === "social" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* AI Caption Generator */}
            <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm space-y-4">
              <div className="flex items-center gap-2 text-amber-600">
                <Sparkles className="w-5 h-5" />
                <h3 className="font-bold text-base text-stone-900">AI Gönderi Metni & Hashtag Üretici</h3>
              </div>
              <p className="text-xs text-stone-500">Butik ürünleriniz için saniyeler içinde etkileşimi artıran sosyal medya metni üretin.</p>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">Ürün / Koleksiyon</label>
                  <input
                    type="text"
                    value={aiProduct}
                    onChange={(e) => setAiProduct(e.target.value)}
                    className="w-full text-xs p-2.5 border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">Marka Dili & Tonu</label>
                  <select
                    value={aiTone}
                    onChange={(e) => setAiTone(e.target.value)}
                    className="w-full text-xs p-2.5 border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white"
                  >
                    <option>Lüks & Zarafet Odaklı</option>
                    <option>Samimi & Sıcak Butik Dili</option>
                    <option>Sokak Modası & Enerjik</option>
                  </select>
                </div>

                <button
                  onClick={handleGenerateCaption}
                  className="w-full py-2.5 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  Yapay Zeka ile Metin Üret
                </button>

                {generatedCaption && (
                  <div className="mt-4 p-3 bg-stone-50 border border-stone-200 rounded-xl text-xs leading-relaxed text-stone-800 relative">
                    <p>{generatedCaption}</p>
                    <button
                      onClick={() => copyToClipboard(generatedCaption, "ai-generated")}
                      className="mt-2 text-[11px] font-bold text-amber-700 hover:text-amber-800 flex items-center gap-1"
                    >
                      {copiedCaptionId === "ai-generated" ? <CheckCircle2 className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      {copiedCaptionId === "ai-generated" ? "Kopyalandı!" : "Metni Kopyala"}
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Scheduled Posts Calendar / Queue */}
            <div className="md:col-span-2 bg-white p-6 rounded-2xl border border-stone-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold">Planlanan Gönderiler & İçerik Takvimi</h3>
                  <p className="text-xs text-stone-500">Instagram ve TikTok için zamanlanan gönderileriniz.</p>
                </div>
                <span className="text-xs font-bold bg-stone-100 px-3 py-1.5 rounded-full flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-stone-600" />
                  Haftalık Görünüm
                </span>
              </div>

              <div className="space-y-4 pt-2">
                {INITIAL_POSTS.map((post) => (
                  <div key={post.id} className="p-4 rounded-xl border border-stone-200 bg-stone-50/50 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {post.platform === "instagram" && <Instagram className="w-4 h-4 text-pink-600" />}
                        {post.platform === "tiktok" && <Share2 className="w-4 h-4 text-stone-900" />}
                        <span className="text-xs font-bold capitalize">{post.platform}</span>
                      </div>
                      <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                        post.status === "scheduled" ? "bg-amber-100 text-amber-800" : "bg-stone-200 text-stone-700"
                      }`}>
                        {post.status === "scheduled" ? `⏳ ${post.scheduledAt}` : "Taslak"}
                      </span>
                    </div>

                    <p className="text-xs text-stone-800 leading-relaxed">{post.caption}</p>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {post.hashtags.map((tag) => (
                        <span key={tag} className="text-[11px] text-stone-500 font-medium">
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
