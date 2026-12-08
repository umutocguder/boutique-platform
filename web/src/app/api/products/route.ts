/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-request";
import { findInvalidCatalogProducts, findInvalidStockDeltas } from "@/lib/catalog-validation";
import {
  deleteSingleProductById,
  loadProductsCatalogWithMeta,
  resetProductsCatalog,
  saveAdminProductsCatalog,
} from "@/lib/order-store";
import type { StockDelta } from "@/lib/order-store";
import type { StoreProduct } from "@/lib/store-service";

export async function GET(request: NextRequest) {
  try {
    const { products, customized } = await loadProductsCatalogWithMeta();
    // Storefront visitors and admins both require fresh catalog stock and pricing without CDN caching.
    const headers = (await isAdminRequest(request))
      ? { "Cache-Control": "no-store, private" }
      : { "Cache-Control": "no-store, must-revalidate" };

    return NextResponse.json(
      {
        products,
        customized,
        count: products.length,
      },
      { headers }
    );
  } catch (err: unknown) {
    console.error("[products] catalog read failed", err);
    return NextResponse.json({ error: "Katalog okunamadı" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    if (!body || !Array.isArray(body.products)) {
      return NextResponse.json({ error: "Geçersiz ürün listesi verisi" }, { status: 400 });
    }

    const invalid = findInvalidCatalogProducts(body.products) ?? findInvalidStockDeltas(body.stockDeltas);
    if (invalid) {
      return NextResponse.json({ error: invalid }, { status: 400 });
    }

    // The editor's stock values are not written: only the admin's relative stock changes are applied.
    const stockDeltas = (body.stockDeltas ?? []) as StockDelta[];
    const { products } = await saveAdminProductsCatalog(body.products as StoreProduct[], stockDeltas);

    return NextResponse.json({
      success: true,
      message: "Ürünler sunucuda başarıyla güncellendi",
      count: products.length,
      products,
    });
  } catch (err: unknown) {
    if (err instanceof Error && err.message === "STOCK_DELTA_UNKNOWN_KEY") {
      return NextResponse.json({ error: "Stok değişikliği ürünün bilinmeyen bir beden veya rengine ait." }, { status: 400 });
    }
    console.error("[products] catalog save failed", err);
    return NextResponse.json({ error: "Ürünler sunucuya kaydedilemedi." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const reset = searchParams.get("reset");

    if (reset === "true") {
      const products = await resetProductsCatalog();
      return NextResponse.json({
        success: true,
        message: "Katalog orijinal varsayılanlara sıfırlandı",
        products,
      });
    }

    if (id) {
      const remainingCount = await deleteSingleProductById(id);
      return NextResponse.json({
        success: true,
        message: `ID ${id} ürünü silindi`,
        count: remainingCount,
      });
    }

    // Deleting the whole catalog needs an explicit reset=true; a bare DELETE never wipes the store.
    return NextResponse.json(
      { error: "Silme için ürün kimliği (id) veya reset=true parametresi gerekli." },
      { status: 400 }
    );
  } catch (err: unknown) {
    console.error("[products] catalog delete failed", err);
    return NextResponse.json({ error: "Ürün silinemedi." }, { status: 500 });
  }
}
