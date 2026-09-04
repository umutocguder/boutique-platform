import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Boutique Studio — Modern Butik & Sosyal Medya Yönetimi",
  description: "Dinamik vitrin şablonları, marka kimliği oluşturma ve sosyal medya içerik planlayıcısı.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr">
      <body className="antialiased min-h-screen">
        {children}
      </body>
    </html>
  );
}
