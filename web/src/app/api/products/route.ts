/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { StoreProduct, DEFAULT_STORE_PRODUCTS } from "@/lib/store-service";
import { isAdminRequest } from "@/lib/crypto-auth";
import {
  firestoreDeleteDoc,
  firestoreGetDoc,
  firestoreSetDoc,
  isFirestoreConfigured,
} from "@/lib/firestore-rest";
import fs from "fs";
import path from "path";
import os from "os";

const CATALOG_COLLECTION = "misbetyy_catalog";
const CATALOG_DOC_ID = "main";

let inMemoryProducts: StoreProduct[] | null = null;
let hasCustomizedProducts = false;

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "products.json");
const TMP_DATA_FILE = path.join(os.tmpdir(), "misbetyy_products.json");

interface StoredCatalogDoc {
  products: StoreProduct[];
  customized: boolean;
  updatedAt: string;
}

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
    } catch {}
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
  } catch {}

  try {
    fs.writeFileSync(TMP_DATA_FILE, payload, "utf-8");
  } catch {}
}

async function resolveProducts(): Promise<{ products: StoreProduct[]; customized: boolean }> {
  if (isFirestoreConfigured()) {
    try {
      const cloudDoc = await firestoreGetDoc<StoredCatalogDoc>(CATALOG_COLLECTION, CATALOG_DOC_ID);
      if (cloudDoc && Array.isArray(cloudDoc.products)) {
        inMemoryProducts = cloudDoc.products;
        hasCustomizedProducts = cloudDoc.customized ?? true;
        return { products: inMemoryProducts, customized: hasCustomizedProducts };
      }
    } catch {}
  }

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

  return { products: inMemoryProducts, customized: hasCustomizedProducts };
}

async function persistProducts(products: StoreProduct[], customized: boolean): Promise<void> {
  inMemoryProducts = products;
  hasCustomizedProducts = customized;
  writeStoredProductsToFile(products, customized);

  if (isFirestoreConfigured()) {
    try {
      const record: StoredCatalogDoc = {
        products,
        customized,
        updatedAt: new Date().toISOString(),
      };
      await firestoreSetDoc(CATALOG_COLLECTION, CATALOG_DOC_ID, record, {
        customized,
        count: products.length,
        updatedAt: record.updatedAt,
      });
    } catch {}
  }
}

export async function GET() {
  const { products, customized } = await resolveProducts();

  return NextResponse.json({
    products,
    customized,
    count: products.length,
  });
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
    await persistProducts(products, true);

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
      inMemoryProducts = DEFAULT_STORE_PRODUCTS;
      hasCustomizedProducts = false;
      try {
        if (fs.existsSync(DATA_FILE)) {
          fs.unlinkSync(DATA_FILE);
        }
      } catch {}
      try {
        if (fs.existsSync(TMP_DATA_FILE)) {
          fs.unlinkSync(TMP_DATA_FILE);
        }
      } catch {}
      if (isFirestoreConfigured()) {
        try {
          await firestoreDeleteDoc(CATALOG_COLLECTION, CATALOG_DOC_ID);
        } catch {}
      }
      return NextResponse.json({
        success: true,
        message: "Katalog orijinal varsayılanlara sıfırlandı",
        products: inMemoryProducts,
      });
    }

    if (id) {
      const { products: current } = await resolveProducts();
      const filtered = current.filter((p) => p.id !== id);
      await persistProducts(filtered, true);

      return NextResponse.json({
        success: true,
        message: `ID ${id} ürünü silindi`,
        count: filtered.length,
      });
    }

    await persistProducts([], true);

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
