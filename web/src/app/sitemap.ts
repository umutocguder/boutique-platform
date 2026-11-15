import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://missbetyy.com";
  const lastModified = new Date("2026-11-15T00:00:00Z");

  return [
    { url: `${baseUrl}/`, lastModified, changeFrequency: "daily", priority: 1.0 },
    { url: `${baseUrl}/store/misbetyy`, lastModified, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/hakkimizda`, lastModified, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/iletisim`, lastModified, changeFrequency: "monthly", priority: 0.6 },
    {
      url: `${baseUrl}/sozlesmeler/mesafeli-satis-sozlesmesi`,
      lastModified,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${baseUrl}/sozlesmeler/on-bilgilendirme-formu`,
      lastModified,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${baseUrl}/sozlesmeler/iade-ve-iptal-kosullari`,
      lastModified,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${baseUrl}/sozlesmeler/gizlilik-ve-guvenlik-politikasi`,
      lastModified,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${baseUrl}/sozlesmeler/kvkk-ve-cerez-politikasi`,
      lastModified,
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];
}
