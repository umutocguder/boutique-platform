/**
 * Created by 11hopem (11 Hopem Software Ltd. Şti.)
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11 Hopem Software Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { StoreProduct, DEFAULT_STORE_PRODUCTS } from "@/lib/store-service";
import fs from "fs";
import path from "path";
import os from "os";

// In-memory cache for serverless environment
let inMemoryProducts: StoreProduct[] | null = null;
let hasCustomizedProducts = false;

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "products.json");
const TMP_DATA_FILE = path.join(os.tmpdir(), "misbetyy_products.json");

function readStoredProductsFromFile(): { products: StoreProduct[]; customized: boolean } | null {
  for (const filePath of [DATA_FILE, TMP_DATA_FILE]) {
    try {
      if (fs.existsSync(filePath)) {
        const content = fs.readFileSync(filePath, "utf-8");
        const parsed = JSON.parse(content);
        if (parsed && Array.isArray(parsed.products)) {
          return { products: parsed.products, customized: parsed.customized ?? true };
        }
      }
    } catch {
      // Continue to next file
    }
  }
  return null;
}

function writeStoredProductsToFile(products: StoreProduct[], customized: boolean): void {
  const payload = JSON.stringify({ products, customized, updatedAt: new Date().toISOString() }, null, 2);

  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, payload, "utf-8");
  } catch {
    // Non-blocking in read-only environments
  }

  try {
    fs.writeFileSync(TMP_DATA_FILE, payload, "utf-8");
  } catch {
    // Non-blocking
  }
}

export async function GET() {
  if (inMemoryProducts === null) {
    const fileData = readStoredProductsFromFile();
    if (fileData) {
      inMemoryProducts = fileData.products;
      hasCustomizedProducts = fileData.customized;
    } else {
      inMemoryProducts = DEFAULT_STORE_PRODUCTS;
      hasCustomizedProducts = false;
    }
  }

  return NextResponse.json({
    products: inMemoryProducts,
    customized: hasCustomizedProducts,
    count: inMemoryProducts.length
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body || !Array.isArray(body.products)) {
      return NextResponse.json({ error: "Geçersiz ürün listesi verisi" }, { status: 400 });
    }

    const products = body.products as StoreProduct[];
    inMemoryProducts = products;
    hasCustomizedProducts = true;
    writeStoredProductsToFile(products, true);

    return NextResponse.json({
      success: true,
      message: "Ürünler sunucuda başarıyla güncellendi",
      count: products.length
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Sunucu hatası";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const reset = searchParams.get("reset");

    if (reset === "true") {
      inMemoryProducts = DEFAULT_STORE_PRODUCTS;
      hasCustomizedProducts = false;
      try {
        if (fs.existsSync(DATA_FILE)) {
          fs.unlinkSync(DATA_FILE);
        }
      } catch {
        // Ignore
      }
      try {
        if (fs.existsSync(TMP_DATA_FILE)) {
          fs.unlinkSync(TMP_DATA_FILE);
        }
      } catch {
        // Ignore
      }
      return NextResponse.json({
        success: true,
        message: "Katalog orijinal varsayılanlara sıfırlandı",
        products: inMemoryProducts
      });
    }

    if (id) {
      const current = inMemoryProducts ?? DEFAULT_STORE_PRODUCTS;
      inMemoryProducts = current.filter((p) => p.id !== id);
      hasCustomizedProducts = true;
      writeStoredProductsToFile(inMemoryProducts, true);

      return NextResponse.json({
        success: true,
        message: `ID ${id} ürünü silindi`,
        count: inMemoryProducts.length
      });
    }

    // Clear all products
    inMemoryProducts = [];
    hasCustomizedProducts = true;
    writeStoredProductsToFile([], true);

    return NextResponse.json({
      success: true,
      message: "Tüm ürünler silindi",
      count: 0
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Sunucu hatası";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
