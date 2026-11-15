import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";
import { CartProvider } from "@/context/cart-context";
import { CustomerAuthProvider } from "@/context/customer-auth-context";
import CustomerAuthModal from "@/components/customer-auth-modal";

export const metadata: Metadata = {
  metadataBase: new URL("https://missbetyy.com"),
  title: "Miss Betyy Butik | Konya Karatay Kadın Giyim & Özel Tasarım Koleksiyonlar",
  description: "Miss Betyy Butik resmi online mağazası. Özel tasarım elbiseler, şık ikili ve üçlü takımlar, ipek kupra gömlekler ve yeni sezon kadın giyim koleksiyonu.",
  keywords: ["miss betyy", "miss betyy butik", "konya butik", "karatay butik", "kadın giyim", "butik elbise", "özel tasarım elbise"],
  authors: [{ name: "11Hopem", url: "https://11hopem.com" }],
  alternates: {
    canonical: "/",
  },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    shortcut: "/favicon.ico",
    apple: "/apple-touch-icon.png",
  },
  openGraph: {
    type: "website",
    siteName: "Miss Betyy Butik",
    title: "Miss Betyy Butik | Kadın Giyim & Özel Tasarım Koleksiyonu",
    description: "Konya Karatay Sarıyakup'ta özel tasarım elbiseler, şık takımlar ve yeni sezon butik koleksiyonu.",
    url: "https://missbetyy.com",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Miss Betyy Butik Logo" }],
    locale: "tr_TR",
  },
  twitter: {
    card: "summary_large_image",
    title: "Miss Betyy Butik | Kadın Giyim & Butik Koleksiyonu",
    description: "Konya Karatay Sarıyakup'ta özel tasarım elbiseler ve şık butik parçalar.",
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
    "name": "Miss Betyy Butik",
    "description": "Konya Karatay Sarıyakup'ta özel tasarım elbiseler, şık takımlar ve yeni sezon butik koleksiyonu.",
    "url": "https://missbetyy.com",
    "telephone": "+905320532085",
    "address": {
      "@type": "PostalAddress",
      "streetAddress": "Sarıyakup, Karaman Cd.",
      "addressLocality": "Karatay",
      "addressRegion": "Konya",
      "postalCode": "42020",
      "addressCountry": "TR"
    },
    "logo": "https://missbetyy.com/favicon.svg",
    "image": "https://missbetyy.com/og-image.png",
    "priceRange": "₺₺",
    "sameAs": [
      "https://www.instagram.com/misbetyy"
    ]
  };

  return (
    <html lang="tr">
      <head>
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <link rel="icon" type="image/x-icon" href="/favicon.ico" />
        <link rel="shortcut icon" href="/favicon.ico" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="antialiased min-h-screen">
        {(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || process.env.NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY) && (
          <Script
            src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
            strategy="afterInteractive"
          />
        )}
        <CustomerAuthProvider>
          <CartProvider>
            {children}
            <CustomerAuthModal />
          </CartProvider>
        </CustomerAuthProvider>
      </body>
    </html>
  );
}
