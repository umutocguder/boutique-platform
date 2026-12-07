/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildProductSeo,
  buildSitemapXml,
  escapeHtml,
  injectProductSeo,
  productIdFromPathname,
  productPathFor,
  serializeJsonForScript,
} from "../src/lib/product-seo.ts";
import type { StoreProduct } from "../src/lib/store-service.ts";
import { createTestD1Database } from "../src/lib/d1/sqlite-adapter.ts";
import { persistProductsCatalog } from "../src/lib/d1/store-repository.ts";
import { runWithWorkerContext } from "../src/lib/runtime-env.ts";
import { handleProductPageRequest, handleSitemapRequest } from "../scripts/cf-worker/seo-routes.ts";

const SITE = "https://missbetyy.com";

function makeProduct(overrides: Partial<StoreProduct> = {}): StoreProduct {
  return {
    id: "sku-1",
    boutiqueId: "b_misbetyy",
    title: "Gece Elbisesi",
    slug: "gece-elbisesi",
    description: "İpek   kumaş\nyumuşak kesim",
    price: 1000,
    category: "Elbise",
    sizes: ["S", "M"],
    colors: ["Siyah"],
    inStock: true,
    imageUrl: "/products/gece.jpg",
    ...overrides,
  };
}

// Returns the Product JSON-LD block, skipping the layout's own ClothingStore block.
function extractJsonLd(html: string): Record<string, unknown> {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(
    (match) => JSON.parse(match[1]) as Record<string, unknown>
  );
  const product = blocks.find((block) => block["@type"] === "Product");
  assert.ok(product, "Product JSON-LD script is present");
  return product;
}

const SHELL = [
  "<!doctype html><html lang=\"tr\"><head>",
  "<meta charset=\"utf-8\">",
  "<title>Miss Betyy Butik | Ana Sayfa</title>",
  "<meta name=\"description\" content=\"ana sayfa\"/>",
  "<link rel=\"canonical\" href=\"/\"/>",
  "<meta property=\"og:title\" content=\"ana\"/>",
  "<meta name=\"twitter:card\" content=\"summary\"/>",
  "<link rel=\"icon\" href=\"/favicon.svg\"/>",
  "<script type=\"application/ld+json\">{\"@type\":\"ClothingStore\"}</script>",
  "<script>self.__next_f=[]</script>",
  "</head><body><div id=\"root\">shell</div></body></html>",
].join("");

