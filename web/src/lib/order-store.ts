/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { Order } from "../types/index.ts";
import {
  DEFAULT_BOUTIQUE_SETTINGS,
  DEFAULT_STORE_PRODUCTS,
  mergeWithDefaultSettings,
} from "./store-service.ts";
import type { BoutiqueSettings, StoreProduct } from "./store-service.ts";
import {
  firestoreDeleteDoc,
  firestoreGetDoc,
  firestoreListDocs,
  firestoreSetDoc,
  isFirestoreConfigured,
} from "./firestore-rest.ts";

const ORDERS_COLLECTION = "misbetyy_orders";
const CATALOG_COLLECTION = "misbetyy_catalog";
const CATALOG_DOC_ID = "main";
const SETTINGS_COLLECTION = "misbetyy_settings";
const SETTINGS_DOC_ID = "main";
const DATA_DIR = path.join(process.cwd(), ".data");
const ORDERS_FILE = path.join(DATA_DIR, "orders.json");
const TMP_ORDERS_FILE = path.join(os.tmpdir(), "misbetyy_orders.json");
const PRODUCTS_FILE = path.join(DATA_DIR, "products.json");
const TMP_PRODUCTS_FILE = path.join(os.tmpdir(), "misbetyy_products.json");
const SETTINGS_FILE = path.join(DATA_DIR, "settings.json");
const TMP_SETTINGS_FILE = path.join(os.tmpdir(), "misbetyy_settings.json");

function readStoredOrders(): Order[] {
  for (const filePath of [ORDERS_FILE, TMP_ORDERS_FILE]) {
    try {
      if (fs.existsSync(filePath)) {
        const content = fs.readFileSync(filePath, "utf-8");
        const parsed = JSON.parse(content);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
  }
  return [];
}

function writeStoredOrders(orders: Order[]): void {
  const payload = JSON.stringify(orders, null, 2);
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(ORDERS_FILE, payload, "utf-8");
  } catch {}

  try {
    fs.writeFileSync(TMP_ORDERS_FILE, payload, "utf-8");
  } catch {}
}

export interface StoredCatalogResult {
  products: StoreProduct[];
  customized: boolean;
}

export async function loadProductsCatalogWithMeta(): Promise<StoredCatalogResult> {
  if (isFirestoreConfigured()) {
    try {
      const cloudDoc = await firestoreGetDoc<{ products?: StoreProduct[]; customized?: boolean }>(
        CATALOG_COLLECTION,
        CATALOG_DOC_ID
      );
      if (cloudDoc && Array.isArray(cloudDoc.products) && (cloudDoc.products.length > 0 || cloudDoc.customized)) {
        return {
          products: cloudDoc.products,
          customized: cloudDoc.customized ?? true,
        };
      }
    } catch {}
  }

  for (const filePath of [PRODUCTS_FILE, TMP_PRODUCTS_FILE]) {
    try {
      if (fs.existsSync(filePath)) {
        const content = fs.readFileSync(filePath, "utf-8");
        const parsed = JSON.parse(content);
        if (parsed && Array.isArray(parsed.products) && (parsed.products.length > 0 || parsed.customized)) {
          return {
            products: parsed.products,
            customized: parsed.customized ?? true,
          };
        }
      }
    } catch {}
  }

  return { products: DEFAULT_STORE_PRODUCTS, customized: false };
}

export async function loadCurrentProductsCatalog(): Promise<StoreProduct[]> {
  const { products } = await loadProductsCatalogWithMeta();
  return products;
}

export async function persistProductsCatalog(products: StoreProduct[], customized = true): Promise<void> {
  const updatedAt = new Date().toISOString();
  const payload = JSON.stringify({ products, customized, updatedAt }, null, 2);

  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(PRODUCTS_FILE, payload, "utf-8");
  } catch {}

  try {
    fs.writeFileSync(TMP_PRODUCTS_FILE, payload, "utf-8");
  } catch {}

  if (isFirestoreConfigured()) {
    try {
      await firestoreSetDoc(
        CATALOG_COLLECTION,
        CATALOG_DOC_ID,
        { products, customized, updatedAt },
        { customized, count: products.length, updatedAt }
      );
    } catch {}
  }
}

export async function resetProductsCatalog(): Promise<StoreProduct[]> {
  for (const filePath of [PRODUCTS_FILE, TMP_PRODUCTS_FILE]) {
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch {}
  }
  if (isFirestoreConfigured()) {
    try {
      await firestoreDeleteDoc(CATALOG_COLLECTION, CATALOG_DOC_ID);
    } catch {}
  }
  return DEFAULT_STORE_PRODUCTS;
}

