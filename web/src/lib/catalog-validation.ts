/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { isSafeExternalUrl, isSafeImageUrl } from "./security.ts";

// Admin catalog writes are checked here before they reach D1, so a bad price or stock value cannot enter the store.
const MAX_PRODUCTS = 500;
const MAX_PRICE = 1_000_000;
const MAX_STOCK = 1_000_000;
const MAX_STOCK_DELTAS = 5000;

type Rec = Record<string, unknown>;

function isRecord(value: unknown): value is Rec {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isText(value: unknown, maxLength: number, minLength = 0): value is string {
  return typeof value === "string" && value.length >= minLength && value.length <= maxLength;
}

function isMoney(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= MAX_PRICE &&
    Math.abs(Math.round(value * 100) - value * 100) < 1e-6
  );
}

function isStockCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= MAX_STOCK;
}

function isTextList(value: unknown, maxItems: number, maxLength: number): boolean {
  return Array.isArray(value) && value.length <= maxItems && value.every((item) => isText(item, maxLength));
}

function isOptionalStockMap(value: unknown): boolean {
  return value === undefined || value === null || (isRecord(value) && Object.values(value).every(isStockCount));
}

function isValidProduct(product: unknown, ids: Set<string>): boolean {
  if (!isRecord(product)) return false;
  const { id, title, slug, description, category, price, discountPrice, sizes, colors } = product;
  if (!isText(id, 100, 1) || ids.has(id)) return false;
  ids.add(id);
  if (
    !isText(title, 200, 1) ||
    !isText(slug, 200) ||
    !isText(description, 5000) ||
    !isText(category, 100, 1) ||
    category.trim().length === 0
  ) {
    return false;
  }
  if (!isMoney(price)) return false;
  if (discountPrice !== undefined && discountPrice !== null && (!isMoney(discountPrice) || discountPrice > price)) {
    return false;
  }
  if (!isTextList(sizes, 100, 50) || !isTextList(colors, 100, 50)) return false;
  if (product.imageUrl !== undefined) {
    if (!isText(product.imageUrl, 2048)) return false;
    if (product.imageUrl.trim() && !isSafeImageUrl(product.imageUrl)) return false;
  }
  if (product.shopierUrl !== undefined) {
    if (!isText(product.shopierUrl, 2048)) return false;
    if (product.shopierUrl.trim() && !isSafeExternalUrl(product.shopierUrl)) return false;
  }
  if (product.images !== undefined) {
    if (!isTextList(product.images, 20, 2048)) return false;
    if (!(product.images as string[]).every((img) => !img.trim() || isSafeImageUrl(img))) return false;
  }
  if (!isOptionalStockMap(product.sizeStocks)) return false;

  const { colorVariants } = product;
  if (colorVariants !== undefined) {
    if (!Array.isArray(colorVariants) || colorVariants.length > 50) return false;
    const variantsValid = colorVariants.every(
      (variant) =>
        isRecord(variant) &&
        isText(variant.color, 100) &&
        isTextList(variant.sizes, 100, 50) &&
        isOptionalStockMap(variant.sizeStocks)
    );
    if (!variantsValid) return false;
  }
  return true;
}

// Returns a user-facing message for the first invalid input, or null when the catalog is valid.
export function findInvalidCatalogProducts(products: unknown): string | null {
  if (!Array.isArray(products) || products.length > MAX_PRODUCTS) {
    return "Geçersiz ürün listesi verisi";
  }
  const ids = new Set<string>();
  return products.every((product) => isValidProduct(product, ids))
    ? null
    : "Ürün bilgilerinden biri geçersiz (fiyat, stok, kimlik veya metin uzunluğu).";
}

// Stock is never written absolutely by a catalog save; these are the admin's relative changes.
export function findInvalidStockDeltas(deltas: unknown): string | null {
  if (deltas === undefined || deltas === null) return null;
  if (!Array.isArray(deltas) || deltas.length > MAX_STOCK_DELTAS) return "Geçersiz stok değişikliği verisi";
  const valid = deltas.every(
    (item) =>
      isRecord(item) &&
      isText(item.productId, 100, 1) &&
      isText(item.color, 100) &&
      isText(item.size, 50, 1) &&
      typeof item.delta === "number" &&
      Number.isInteger(item.delta) &&
      Math.abs(item.delta) <= MAX_STOCK
  );
  return valid ? null : "Geçersiz stok değişikliği verisi";
}

type StockCells = {
  sizes?: string[];
  sizeStocks?: Record<string, number>;
  colorVariants?: Array<{ color: string; sizes: string[]; sizeStocks?: Record<string, number> }>;
};

// A size without a stock number is sold without limit and never deducted, so the admin panel refuses to save it.
export function findMissingStockCells(product: StockCells): string[] {
  const has = (stocks: Record<string, number> | undefined, size: string) => typeof stocks?.[size] === "number";
  if (product.colorVariants && product.colorVariants.length > 0) {
    return product.colorVariants.flatMap((v) => v.sizes.filter((s) => !has(v.sizeStocks, s)).map((s) => `${v.color} / ${s}`));
  }
  return (product.sizes || []).filter((s) => !has(product.sizeStocks, s));
}
