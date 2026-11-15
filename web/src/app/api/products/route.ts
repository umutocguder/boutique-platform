/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import type { StoreProduct } from "@/lib/store-service";
import { isAdminRequest } from "@/lib/admin-request";
import {
  deleteSingleProductById,
  loadProductsCatalogWithMeta,
  persistProductsCatalog,
  resetProductsCatalog,
} from "@/lib/order-store";

export async function GET() {
  try {
    const { products, customized } = await loadProductsCatalogWithMeta();

    return NextResponse.json({
      products,
      customized,
      count: products.length,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Katalog okunamadı";
    return NextResponse.json({ error: msg }, { status: 500 });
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

    const products = body.products as StoreProduct[];
    await persistProductsCatalog(products, true);

    return NextResponse.json({
      success: true,
      message: "Ürünler sunucuda başarıyla güncellendi",
      count: products.length,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Sunucu hatası";
    return NextResponse.json({ error: msg }, { status: 500 });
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

    await persistProductsCatalog([], true);

    return NextResponse.json({
      success: true,
      message: "Tüm ürünler silindi",
      count: 0,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Sunucu hatası";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