test("escapeHtml escapes every attribute and text delimiter", () => {
  assert.equal(escapeHtml(`<a href="x">'&'</a>`), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
});

test("serializeJsonForScript cannot close the script tag or open a comment", () => {
  const serialized = serializeJsonForScript({ name: "</script><!-- & \u2028" });
  assert.doesNotMatch(serialized, /<\/script/i);
  assert.doesNotMatch(serialized, /<!--/);
  assert.doesNotMatch(serialized, /&/);
  assert.deepEqual(JSON.parse(serialized), { name: "</script><!-- & \u2028" });
});

test("productIdFromPathname accepts /urun/<id> with optional trailing slash and decodes once", () => {
  assert.equal(productIdFromPathname("/urun/mb-01"), "mb-01");
  assert.equal(productIdFromPathname("/urun/mb-01/"), "mb-01");
  assert.equal(productIdFromPathname("/urun/a%20b"), "a b");
  assert.equal(productIdFromPathname("/urun/"), null);
  assert.equal(productIdFromPathname("/urun/a/b"), null);
  assert.equal(productIdFromPathname("/urun/%E0%A4%A"), null);
  assert.equal(productIdFromPathname("/"), null);
  assert.equal(productPathFor("a b/c"), "/urun/a%20b%2Fc");
});

test("buildProductSeo uses the discount price, stock availability and an absolute image", () => {
  const seo = buildProductSeo(makeProduct({ discountPrice: 750, imageUrl: "/products/gece.jpg" }), SITE);
  assert.equal(seo.price, "750.00");
  assert.equal(seo.canonical, `${SITE}/urun/sku-1`);
  assert.equal(seo.image, `${SITE}/products/gece.jpg`);
  assert.equal(seo.title, "Gece Elbisesi | Miss Betyy Butik");
  assert.equal(seo.description, "İpek kumaş yumuşak kesim");

  const jsonLd = seo.jsonLd;
  assert.equal(jsonLd["@type"], "Product");
  assert.equal(jsonLd.name, "Gece Elbisesi");
  assert.equal(jsonLd.sku, "sku-1");
  assert.deepEqual(jsonLd.brand, { "@type": "Brand", name: "Miss Betyy" });
  assert.deepEqual(jsonLd.image, [`${SITE}/products/gece.jpg`]);
  assert.deepEqual(jsonLd.offers, {
    "@type": "Offer",
    url: `${SITE}/urun/sku-1`,
    priceCurrency: "TRY",
    price: "750.00",
    availability: "https://schema.org/InStock",
    itemCondition: "https://schema.org/NewCondition",
  });
});

test("buildProductSeo marks sold-out products OutOfStock and ignores non-discount prices", () => {
  const seo = buildProductSeo(makeProduct({ inStock: false, discountPrice: 1200 }), SITE);
  assert.equal(seo.price, "1000.00");
  assert.equal(seo.availability, "OutOfStock");
  assert.equal((seo.jsonLd.offers as { availability: string }).availability, "https://schema.org/OutOfStock");
});

test("buildProductSeo falls back to the og image and truncates long descriptions", () => {
  const seo = buildProductSeo(makeProduct({ imageUrl: "javascript:alert(1)", description: "a".repeat(400) }), SITE);
  assert.equal(seo.image, `${SITE}/og-image.png`);
  assert.equal(seo.description.length, 160);
  assert.ok(seo.description.endsWith("…"));
});

test("injectProductSeo escapes hostile titles and descriptions in every head tag", () => {
  const evil = `</title><script>alert("x")</script>`;
  const product = makeProduct({ title: evil, description: `"><img src=x onerror=alert(1)>` });
  const html = injectProductSeo(SHELL, product, SITE);

  assert.doesNotMatch(html, /<script>alert/);
  assert.doesNotMatch(html, /<img src=x/);
  assert.match(html, /<title>&lt;\/title&gt;&lt;script&gt;alert\(&quot;x&quot;\)&lt;\/script&gt; \| Miss Betyy Butik<\/title>/);
  assert.match(html, /content="&quot;&gt;&lt;img src=x onerror=alert\(1\)&gt;"/);
  // The JSON-LD payload carries the raw name but cannot break out of its script element.
  const jsonLd = extractJsonLd(html);
  assert.equal(jsonLd.name, evil);
});

test("injectProductSeo replaces the shell head tags once and keeps body and inline scripts intact", () => {
  const html = injectProductSeo(SHELL, makeProduct(), SITE);

  assert.equal((html.match(/<title>/g) || []).length, 1);
  assert.equal((html.match(/rel="canonical"/g) || []).length, 1);
  assert.equal((html.match(/name="description"/g) || []).length, 1);
  assert.equal((html.match(/property="og:title"/g) || []).length, 1);
  assert.equal((html.match(/name="twitter:card"/g) || []).length, 1);
  assert.doesNotMatch(html, /Ana Sayfa/);
  assert.doesNotMatch(html, /content="ana sayfa"/);
  assert.match(html, /<meta property="og:url" content="https:\/\/missbetyy\.com\/urun\/sku-1">/);
  assert.match(html, /<meta property="product:price:currency" content="TRY">/);

  // Existing scripts (including the layout's ClothingStore JSON-LD) and the icon survive.
  assert.match(html, /<link rel="icon" href="\/favicon\.svg"\/>/);
  assert.match(html, /<script>self\.__next_f=\[\]<\/script>/);
  assert.match(html, /<script type="application\/ld\+json">\{"@type":"ClothingStore"\}<\/script>/);
  assert.match(html, /<div id="root">shell<\/div>/);
  assert.equal((html.match(/application\/ld\+json/g) || []).length, 2);
});

test("buildSitemapXml escapes URLs and omits lastmod when it is unknown", () => {
  const xml = buildSitemapXml([
    { loc: `${SITE}/urun/a&b`, lastmod: "2026-12-01T10:00:00.000Z", changefreq: "weekly", priority: 0.8 },
    { loc: `${SITE}/` },
  ]);
  assert.match(xml, /<loc>https:\/\/missbetyy\.com\/urun\/a&amp;b<\/loc><lastmod>2026-12-01T10:00:00\.000Z<\/lastmod>/);
  assert.match(xml, /<url><loc>https:\/\/missbetyy\.com\/<\/loc><\/url>/);
});

// Worker handlers, backed by the SQLite test D1 with the real catalog repository.
async function seededDb() {
  const db = createTestD1Database();
  const products = [
    makeProduct({
      id: "sku-1",
      title: `Elbise "Gece" <script>x</script>`,
      price: 1000,
      discountPrice: 800,
      inStock: true,
    }),
    makeProduct({ id: "sku-2", title: "Takım", price: 500, inStock: false, imageUrl: undefined }),
  ];
  await runWithWorkerContext({ DB: db }, () => persistProductsCatalog(products, true));
  return db;
}

const ASSETS = {
  fetch: async () => new Response(SHELL, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } }),
};

