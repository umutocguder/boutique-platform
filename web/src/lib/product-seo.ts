/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

// Pure helpers shared by the storefront (product URLs) and the Cloudflare Worker (SEO HTML, sitemap).
import type { StoreProduct } from "./store-service.ts";

export const SITE_URL = "https://missbetyy.com";
const BRAND_NAME = "Miss Betyy Butik";
const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.png`;
const PRODUCT_PATH_RE = /^\/urun\/([^/]+)\/?$/;
const SEO_META_RE = /\b(?:name|property)=["'](?:description|og:[^"']*|twitter:[^"']*)["']/i;

export function productPathFor(productId: string): string {
  return `/urun/${encodeURIComponent(productId)}`;
}

// Accepts the raw (percent-encoded) pathname, as the browser and the Worker's URL object expose it.
export function productIdFromPathname(pathname: string): string | null {
  const match = PRODUCT_PATH_RE.exec(pathname);
  if (!match) return null;
  try {
    const id = decodeURIComponent(match[1]).trim();
    return id || null;
  } catch {
    return null;
  }
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// JSON inside a <script> must not be able to close the tag or start an HTML comment.
export function serializeJsonForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}

function absoluteUrl(candidate: string | undefined): string | null {
  if (!candidate) return null;
  try {
    const url = new URL(candidate, SITE_URL);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

export interface ProductSeo {
  title: string;
  description: string;
  canonical: string;
  image: string;
  price: string;
  availability: "InStock" | "OutOfStock";
  jsonLd: Record<string, unknown>;
}

export function buildProductSeo(product: StoreProduct, siteUrl: string = SITE_URL): ProductSeo {
  const canonical = `${siteUrl}${productPathFor(product.id)}`;
  const rawDescription = (product.description || "").replace(/\s+/g, " ").trim();
  const description = truncate(rawDescription || `${product.title} - ${BRAND_NAME}`, 160);
  const image =
    absoluteUrl(product.images?.[0]) ?? absoluteUrl(product.imageUrl) ?? DEFAULT_OG_IMAGE;
  const hasDiscount = typeof product.discountPrice === "number" && product.discountPrice < product.price;
  const price = (hasDiscount ? product.discountPrice! : product.price).toFixed(2);
  const availability = product.inStock === false ? "OutOfStock" : "InStock";

  return {
    title: `${product.title} | ${BRAND_NAME}`,
    description,
    canonical,
    image,
    price,
    availability,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "Product",
      name: product.title,
      description,
      image: [image],
      sku: product.id,
      category: product.category,
      brand: { "@type": "Brand", name: "Miss Betyy" },
      url: canonical,
      offers: {
        "@type": "Offer",
        url: canonical,
        priceCurrency: "TRY",
        price,
        availability: `https://schema.org/${availability}`,
        itemCondition: "https://schema.org/NewCondition",
      },
    },
  };
}

function renderSeoHeadTags(seo: ProductSeo): string {
  const meta = (attrs: Record<string, string>) =>
    `<meta ${Object.entries(attrs)
      .map(([key, value]) => `${key}="${escapeHtml(value)}"`)
      .join(" ")}>`;
  return [
    `<title>${escapeHtml(seo.title)}</title>`,
    meta({ name: "description", content: seo.description }),
    `<link rel="canonical" href="${escapeHtml(seo.canonical)}">`,
    meta({ property: "og:type", content: "product" }),
    meta({ property: "og:site_name", content: BRAND_NAME }),
    meta({ property: "og:title", content: seo.title }),
    meta({ property: "og:description", content: seo.description }),
    meta({ property: "og:image", content: seo.image }),
    meta({ property: "og:url", content: seo.canonical }),
    meta({ property: "product:price:amount", content: seo.price }),
    meta({ property: "product:price:currency", content: "TRY" }),
    meta({ name: "twitter:card", content: "summary_large_image" }),
    meta({ name: "twitter:title", content: seo.title }),
    meta({ name: "twitter:description", content: seo.description }),
    meta({ name: "twitter:image", content: seo.image }),
    `<script type="application/ld+json">${serializeJsonForScript(seo.jsonLd)}</script>`,
  ].join("\n");
}