export async function loadCurrentSettings(): Promise<BoutiqueSettings> {
  if (isFirestoreConfigured()) {
    try {
      const cloudDoc = await firestoreGetDoc<{ settings?: Partial<BoutiqueSettings> }>(
        SETTINGS_COLLECTION,
        SETTINGS_DOC_ID
      );
      if (cloudDoc && typeof cloudDoc.settings === "object" && cloudDoc.settings !== null) {
        return mergeWithDefaultSettings(cloudDoc.settings as BoutiqueSettings);
      }
    } catch {}
  }

  for (const filePath of [SETTINGS_FILE, TMP_SETTINGS_FILE]) {
    try {
      if (fs.existsSync(filePath)) {
        const content = fs.readFileSync(filePath, "utf-8");
        const parsed = JSON.parse(content);
        if (parsed && typeof parsed.settings === "object" && parsed.settings !== null) {
          return mergeWithDefaultSettings(parsed.settings as BoutiqueSettings);
        }
      }
    } catch {}
  }

  return DEFAULT_BOUTIQUE_SETTINGS;
}

const IN_MEMORY_ORDERS: Order[] = readStoredOrders();

export async function loadAllOrders(): Promise<Order[]> {
  if (isFirestoreConfigured()) {
    try {
      const cloudOrders = await firestoreListDocs<Order>(ORDERS_COLLECTION, 200);
      cloudOrders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      return cloudOrders;
    } catch {}
  }
  return IN_MEMORY_ORDERS;
}

export async function saveOrderRecord(order: Order): Promise<void> {
  const existingIndex = IN_MEMORY_ORDERS.findIndex((item) => item.orderNumber === order.orderNumber);
  if (existingIndex >= 0) {
    IN_MEMORY_ORDERS[existingIndex] = order;
  } else {
    IN_MEMORY_ORDERS.unshift(order);
  }
  writeStoredOrders(IN_MEMORY_ORDERS);

  if (isFirestoreConfigured()) {
    try {
      await firestoreSetDoc(ORDERS_COLLECTION, order.orderNumber, order, {
        orderNumber: order.orderNumber,
        paymentStatus: order.paymentStatus,
        orderStatus: order.orderStatus,
        createdAt: order.createdAt,
      });
    } catch {}
  }
}

function normalizeOrderRef(value: string): string {
  return String(value || "").replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
}

export async function findOrderByNumber(orderNumber: string): Promise<Order | null> {
  const targetNorm = normalizeOrderRef(orderNumber);
  if (isFirestoreConfigured()) {
    try {
      const found = await firestoreGetDoc<Order>(ORDERS_COLLECTION, orderNumber);
      if (found) return found;
      const allCloud = await firestoreListDocs<Order>(ORDERS_COLLECTION, 200);
      const matchedCloud = allCloud.find(
        (item) =>
          item.orderNumber === orderNumber ||
          normalizeOrderRef(item.orderNumber) === targetNorm
      );
      if (matchedCloud) return matchedCloud;
    } catch {}
  }
  return (
    IN_MEMORY_ORDERS.find(
      (item) =>
        item.orderNumber === orderNumber ||
        normalizeOrderRef(item.orderNumber) === targetNorm
    ) ?? null
  );
}

