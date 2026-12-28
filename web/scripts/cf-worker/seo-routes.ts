/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

// Worker handlers for crawlable product pages (/urun/<id>) and the dynamic sitemap. Callers add security headers.
import { loadProductsCatalogWithMeta, loadProductUpdatedAtById } from "../../src/lib/order-store.ts";
import {
  buildSitemapEntries,
  buildSitemapXml,
  injectProductSeo,
  productIdFromPathname,
  renderProductNotFoundHtml,
  SITE_URL,
} from "../../src/lib/product-seo.ts";
import type { WorkerRuntimeBindings } from "../../src/lib/runtime-env.ts";

type AssetsBinding = NonNullable<WorkerRuntimeBindings["ASSETS"]>;

const UNAVAILABLE_TEXT = "Geçici olarak hizmet verilemiyor.";

function textResponse(body: string, status: number, contentType: string, cacheControl: string): Response {
  return new Response(body, {
    status,
    headers: { "Content-Type": contentType, "Cache-Control": cacheControl },
  });
}

export async function handleProductPageRequest(
  request: Request,
  assets: AssetsBinding | undefined
): Promise<Response> {
  const url = new URL(request.url);
  const productId = productIdFromPathname(url.pathname);
  if (productId === null) {
    return textResponse("Not Found", 404, "text/plain; charset=utf-8", "public, max-age=0, must-revalidate");
  }

  try {
    const { products } = await loadProductsCatalogWithMeta();
    const product = products.find((candidate) => candidate.id === productId);
    if (!product) {
      return textResponse(renderProductNotFoundHtml(), 404, "text/html; charset=utf-8", "public, max-age=0, must-revalidate");
    }

    if (!assets) {
      return textResponse(UNAVAILABLE_TEXT, 503, "text/plain; charset=utf-8", "no-store");
    }
    // The storefront shell is the exported "/" page; the client opens the product modal from the URL.
    const shell = await assets.fetch(new Request(new URL("/", url)));
    const contentType = shell.headers.get("content-type") || "";
    if (!shell.ok || !contentType.includes("text/html")) {
      return textResponse(UNAVAILABLE_TEXT, 503, "text/plain; charset=utf-8", "no-store");
    }

    const html = injectProductSeo(await shell.text(), product);
    return new Response(request.method === "HEAD" ? null : html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "public, max-age=0, must-revalidate",
      },
    });
  } catch (error) {
    console.error("[seo] product page failed", productId, error);
    return textResponse(UNAVAILABLE_TEXT, 503, "text/plain; charset=utf-8", "no-store");
  }
}

export async function handleSitemapRequest(request: Request): Promise<Response> {
  const edgeCache =
    typeof caches !== "undefined" && "default" in caches
      ? (caches as unknown as { default: Cache }).default
      : null;
  const cacheKey = new Request(new URL("/sitemap.xml", request.url).toString(), { method: "GET" });

  if (edgeCache) {
    try {
      const cached = await edgeCache.match(cacheKey);
      if (cached) {
        return new Response(request.method === "HEAD" ? null : cached.body, {
          status: cached.status,
          headers: cached.headers,
        });
      }
    } catch {
      // Ignore Cache API lookup failures and generate fresh XML
    }
  }

  try {
    const [{ products }, updatedAtById] = await Promise.all([loadProductsCatalogWithMeta(), loadProductUpdatedAtById()]);
    const xml = buildSitemapXml(buildSitemapEntries(products, updatedAtById, SITE_URL));
    const headers = {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=3600",
    };

    if (edgeCache) {
      try {
        await edgeCache.put(cacheKey, new Response(xml, { status: 200, headers }));
      } catch {
        // Ignore Cache API write failures
      }
    }

    return new Response(request.method === "HEAD" ? null : xml, {
      status: 200,
      headers,
    });
  } catch (error) {
    console.error("[seo] sitemap failed", error);
    return textResponse(UNAVAILABLE_TEXT, 503, "text/plain; charset=utf-8", "no-store");
  }
}
