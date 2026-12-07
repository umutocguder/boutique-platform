import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Siparişlerim & Hesabım | Miss Betyy Butik",
  robots: { index: false, follow: false },
};

export default function SiparislerimLayout({ children }: { children: React.ReactNode }) {
  return children;
}