test("product page: known product gets SEO head from D1, unknown and removed ids return 404", async () => {
  const db = await seededDb();
  try {
    await runWithWorkerContext({ DB: db }, async () => {
      const ok = await handleProductPageRequest(new Request(`${SITE}/urun/sku-1`), ASSETS);
      assert.equal(ok.status, 200);
      assert.equal(ok.headers.get("content-type"), "text/html; charset=utf-8");
      const body = await ok.text();
      assert.match(body, /<link rel="canonical" href="https:\/\/missbetyy\.com\/urun\/sku-1">/);
      assert.doesNotMatch(body, /<script>x<\/script>/);
      assert.equal(extractJsonLd(body)["@type"], "Product");
      assert.equal((extractJsonLd(body).offers as { price: string }).price, "800.00");

      const soldOut = await handleProductPageRequest(new Request(`${SITE}/urun/sku-2`), ASSETS);
      assert.equal(soldOut.status, 200);
      assert.match(await soldOut.text(), /OutOfStock/);

      const unknown = await handleProductPageRequest(new Request(`${SITE}/urun/yok`), ASSETS);
      assert.equal(unknown.status, 404);
      const unknownBody = await unknown.text();
      assert.match(unknownBody, /<meta name="robots" content="noindex">/);
      assert.doesNotMatch(unknownBody, /application\/ld\+json/);
    });

    // Removing a product from the catalog makes its URL a 404.
    await runWithWorkerContext({ DB: db }, () => persistProductsCatalog([makeProduct({ id: "sku-2", title: "Takım" })], true));
    await runWithWorkerContext({ DB: db }, async () => {
      const removed = await handleProductPageRequest(new Request(`${SITE}/urun/sku-1`), ASSETS);
      assert.equal(removed.status, 404);
    });
  } finally {
    db.close();
  }
});

test("product page: HEAD returns headers without a body and a failing shell is a 503", async () => {
  const db = await seededDb();
  try {
    await runWithWorkerContext({ DB: db }, async () => {
      const head = await handleProductPageRequest(new Request(`${SITE}/urun/sku-2`, { method: "HEAD" }), ASSETS);
      assert.equal(head.status, 200);
      assert.equal(await head.text(), "");

      const broken = {
        fetch: async () => new Response("missing", { status: 404, headers: { "content-type": "text/plain" } }),
      };
      const unavailable = await handleProductPageRequest(new Request(`${SITE}/urun/sku-2`), broken);
      assert.equal(unavailable.status, 503);
    });
  } finally {
    db.close();
  }
});

test("sitemap: lists static pages and every catalog product with lastmod from updated_at", async () => {
  const db = await seededDb();
  try {
    await runWithWorkerContext({ DB: db }, async () => {
      const row = await db.prepare("SELECT updated_at FROM products WHERE id = ?").bind("sku-1").first<{ updated_at: string }>();
      const response = await handleSitemapRequest(new Request(`${SITE}/sitemap.xml`));
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("content-type"), "application/xml; charset=utf-8");
      const xml = await response.text();

      assert.match(xml, /<loc>https:\/\/missbetyy\.com\/<\/loc>/);
      assert.match(xml, /<loc>https:\/\/missbetyy\.com\/hakkimizda<\/loc>/);
      assert.match(xml, /<loc>https:\/\/missbetyy\.com\/sozlesmeler\/kvkk-ve-cerez-politikasi<\/loc>/);
      assert.match(xml, /<loc>https:\/\/missbetyy\.com\/urun\/sku-2<\/loc>/);
      assert.match(
        xml,
        new RegExp(`<loc>https://missbetyy\\.com/urun/sku-1</loc><lastmod>${new Date(row!.updated_at).toISOString().replace(/\./g, "\\.")}</lastmod>`)
      );
    });
  } finally {
    db.close();
  }
});
