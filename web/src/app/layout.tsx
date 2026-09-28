import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://misbetyy-butik.vercel.app"),
  title: "Zirkon Butik | Kadın Giyim, Lüks Elbise ve Trend Koleksiyonlar",
  description: "Zirkon Butik resmi online mağazası. En yeni kadın giyim trendleri, lüks elbiseler, triko ve özel tasarım butik koleksiyonları hızlı kargo avantajıyla keşfedin.",
  keywords: ["zirkon butik", "kadın giyim", "butik elbise", "kadın moda", "trend giyim", "online butik", "zirkon moda"],
  authors: [{ name: "11hopem Software Ltd. Şti.", url: "https://11hopem-software.vercel.app" }],
  alternates: {
    canonical: "/",
  },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    shortcut: "/favicon.ico",
    apple: "/favicon.svg",
  },
  openGraph: {
    type: "website",
    siteName: "Zirkon Butik",
    title: "Zirkon Butik | Kadın Giyim & Lüks Butik Koleksiyonu",
    description: "Özel tasarım elbiseler, modern kadın giyim ve trend kombinler Zirkon Butik'te.",
    url: "https://misbetyy-butik.vercel.app",
    images: [{ url: "/og-image.png", width: 512, height: 512, alt: "Zirkon Butik Logo" }],
    locale: "tr_TR",
  },
  twitter: {
    card: "summary_large_image",
    title: "Zirkon Butik | Kadın Giyim & Lüks Butik Koleksiyonu",
    description: "Özel tasarım kadın giyim ve butik parçalar.",
    images: ["/og-image.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ClothingStore",
    "name": "Zirkon Butik",
    "description": "Özel tasarım kadın giyim, butik elbise ve trend koleksiyonlar.",
    "url": "https://misbetyy-butik.vercel.app",
    "logo": "https://misbetyy-butik.vercel.app/favicon.svg",
    "image": "https://misbetyy-butik.vercel.app/og-image.png",
    "priceRange": "$$",
  };

  return (
    <html lang="tr">
      <head>
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <link rel="icon" type="image/x-icon" href="/favicon.ico" />
        <link rel="shortcut icon" href="/favicon.ico" />
        <link rel="apple-touch-icon" href="/favicon.svg" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="antialiased min-h-screen">
        {children}
      </body>
    </html>
  );
}