// Replaces the storefront shell's page-level head tags with the product's own; body and scripts stay byte-identical so CSP hashes still match.
export function injectProductSeo(shellHtml: string, product: StoreProduct, siteUrl: string = SITE_URL): string {
  const headEnd = shellHtml.indexOf("</head>");
  if (headEnd === -1) return shellHtml;
  const head = shellHtml
    .slice(0, headEnd)
    .replace(/<title\b[^>]*>[\s\S]*?<\/title>/i, "")
    .replace(/<meta\b[^>]*>/gi, (tag) => (SEO_META_RE.test(tag) ? "" : tag))
    .replace(/<link\b[^>]*rel=["']canonical["'][^>]*>/gi, "");
  return `${head}\n${renderSeoHeadTags(buildProductSeo(product, siteUrl))}\n${shellHtml.slice(headEnd)}`;
}

export function renderProductNotFoundHtml(): string {
  return [
    "<!doctype html>",
    '<html lang="tr">',
    "<head>",
    '<meta charset="utf-8">',
    '<meta name="robots" content="noindex">',
    "<title>Ürün bulunamadı | Miss Betyy Butik</title>",
    "</head>",
    "<body>",
    '<main><h1>Ürün bulunamadı</h1><p><a href="/">Mağazaya dön</a></p></main>',
    "</body>",
    "</html>",
  ].join("\n");
}

export interface SitemapEntry {
  loc: string;
  lastmod?: string;
  changefreq?: "daily" | "weekly" | "monthly" | "yearly";
  priority?: number;
}

export function buildSitemapXml(entries: SitemapEntry[]): string {
  const urls = entries.map((entry) => {
    const lastmod = entry.lastmod ? `<lastmod>${escapeHtml(entry.lastmod)}</lastmod>` : "";
    const changefreq = entry.changefreq ? `<changefreq>${entry.changefreq}</changefreq>` : "";
    const priority = entry.priority !== undefined ? `<priority>${entry.priority.toFixed(1)}</priority>` : "";
    return `<url><loc>${escapeHtml(entry.loc)}</loc>${lastmod}${changefreq}${priority}</url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}

export const STATIC_SITEMAP_PAGES: readonly { path: string; changefreq: SitemapEntry["changefreq"]; priority: number }[] = [
  { path: "/", changefreq: "daily", priority: 1.0 },
  { path: "/hakkimizda", changefreq: "monthly", priority: 0.6 },
  { path: "/iletisim", changefreq: "monthly", priority: 0.6 },
  { path: "/sozlesmeler/mesafeli-satis-sozlesmesi", changefreq: "yearly", priority: 0.3 },
  { path: "/sozlesmeler/on-bilgilendirme-formu", changefreq: "yearly", priority: 0.3 },
  { path: "/sozlesmeler/iade-ve-iptal-kosullari", changefreq: "yearly", priority: 0.3 },
  { path: "/sozlesmeler/gizlilik-ve-guvenlik-politikasi", changefreq: "yearly", priority: 0.3 },
  { path: "/sozlesmeler/kvkk-ve-cerez-politikasi", changefreq: "yearly", priority: 0.3 },
];

export function buildSitemapEntries(
  products: readonly StoreProduct[],
  lastModifiedById: ReadonlyMap<string, string>,
  siteUrl: string = SITE_URL
): SitemapEntry[] {
  // Static pages get no lastmod: no real change date is tracked for them.
  const staticEntries = STATIC_SITEMAP_PAGES.map((page) => ({
    loc: `${siteUrl}${page.path}`,
    changefreq: page.changefreq,
    priority: page.priority,
  }));
  const productEntries = products.map((product) => {
    const updatedAt = lastModifiedById.get(product.id);
    const parsed = updatedAt ? new Date(updatedAt) : null;
    const lastmod = parsed && !Number.isNaN(parsed.getTime()) ? parsed.toISOString() : undefined;
    return {
      loc: `${siteUrl}${productPathFor(product.id)}`,
      ...(lastmod ? { lastmod } : {}),
      changefreq: "weekly" as const,
      priority: 0.8,
    };
  });
  return [...staticEntries, ...productEntries];
}