function normalizePhoneDigits(phone?: string): string {
  const digits = String(phone || "").replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

function hasAnyRemainingTrackedStock(product: StoreProduct): boolean | null {
  const variantTotals: number[] = [];
  if (Array.isArray(product.colorVariants)) {
    for (const v of product.colorVariants) {
      if (v?.sizeStocks && Object.keys(v.sizeStocks).length > 0) {
        for (const val of Object.values(v.sizeStocks)) {
          variantTotals.push(Math.max(0, Number(val) || 0));
        }
      }
    }
  }
  if (variantTotals.length > 0) {
    return variantTotals.some((n) => n > 0);
  }
  if (product.sizeStocks && Object.keys(product.sizeStocks).length > 0) {
    return Object.values(product.sizeStocks).some((n) => Math.max(0, Number(n) || 0) > 0);
  }
  return null;
}

export function applyStockDeduction(
  products: StoreProduct[],
  order: Pick<Order, "items">
): { products: StoreProduct[]; changed: boolean } {
  let changed = false;
  const nextProducts = products.map((product) => ({
    ...product,
    sizeStocks: product.sizeStocks ? { ...product.sizeStocks } : undefined,
    colorVariants: product.colorVariants
      ? product.colorVariants.map((cv) => ({
          ...cv,
          sizeStocks: cv.sizeStocks ? { ...cv.sizeStocks } : undefined,
        }))
      : undefined,
  }));

  for (const item of order.items || []) {
    const qty = Math.max(1, Number(item.quantity) || 1);
    const size = String(item.size || "").trim();
    const colorLower = String(item.color || "").trim().toLowerCase();

    const product =
      nextProducts.find((p) => p.id === item.productId) ||
      nextProducts.find((p) => p.title === item.productTitle);

    if (!product || !size) continue;

    let deductedVariant = false;
    if (colorLower && Array.isArray(product.colorVariants)) {
      const variant = product.colorVariants.find((v) => v.color.trim().toLowerCase() === colorLower);
      if (variant?.sizeStocks && variant.sizeStocks[size] !== undefined) {
        const current = Math.max(0, Number(variant.sizeStocks[size]) || 0);
        const updated = Math.max(0, current - qty);
        if (updated !== current) {
          variant.sizeStocks[size] = updated;
          changed = true;
        }
        deductedVariant = true;
      }
    }

    if (!deductedVariant && product.sizeStocks && product.sizeStocks[size] !== undefined) {
      const current = Math.max(0, Number(product.sizeStocks[size]) || 0);
      const updated = Math.max(0, current - qty);
      if (updated !== current) {
        product.sizeStocks[size] = updated;
        changed = true;
      }
    }

    const stillHasStock = hasAnyRemainingTrackedStock(product);
    if (stillHasStock === false && product.inStock !== false) {
      product.inStock = false;
      changed = true;
    }
  }

  return { products: nextProducts, changed };
}

export async function deductStockForOrder(order: Order): Promise<Order> {
  if (order.stockDeducted) {
    return order;
  }

  const { products } = await loadProductsCatalogWithMeta();
  const { products: updatedProducts, changed } = applyStockDeduction(products, order);
  if (changed) {
    await persistProductsCatalog(updatedProducts, true);
  }

  return {
    ...order,
    stockDeducted: true,
  };
}

export async function hasCustomerPreviousPaidOrders(
  email?: string,
  phone?: string,
  excludeOrderNumber?: string
): Promise<boolean> {
  const normEmail = String(email || "").trim().toLowerCase();
  const normPhone = normalizePhoneDigits(phone);
  if (!normEmail && !normPhone) return false;

  const orders = await loadAllOrders();
  return orders.some((order) => {
    if (excludeOrderNumber && order.orderNumber === excludeOrderNumber) {
      return false;
    }
    if (order.paymentStatus !== "paid") {
      return false;
    }
    const orderEmail = String(order.customerEmail || "").trim().toLowerCase();
    const orderPhone = normalizePhoneDigits(order.customerPhone);
    return Boolean(
      (normEmail && orderEmail && orderEmail === normEmail) ||
        (normPhone && orderPhone && orderPhone === normPhone)
    );
  });
}

export async function anonymizeCustomerOrders(email: string, phones?: string[]): Promise<number> {
  const normEmail = String(email || "").trim().toLowerCase();
  const normPhones = new Set(
    (phones || []).map((p) => normalizePhoneDigits(p)).filter(Boolean)
  );
  if (!normEmail && normPhones.size === 0) return 0;

  const orders = await loadAllOrders();
  const now = new Date().toISOString();
  let count = 0;

  for (const order of orders) {
    const orderEmail = String(order.customerEmail || "").trim().toLowerCase();
    const orderPhone = normalizePhoneDigits(order.customerPhone);
    const matches =
      (normEmail && orderEmail === normEmail) || (orderPhone && normPhones.has(orderPhone));
    if (!matches) continue;

    const anonymized: Order = {
      ...order,
      customerName: "Anonim Müşteri",
      customerEmail: "anonim@silindi.invalid",
      customerPhone: "0000000000",
      shippingAddress: "KVKK kapsamında anonimleştirildi",
      shippingCity: "-",
      shippingDistrict: "-",
      encryptedIdentityNumber: undefined,
      anonymizedAt: now,
    };
    await saveOrderRecord(anonymized);
    count += 1;
  }

  return count;
}
