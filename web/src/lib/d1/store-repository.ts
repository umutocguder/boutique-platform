/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import type { CouponConfig, Order, OrderItem, OrderStatus, PaymentStatus, ReturnRequest } from "../../types/index.ts";
import { getD1Database } from "../runtime-env.ts";
import {
  DEFAULT_BOUTIQUE_SETTINGS,
  DEFAULT_STORE_PRODUCTS,
  getProductSizeStock,
  mergeWithDefaultSettings,
} from "../store-service.ts";
import type { BoutiqueSettings, StoreProduct } from "../store-service.ts";
import type { D1Database, D1PreparedStatement } from "./types.ts";
import { sendPaymentAuditAlert } from "../order-mailer.ts";
import { ORDER_ANONYMIZE_SET_SQL, orderRetentionCutoffIso } from "./retention.ts";

const DEFAULT_BOUTIQUE_ID = "b_misbetyy";
const CATALOG_META_ID = "b_misbetyy:catalog_meta";

interface SettingsRow {
  settings_json: string;
  customized: number;
  updated_at: string;
}

interface ProductRow {
  id: string;
  boutique_id: string;
  title: string;
  slug: string;
  description: string;
  price: number;
  discount_price: number | null;
  category: string;
  sizes_json: string;
  colors_json: string;
  color_variants_json: string | null;
  size_stocks_json: string | null;
  in_stock: number;
  is_featured: number;
  image_url: string | null;
  images_json: string | null;
  shopier_url: string | null;
  free_shipping: number;
  sort_order: number;
}

interface ProductStockRow {
  product_id: string;
  color_key: string;
  size_key: string;
  stock: number;
}

interface OrderRow {
  id: string;
  order_number: string;
  boutique_id: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  customer_phone_digits: string;
  customer_id: string | null;
  encrypted_identity_number: string | null;
  shipping_address: string;
  shipping_city: string;
  shipping_district: string | null;
  shipping_postal_code: string | null;
  billing_contact_name: string | null;
  billing_address: string | null;
  billing_city: string | null;
  billing_district: string | null;
  notes: string | null;
  payment_method: Order["paymentMethod"];
  payment_status: Order["paymentStatus"];
  order_status: Order["orderStatus"];
  total_amount: number;
  shipping_fee: number;
  discount_amount: number;
  coupon_code: string | null;
  tracking_number: string | null;
  stock_deducted: number;
  refund_amount: number | null;
  refunded_at: string | null;
  refund_reason: string | null;
  paytr_reference_no: string | null;
  return_request_json: string | null;
  anonymized_at: string | null;
  delivered_at: string | null;
  created_at: string;
  updated_at: string;
}

interface OrderItemRow {
  id: string;
  order_id: string;
  product_id: string;
  product_title: string;
  size: string;
  color: string;
  unit_price: number;
  quantity: number;
  subtotal: number;
  image_url: string | null;
}

export interface StoredCatalogResult {
  products: StoreProduct[];
  customized: boolean;
}

export interface OrdersPageQuery {
  page?: number;
  limit?: number;
  filter?: "all" | "paid" | "returns" | "refunded" | "pending" | "cancelled";
  search?: string;
}

export interface OrdersPageResult {
  orders: Order[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function normalizePhoneDigits(phone?: string): string {
  const digits = String(phone || "").replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

function normalizeOrderRef(value: string): string {
  return String(value || "").replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
}

function escapeLikePattern(raw: string): string {
  return raw.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");
}

async function loadOrderItemsByOrderIds(db: D1Database, orderIds: string[]): Promise<Map<string, OrderItemRow[]>> {
  const itemsByOrder = new Map<string, OrderItemRow[]>();
  const CHUNK_SIZE = 90; // D1 allows up to 100 bound parameters per statement.
  for (let i = 0; i < orderIds.length; i += CHUNK_SIZE) {
    const chunk = orderIds.slice(i, i + CHUNK_SIZE);
    const placeholders = chunk.map(() => "?").join(",");
    const itemsRes = await db
      .prepare(`SELECT * FROM order_items WHERE order_id IN (${placeholders})`)
      .bind(...chunk)
      .all<OrderItemRow>();
    for (const item of itemsRes.results || []) {
      const list = itemsByOrder.get(item.order_id) || [];
      list.push(item);
      itemsByOrder.set(item.order_id, list);
    }
  }
  return itemsByOrder;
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

function buildProductRow(
  product: StoreProduct,
  sortOrder: number,
  now: string,
  db: D1Database,
  withStock = true
): D1PreparedStatement[] {
  const stmts: D1PreparedStatement[] = [];
  stmts.push(
    db
      .prepare(
        `INSERT INTO products (
          id, boutique_id, title, slug, description, price, discount_price, category,
          sizes_json, colors_json, color_variants_json, size_stocks_json,
          in_stock, is_featured, image_url, images_json, shopier_url, free_shipping,
          sort_order, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          boutique_id = excluded.boutique_id,
          title = excluded.title,
          slug = excluded.slug,
          description = excluded.description,
          price = excluded.price,
          discount_price = excluded.discount_price,
          category = excluded.category,
          sizes_json = excluded.sizes_json,
          colors_json = excluded.colors_json,
          color_variants_json = excluded.color_variants_json,
          size_stocks_json = excluded.size_stocks_json,
          in_stock = excluded.in_stock,
          is_featured = excluded.is_featured,
          image_url = excluded.image_url,
          images_json = excluded.images_json,
          shopier_url = excluded.shopier_url,
          free_shipping = excluded.free_shipping,
          sort_order = excluded.sort_order,
          updated_at = excluded.updated_at`
      )
      .bind(
        product.id,
        product.boutiqueId || DEFAULT_BOUTIQUE_ID,
        product.title,
        product.slug,
        product.description || "",
        Number(product.price) || 0,
        product.discountPrice !== undefined && product.discountPrice !== null
          ? Number(product.discountPrice)
          : null,
        product.category,
        JSON.stringify(product.sizes || []),
        JSON.stringify(product.colors || []),
        product.colorVariants ? JSON.stringify(product.colorVariants) : null,
        product.sizeStocks ? JSON.stringify(product.sizeStocks) : null,
        product.inStock !== false ? 1 : 0,
        product.isFeatured ? 1 : 0,
        product.imageUrl ?? null,
        product.images ? JSON.stringify(product.images) : null,
        product.shopierUrl ?? null,
        product.freeShipping ? 1 : 0,
        sortOrder,
        now,
        now
      )
  );

  if (!withStock) return stmts;

  if (Array.isArray(product.colorVariants)) {
    for (const variant of product.colorVariants) {
      const colorKey = String(variant.color || "").trim().toLowerCase();
      if (variant.sizeStocks) {
        for (const [sizeKey, rawStock] of Object.entries(variant.sizeStocks)) {
          const cleanSize = String(sizeKey).trim();
          if (!cleanSize) continue;
          stmts.push(
            db
              .prepare(
                `INSERT INTO product_stock (product_id, color_key, size_key, stock, updated_at)
                 VALUES (?, ?, ?, ?, ?)
                 ON CONFLICT(product_id, color_key, size_key) DO UPDATE SET
                   stock = excluded.stock,
                   updated_at = excluded.updated_at`
              )
              .bind(product.id, colorKey, cleanSize, Math.max(0, Number(rawStock) || 0), now)
          );
        }
      }
    }
  }

  if (product.sizeStocks) {
    for (const [sizeKey, rawStock] of Object.entries(product.sizeStocks)) {
      const cleanSize = String(sizeKey).trim();
      if (!cleanSize) continue;
      stmts.push(
        db
          .prepare(
            `INSERT INTO product_stock (product_id, color_key, size_key, stock, updated_at)
             VALUES (?, '', ?, ?, ?)
             ON CONFLICT(product_id, color_key, size_key) DO UPDATE SET
               stock = excluded.stock,
               updated_at = excluded.updated_at`
          )
          .bind(product.id, cleanSize, Math.max(0, Number(rawStock) || 0), now)
      );
    }
  }

  return stmts;
}

function hydrateProductRow(row: ProductRow, stockRows: ProductStockRow[]): StoreProduct {
  const colorVariants = safeJsonParse<StoreProduct["colorVariants"]>(row.color_variants_json, undefined);
  const sizeStocks = safeJsonParse<StoreProduct["sizeStocks"]>(row.size_stocks_json, undefined);

  if (stockRows.length > 0) {
    const stockMap = new Map<string, number>();
    for (const sr of stockRows) {
      stockMap.set(`${sr.color_key}::${sr.size_key}`, Math.max(0, Number(sr.stock) || 0));
    }

    if (Array.isArray(colorVariants)) {
      for (const variant of colorVariants) {
        const colorKey = String(variant.color || "").trim().toLowerCase();
        if (variant.sizeStocks) {
          for (const sizeKey of Object.keys(variant.sizeStocks)) {
            const key = `${colorKey}::${sizeKey.trim()}`;
            if (stockMap.has(key)) {
              variant.sizeStocks[sizeKey] = stockMap.get(key)!;
            }
          }
        }
      }
    }

    if (sizeStocks) {
      for (const sizeKey of Object.keys(sizeStocks)) {
        const key = `::${sizeKey.trim()}`;
        if (stockMap.has(key)) {
          sizeStocks[sizeKey] = stockMap.get(key)!;
        }
      }
    }
  }

  return {
    id: row.id,
    boutiqueId: row.boutique_id,
    title: row.title,
    slug: row.slug,
    description: row.description,
    price: Number(row.price),
    ...(row.discount_price !== null && row.discount_price !== undefined
      ? { discountPrice: Number(row.discount_price) }
      : {}),
    category: row.category,
    sizes: safeJsonParse<string[]>(row.sizes_json, []),
    colors: safeJsonParse<string[]>(row.colors_json, []),
    ...(colorVariants ? { colorVariants } : {}),
    ...(sizeStocks ? { sizeStocks } : {}),
    inStock: row.in_stock === 1,
    isFeatured: row.is_featured === 1,
    ...(row.image_url ? { imageUrl: row.image_url } : {}),
    ...(row.images_json ? { images: safeJsonParse<string[]>(row.images_json, []) } : {}),
    ...(row.shopier_url ? { shopierUrl: row.shopier_url } : {}),
    freeShipping: row.free_shipping === 1,
  };
}

function hydrateOrderRow(row: OrderRow, itemRows: OrderItemRow[]): Order {
  const items: OrderItem[] = itemRows.map((item) => ({
    id: item.id,
    orderId: item.order_id,
    productId: item.product_id,
    productTitle: item.product_title,
    size: item.size,
    color: item.color,
    unitPrice: Number(item.unit_price),
    quantity: Number(item.quantity),
    subtotal: Number(item.subtotal),
    ...(item.image_url ? { imageUrl: item.image_url } : {}),
  }));

  return {
    id: row.id,
    orderNumber: row.order_number,
    boutiqueId: row.boutique_id,
    ...(row.customer_id ? { customerId: row.customer_id } : {}),
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    customerPhone: row.customer_phone,
    ...(row.encrypted_identity_number ? { encryptedIdentityNumber: row.encrypted_identity_number } : {}),
    shippingAddress: row.shipping_address,
    shippingCity: row.shipping_city,
    ...(row.shipping_district ? { shippingDistrict: row.shipping_district } : {}),
    ...(row.shipping_postal_code ? { shippingPostalCode: row.shipping_postal_code } : {}),
    ...(row.billing_address
      ? {
          billingContactName: row.billing_contact_name ?? undefined,
          billingAddress: row.billing_address,
          billingCity: row.billing_city ?? undefined,
          billingDistrict: row.billing_district ?? undefined,
        }
      : {}),
    ...(row.notes ? { notes: row.notes } : {}),
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    orderStatus: row.order_status,
    totalAmount: Number(row.total_amount),
    shippingFee: Number(row.shipping_fee),
    discountAmount: Number(row.discount_amount),
    ...(row.coupon_code ? { couponCode: row.coupon_code } : {}),
    ...(row.tracking_number ? { trackingNumber: row.tracking_number } : {}),
    stockDeducted: row.stock_deducted === 1,
    items,
    createdAt: row.created_at,
    ...(row.refund_amount !== null && row.refund_amount !== undefined
      ? { refundAmount: Number(row.refund_amount) }
      : {}),
    ...(row.delivered_at ? { deliveredAt: row.delivered_at } : {}),
    ...(row.refunded_at ? { refundedAt: row.refunded_at } : {}),
    ...(row.refund_reason ? { refundReason: row.refund_reason } : {}),
    ...(row.paytr_reference_no ? { paytrReferenceNo: row.paytr_reference_no } : {}),
    ...(row.return_request_json
      ? { returnRequest: safeJsonParse<ReturnRequest | undefined>(row.return_request_json, undefined) }
      : {}),
    ...(row.anonymized_at ? { anonymizedAt: row.anonymized_at } : {}),
  };
}

export async function loadSettingsWithMeta(): Promise<{
  settings: BoutiqueSettings;
  customized: boolean;
}> {
  const db = await getD1Database();
  const row = await db
    .prepare("SELECT settings_json, customized, updated_at FROM boutique_settings WHERE id = ?")
    .bind(DEFAULT_BOUTIQUE_ID)
    .first<SettingsRow>();

  if (!row) {
    return { settings: DEFAULT_BOUTIQUE_SETTINGS, customized: false };
  }

  const parsed = safeJsonParse<Partial<BoutiqueSettings>>(row.settings_json, {});
  return {
    settings: mergeWithDefaultSettings(parsed),
    customized: row.customized === 1,
  };
}

export async function loadCurrentSettings(): Promise<BoutiqueSettings> {
  const { settings } = await loadSettingsWithMeta();
  return settings;
}

export async function saveBoutiqueSettings(
  settings: BoutiqueSettings,
  customized = true
): Promise<BoutiqueSettings> {
  const db = await getD1Database();
  const merged = mergeWithDefaultSettings(settings);
  const now = new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO boutique_settings (id, settings_json, customized, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         settings_json = excluded.settings_json,
         customized = excluded.customized,
         updated_at = excluded.updated_at`
    )
    .bind(DEFAULT_BOUTIQUE_ID, JSON.stringify(merged), customized ? 1 : 0, now)
    .run();

  return merged;
}

export async function resetBoutiqueSettings(): Promise<BoutiqueSettings> {
  const db = await getD1Database();
  await db.prepare("DELETE FROM boutique_settings WHERE id = ?").bind(DEFAULT_BOUTIQUE_ID).run();
  return DEFAULT_BOUTIQUE_SETTINGS;
}

export async function loadProductsCatalogWithMeta(): Promise<StoredCatalogResult> {
  const db = await getD1Database();
  const [metaRow, productsRes, stocksRes] = await Promise.all([
    db
      .prepare("SELECT customized FROM boutique_settings WHERE id = ?")
      .bind(CATALOG_META_ID)
      .first<{ customized: number }>(),
    db
      .prepare("SELECT * FROM products WHERE boutique_id = ? ORDER BY sort_order ASC, created_at ASC")
      .bind(DEFAULT_BOUTIQUE_ID)
      .all<ProductRow>(),
    db.prepare("SELECT product_id, color_key, size_key, stock FROM product_stock").all<ProductStockRow>(),
  ]);

  const rows = productsRes.results || [];
  const isCustomized = metaRow?.customized === 1;

  if (rows.length === 0) {
    if (isCustomized) {
      return { products: [], customized: true };
    }
    return { products: DEFAULT_STORE_PRODUCTS, customized: false };
  }

  const stocksByProduct = new Map<string, ProductStockRow[]>();
  for (const sr of stocksRes.results || []) {
    const list = stocksByProduct.get(sr.product_id) || [];
    list.push(sr);
    stocksByProduct.set(sr.product_id, list);
  }

  return {
    products: rows.map((row) => hydrateProductRow(row, stocksByProduct.get(row.id) || [])),
    customized: isCustomized || rows.length > 0,
  };
}

export async function loadCurrentProductsCatalog(): Promise<StoreProduct[]> {
  const { products } = await loadProductsCatalogWithMeta();
  return products;
}

// Product updated_at by id, for sitemap lastmod (StoreProduct does not carry it).
export async function loadProductUpdatedAtById(): Promise<Map<string, string>> {
  const db = await getD1Database();
  const res = await db
    .prepare("SELECT id, updated_at FROM products WHERE boutique_id = ?")
    .bind(DEFAULT_BOUTIQUE_ID)
    .all<{ id: string; updated_at: string }>();
  return new Map((res.results || []).map((row) => [row.id, row.updated_at]));
}

export async function persistProductsCatalog(
  products: StoreProduct[],
  customized = true
): Promise<void> {
  const db = await getD1Database();
  const now = new Date().toISOString();
  const stmts: D1PreparedStatement[] = [
    db
      .prepare(
        `DELETE FROM product_stock WHERE product_id IN (SELECT id FROM products WHERE boutique_id = ?)`
      )
      .bind(DEFAULT_BOUTIQUE_ID),
    db.prepare("DELETE FROM products WHERE boutique_id = ?").bind(DEFAULT_BOUTIQUE_ID),
  ];

  products.forEach((product, idx) => {
    stmts.push(...buildProductRow(product, idx, now, db));
  });

  stmts.push(
    db
      .prepare(
        `INSERT INTO boutique_settings (id, settings_json, customized, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           settings_json = excluded.settings_json,
           customized = excluded.customized,
           updated_at = excluded.updated_at`
      )
      .bind(CATALOG_META_ID, JSON.stringify({ count: products.length }), customized ? 1 : 0, now)
  );

  await db.batch(stmts);
}

export interface StockDelta {
  productId: string;
  color: string;
  size: string;
  delta: number;
}

// "color\0size" keys for every tracked stock cell of a product; top-level sizes use an empty color.
function stockKeySet(product: StoreProduct): Set<string> {
  const keys = new Set<string>();
  for (const sizeKey of Object.keys(product.sizeStocks || {})) {
    const size = sizeKey.trim();
    if (size) keys.add(`\u0000${size}`);
  }
  for (const variant of product.colorVariants || []) {
    const colorKey = String(variant.color || "").trim().toLowerCase();
    for (const sizeKey of Object.keys(variant.sizeStocks || {})) {
      const size = sizeKey.trim();
      if (size) keys.add(`${colorKey}\u0000${size}`);
    }
  }
  return keys;
}

// Admin catalog saves never write absolute stock: the editor's copy can be stale. Stock moves only by the deltas the
// admin changed, applied in SQL, so a deduction that lands meanwhile is not overwritten. Other fields are upserted.
export async function saveAdminProductsCatalog(
  products: StoreProduct[],
  stockDeltas: StockDelta[]
): Promise<StoredCatalogResult> {
  const db = await getD1Database();
  const now = new Date().toISOString();
  const wantedKeys = new Map(products.map((p) => [p.id, stockKeySet(p)]));

  for (const d of stockDeltas) {
    const colorKey = String(d.color || "").trim().toLowerCase();
    const sizeKey = String(d.size || "").trim();
    if (!wantedKeys.get(d.productId)?.has(`${colorKey}\u0000${sizeKey}`)) {
      throw new Error("STOCK_DELTA_UNKNOWN_KEY");
    }
  }

  const stmts: D1PreparedStatement[] = [];
  const existing = await db
    .prepare("SELECT id FROM products WHERE boutique_id = ?")
    .bind(DEFAULT_BOUTIQUE_ID)
    .all<{ id: string }>();
  for (const row of existing.results || []) {
    if (wantedKeys.has(row.id)) continue;
    stmts.push(
      db.prepare("DELETE FROM product_stock WHERE product_id = ?").bind(row.id),
      db.prepare("DELETE FROM products WHERE id = ? AND boutique_id = ?").bind(row.id, DEFAULT_BOUTIQUE_ID)
    );
  }

  // Stock cells for sizes the editor removed are dropped. Cells that are still listed keep their live stock.
  const stockRes = await db
    .prepare("SELECT product_id, color_key, size_key FROM product_stock")
    .all<{ product_id: string; color_key: string; size_key: string }>();
  for (const row of stockRes.results || []) {
    const wanted = wantedKeys.get(row.product_id);
    if (wanted && !wanted.has(`${row.color_key}\u0000${row.size_key}`)) {
      stmts.push(
        db
          .prepare("DELETE FROM product_stock WHERE product_id = ? AND color_key = ? AND size_key = ?")
          .bind(row.product_id, row.color_key, row.size_key)
      );
    }
  }

  products.forEach((product, idx) => {
    stmts.push(...buildProductRow(product, idx, now, db, false));
  });

  for (const d of stockDeltas) {
    const delta = Math.trunc(Number(d.delta));
    stmts.push(
      db
        .prepare(
          `INSERT INTO product_stock (product_id, color_key, size_key, stock, updated_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(product_id, color_key, size_key) DO UPDATE SET
             stock = MAX(0, product_stock.stock + ?),
             updated_at = ?`
        )
        .bind(
          d.productId,
          String(d.color || "").trim().toLowerCase(),
          String(d.size || "").trim(),
          Math.max(0, delta),
          now,
          delta,
          now
        )
    );
  }

  stmts.push(
    db
      .prepare(
        `INSERT INTO boutique_settings (id, settings_json, customized, updated_at)
         VALUES (?, ?, 1, ?)
         ON CONFLICT(id) DO UPDATE SET
           settings_json = excluded.settings_json,
           customized = 1,
           updated_at = excluded.updated_at`
      )
      .bind(CATALOG_META_ID, JSON.stringify({ count: products.length }), now)
  );

  await db.batch(stmts);
  // Rebuilds the cached JSON stock and in_stock flag from the rows; the admin's explicit in_stock is kept.
  await syncProductStockCache(db, [...wantedKeys.keys()], now, false);
  return loadProductsCatalogWithMeta();
}

export async function deleteSingleProductById(id: string): Promise<number> {
  const db = await getD1Database();
  const current = await loadProductsCatalogWithMeta();
  if (!current.customized) {
    const filtered = current.products.filter((p) => p.id !== id);
    await persistProductsCatalog(filtered, true);
    return filtered.length;
  }

  const now = new Date().toISOString();
  await db.batch([
    db.prepare("DELETE FROM product_stock WHERE product_id = ?").bind(id),
    db.prepare("DELETE FROM products WHERE id = ? AND boutique_id = ?").bind(id, DEFAULT_BOUTIQUE_ID),
    db
      .prepare(
        `INSERT INTO boutique_settings (id, settings_json, customized, updated_at)
         VALUES (?, ?, 1, ?)
         ON CONFLICT(id) DO UPDATE SET customized = 1, updated_at = excluded.updated_at`
      )
      .bind(CATALOG_META_ID, "{}", now),
  ]);

  const countRow = await db
    .prepare("SELECT COUNT(*) as cnt FROM products WHERE boutique_id = ?")
    .bind(DEFAULT_BOUTIQUE_ID)
    .first<{ cnt: number }>();
  return Number(countRow?.cnt ?? 0);
}

export async function resetProductsCatalog(): Promise<StoreProduct[]> {
  const db = await getD1Database();
  await db.batch([
    db
      .prepare(
        `DELETE FROM product_stock WHERE product_id IN (SELECT id FROM products WHERE boutique_id = ?)`
      )
      .bind(DEFAULT_BOUTIQUE_ID),
    db.prepare("DELETE FROM products WHERE boutique_id = ?").bind(DEFAULT_BOUTIQUE_ID),
    db.prepare("DELETE FROM boutique_settings WHERE id = ?").bind(CATALOG_META_ID),
  ]);
  return DEFAULT_STORE_PRODUCTS;
}

export async function loadOrdersPage(query: OrdersPageQuery = {}): Promise<OrdersPageResult> {
  const db = await getD1Database();
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(200, Math.max(1, Number(query.limit) || 50));
  const offset = (page - 1) * limit;

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (query.filter === "paid") {
    conditions.push("payment_status = 'paid'");
  } else if (query.filter === "returns") {
    conditions.push("return_request_json IS NOT NULL");
  } else if (query.filter === "refunded") {
    conditions.push("payment_status = 'refunded'");
  } else if (query.filter === "pending") {
    conditions.push("payment_status = 'pending'");
  } else if (query.filter === "cancelled") {
    conditions.push("order_status = 'cancelled'");
  }

  if (query.search && query.search.trim().length > 0) {
    const like = `%${escapeLikePattern(query.search.trim())}%`;
    conditions.push(
      "(order_number LIKE ? ESCAPE '\\' OR customer_name LIKE ? ESCAPE '\\' OR customer_email LIKE ? ESCAPE '\\' OR customer_phone LIKE ? ESCAPE '\\')"
    );
    params.push(like, like, like, like);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const countRow = await db
    .prepare(`SELECT COUNT(*) as total FROM orders ${whereClause}`)
    .bind(...params)
    .first<{ total: number }>();
  const total = Number(countRow?.total ?? 0);

  const ordersRes = await db
    .prepare(`SELECT * FROM orders ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`)
    .bind(...params, limit, offset)
    .all<OrderRow>();
  const orderRows = ordersRes.results || [];

  if (orderRows.length === 0) {
    return { orders: [], total, page, limit, hasMore: false };
  }

  const itemsByOrder = await loadOrderItemsByOrderIds(db, orderRows.map((o) => o.id));

  return {
    orders: orderRows.map((row) => hydrateOrderRow(row, itemsByOrder.get(row.id) || [])),
    total,
    page,
    limit,
    hasMore: offset + orderRows.length < total,
  };
}

export async function loadAllOrders(): Promise<Order[]> {
  const all: Order[] = [];
  let page = 1;
  while (true) {
    const res = await loadOrdersPage({ page, limit: 200 });
    all.push(...res.orders);
    if (!res.hasMore) break;
    page += 1;
  }
  return all;
}

// Account order lists use the verified account id only; phone numbers are never an ownership key.
export async function loadOrdersForCustomer(customerId: string): Promise<Order[]> {
  const db = await getD1Database();
  const cleanId = String(customerId || "").trim();
  if (!cleanId) return [];

  const ordersRes = await db
    .prepare("SELECT * FROM orders WHERE customer_id = ? ORDER BY created_at DESC LIMIT 200")
    .bind(cleanId)
    .all<OrderRow>();

  const orderRows = ordersRes.results || [];
  if (orderRows.length === 0) return [];

  const itemsByOrder = await loadOrderItemsByOrderIds(db, orderRows.map((o) => o.id));

  return orderRows.map((row) => hydrateOrderRow(row, itemsByOrder.get(row.id) || []));
}

function buildOrderInsertStatements(db: D1Database, order: Order, now: string, allowUpsert: boolean): D1PreparedStatement[] {
  const phoneDigits = normalizePhoneDigits(order.customerPhone);
  const merchantOid = normalizeOrderRef(order.orderNumber) || null;
  const upsertClause = allowUpsert
    ? `ON CONFLICT(order_number) DO UPDATE SET
          merchant_oid = excluded.merchant_oid,
          customer_name = excluded.customer_name,
          customer_email = excluded.customer_email,
          customer_phone = excluded.customer_phone,
          customer_phone_digits = excluded.customer_phone_digits,
          encrypted_identity_number = excluded.encrypted_identity_number,
          shipping_address = excluded.shipping_address,
          shipping_city = excluded.shipping_city,
          shipping_district = excluded.shipping_district,
          shipping_postal_code = excluded.shipping_postal_code,
          notes = excluded.notes,
          payment_method = excluded.payment_method,
          payment_status = excluded.payment_status,
          order_status = excluded.order_status,
          total_amount = excluded.total_amount,
          shipping_fee = excluded.shipping_fee,
          discount_amount = excluded.discount_amount,
          coupon_code = excluded.coupon_code,
          tracking_number = excluded.tracking_number,
          stock_deducted = excluded.stock_deducted,
          refund_amount = excluded.refund_amount,
          refunded_at = excluded.refunded_at,
          refund_reason = excluded.refund_reason,
          paytr_reference_no = excluded.paytr_reference_no,
          return_request_json = excluded.return_request_json,
          anonymized_at = excluded.anonymized_at,
          delivered_at = excluded.delivered_at,
          billing_contact_name = excluded.billing_contact_name,
          billing_address = excluded.billing_address,
          billing_city = excluded.billing_city,
          billing_district = excluded.billing_district,
          updated_at = excluded.updated_at`
    : "";

  const stmts: D1PreparedStatement[] = [
    db
      .prepare(
        `INSERT INTO orders (
          id, order_number, merchant_oid, boutique_id, customer_name, customer_email, customer_phone,
          customer_phone_digits, encrypted_identity_number, shipping_address, shipping_city,
          shipping_district, shipping_postal_code, notes, payment_method, payment_status,
          order_status, total_amount, shipping_fee, discount_amount, coupon_code,
          tracking_number, stock_deducted, refund_amount, refunded_at, refund_reason,
          paytr_reference_no, return_request_json, anonymized_at, delivered_at, created_at, updated_at, customer_id,
          billing_contact_name, billing_address, billing_city, billing_district,
          consent_accepted_at, consent_doc_version
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ${upsertClause}`
      )
      .bind(
        order.id,
        order.orderNumber,
        merchantOid,
        order.boutiqueId || DEFAULT_BOUTIQUE_ID,
        order.customerName,
        (order.customerEmail || "").trim().toLowerCase(),
        order.customerPhone,
        phoneDigits,
        order.encryptedIdentityNumber ?? null,
        order.shippingAddress,
        order.shippingCity,
        order.shippingDistrict ?? null,
        order.shippingPostalCode ?? null,
        order.notes ?? null,
        order.paymentMethod,
        order.paymentStatus,
        order.orderStatus,
        Number(order.totalAmount) || 0,
        Number(order.shippingFee) || 0,
        Number(order.discountAmount) || 0,
        order.couponCode ?? null,
        order.trackingNumber ?? null,
        order.stockDeducted ? 1 : 0,
        order.refundAmount !== undefined && order.refundAmount !== null
          ? Number(order.refundAmount)
          : null,
        order.refundedAt ?? null,
        order.refundReason ?? null,
        order.paytrReferenceNo ?? null,
        order.returnRequest ? JSON.stringify(order.returnRequest) : null,
        order.anonymizedAt ?? null,
        order.deliveredAt ?? null,
        order.createdAt || now,
        now,
        // Not in the ON CONFLICT update list: an existing order keeps the account it was placed with.
        order.customerId ?? null,
        order.billingContactName ?? null,
        order.billingAddress ?? null,
        order.billingCity ?? null,
        order.billingDistrict ?? null,
        order.consentAcceptedAt ?? null,
        order.consentDocVersion ?? null
      ),
  ];

  if (allowUpsert) {
    stmts.push(db.prepare("DELETE FROM order_items WHERE order_id = ?").bind(order.id));
  }

  for (const item of order.items || []) {
    stmts.push(
      db
        .prepare(
          `INSERT INTO order_items (
            id, order_id, product_id, product_title, size, color, unit_price, quantity, subtotal, image_url
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          item.id,
          order.id,
          item.productId,
          item.productTitle,
          item.size,
          item.color,
          Number(item.unitPrice) || 0,
          Math.max(1, Number(item.quantity) || 1),
          Number(item.subtotal) || 0,
          item.imageUrl ?? null
        )
    );
  }
  return stmts;
}

export async function saveOrderRecord(order: Order): Promise<void> {
  const db = await getD1Database();
  const now = new Date().toISOString();
  await db.batch(buildOrderInsertStatements(db, order, now, true));
}

// Strict insert-only path for customer checkout creation so concurrent requests cannot overwrite an existing order.
export async function insertNewOrderRecord(order: Order): Promise<void> {
  const db = await getD1Database();
  const now = new Date().toISOString();
  try {
    await db.batch(buildOrderInsertStatements(db, order, now, false));
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (/UNIQUE constraint failed/i.test(msg)) {
      throw new Error("DUPLICATE_ORDER_NUMBER");
    }
    throw error;
  }
}

export async function findOrderByNumber(orderNumber: string): Promise<Order | null> {
  const db = await getD1Database();
  const cleanRef = String(orderNumber || "").trim();
  if (!cleanRef) return null;

  let row = await db
    .prepare("SELECT * FROM orders WHERE order_number = ? LIMIT 1")
    .bind(cleanRef)
    .first<OrderRow>();

  if (!row) {
    const normTarget = normalizeOrderRef(cleanRef);
    if (normTarget) {
      row = await db
        .prepare(
          `SELECT * FROM orders
           WHERE merchant_oid = ?
              OR UPPER(REPLACE(REPLACE(order_number, '-', ''), ' ', '')) = ?
           LIMIT 1`
        )
        .bind(normTarget, normTarget)
        .first<OrderRow>();
    }
  }

  if (!row) return null;

  const itemsRes = await db
    .prepare("SELECT * FROM order_items WHERE order_id = ?")
    .bind(row.id)
    .all<OrderItemRow>();

  return hydrateOrderRow(row, itemsRes.results || []);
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

// Only tracked variants hold stock. A product without size stock is sold without a stock check.
function isStockTrackedProduct(product: StoreProduct): boolean {
  return (
    Object.keys(product.sizeStocks || {}).length > 0 ||
    Boolean(product.colorVariants?.some((v) => Object.keys(v.sizeStocks || {}).length > 0))
  );
}

function resolveVariantColorKey(product: StoreProduct, colorKey: string, sizeKey: string): string {
  const hasVariantStock =
    colorKey.length > 0 &&
    Array.isArray(product.colorVariants) &&
    product.colorVariants.some(
      (v) => v.color.trim().toLowerCase() === colorKey && v.sizeStocks?.[sizeKey] !== undefined
    );
  return hasVariantStock ? colorKey : "";
}

// Rebuilds the cached JSON stock fields and in_stock flag from the authoritative product_stock rows.
async function syncProductStockCache(
  db: D1Database,
  productIds: string[],
  now: string,
  reopenWhenStocked: boolean
): Promise<void> {
  if (productIds.length === 0) return;
  const refreshedCatalog = await loadCurrentProductsCatalog();
  const syncStmts: D1PreparedStatement[] = [];
  for (const product of refreshedCatalog) {
    if (!productIds.includes(product.id)) continue;
    const stillHasStock = hasAnyRemainingTrackedStock(product);
    const nextInStock = stillHasStock === false
      ? false
      : reopenWhenStocked && stillHasStock === true
        ? true
        : product.inStock !== false;
    syncStmts.push(
      db
        .prepare(
          `UPDATE products
           SET color_variants_json = ?, size_stocks_json = ?, in_stock = ?, updated_at = ?
           WHERE id = ?`
        )
        .bind(
          product.colorVariants ? JSON.stringify(product.colorVariants) : null,
          product.sizeStocks ? JSON.stringify(product.sizeStocks) : null,
          nextInStock ? 1 : 0,
          now,
          product.id
        )
    );
  }
  if (syncStmts.length > 0) {
    await db.batch(syncStmts);
  }
}

// The stock decrements, shortfall audits, reservation cleanup, and the stock_deducted claim run in one D1 batch
// (one transaction). Each decrement requires stock_deducted = 0 and enough stock on hand, and the claim runs last.
// A replay or a concurrent callback sees the flag and changes nothing; a failure rolls back the claim, so PayTR's retry deducts again.
export async function deductStockForOrder(order: Order): Promise<Order & { stockShortfall?: boolean }> {
  if (order.stockDeducted) {
    return order;
  }

  const db = await getD1Database();
  const now = new Date().toISOString();

  const existingOrderRow = await db
    .prepare("SELECT stock_deducted FROM orders WHERE order_number = ? LIMIT 1")
    .bind(order.orderNumber)
    .first<{ stock_deducted: number }>();
  if (!existingOrderRow) {
    throw new Error("ORDER_NOT_FOUND_FOR_STOCK");
  }
  if (existingOrderRow.stock_deducted === 1) {
    return { ...order, stockDeducted: true };
  }

  // Ensure catalog rows exist in D1 before atomic stock updates if catalog was still uncustomized.
  const catalogMeta = await loadProductsCatalogWithMeta();
  if (!catalogMeta.customized && catalogMeta.products.length > 0) {
    await persistProductsCatalog(catalogMeta.products, false);
  }

  const currentCatalog = await loadCurrentProductsCatalog();
  const lines: Array<{
    auditStmt: D1PreparedStatement;
    updateStmt: D1PreparedStatement | null;
    label: string;
    productId: string;
  }> = [];

  for (const item of order.items || []) {
    const qty = Math.max(1, Number(item.quantity) || 1);
    const sizeKey = String(item.size || "").trim();
    const colorKey = String(item.color || "").trim().toLowerCase();
    if (!sizeKey) continue;

    const product =
      currentCatalog.find((p) => p.id === item.productId) ||
      currentCatalog.find((p) => p.title === item.productTitle);
    if (product && !isStockTrackedProduct(product)) continue;

    const label = `${item.productId}|${item.color || ""}|${sizeKey}|${qty}`;
    if (!product) {
      lines.push({
        auditStmt: db
          .prepare(
            `INSERT OR IGNORE INTO payment_audit
               (id, kind, merchant_oid, status, total_amount, payment_amount, detail, created_at)
             SELECT ?, 'stock_shortfall', ?, '', '', '', ?, ?
             WHERE (SELECT stock_deducted FROM orders WHERE order_number = ?) = 0`
          )
          .bind(crypto.randomUUID(), order.orderNumber, label, now, order.orderNumber),
        updateStmt: null,
        label,
        productId: item.productId,
      });
      continue;
    }

    const resolvedColor = resolveVariantColorKey(product, colorKey, sizeKey);
    lines.push({
      // Written before the decrement while stock still holds its pre-deduction value.
      auditStmt: db
        .prepare(
          `INSERT OR IGNORE INTO payment_audit
             (id, kind, merchant_oid, status, total_amount, payment_amount, detail, created_at)
           SELECT ?, 'stock_shortfall', ?, '', '', '', ?, ?
           WHERE (SELECT stock_deducted FROM orders WHERE order_number = ?) = 0
             AND COALESCE((SELECT stock FROM product_stock WHERE product_id = ? AND color_key = ? AND size_key = ?), -1) < ?`
        )
        .bind(crypto.randomUUID(), order.orderNumber, label, now, order.orderNumber, product.id, resolvedColor, sizeKey, qty),
      updateStmt: db
        .prepare(
          `UPDATE product_stock
           SET stock = stock - ?, updated_at = ?
           WHERE product_id = ? AND color_key = ? AND size_key = ? AND stock >= ?
             AND (SELECT stock_deducted FROM orders WHERE order_number = ?) = 0`
        )
        .bind(qty, now, product.id, resolvedColor, sizeKey, qty, order.orderNumber),
      label,
      productId: product.id,
    });
  }

  const clearStockResStmt = db
    .prepare("DELETE FROM stock_reservations WHERE order_number = ?")
    .bind(order.orderNumber);
  const clearCouponResStmt = db
    .prepare("DELETE FROM coupon_reservations WHERE order_number = ?")
    .bind(order.orderNumber);
  const claimStmt = db
    .prepare("UPDATE orders SET stock_deducted = 1, updated_at = ? WHERE order_number = ? AND stock_deducted = 0")
    .bind(now, order.orderNumber);

  const statements: D1PreparedStatement[] = [];
  for (const line of lines) {
    statements.push(line.auditStmt);
    if (line.updateStmt) statements.push(line.updateStmt);
  }
  statements.push(clearStockResStmt, clearCouponResStmt, claimStmt);
  const results = await db.batch(statements);

  const claimed = (results[results.length - 1]?.meta.changes ?? 0) > 0;
  if (!claimed) {
    return { ...order, stockDeducted: true };
  }

  let cursor = 0;
  const shortfalls: string[] = [];
  const affectedProductIds = new Set<string>();
  for (const line of lines) {
    cursor += 1; // skip auditStmt result
    if (!line.updateStmt) {
      shortfalls.push(line.label);
      continue;
    }
    affectedProductIds.add(line.productId);
    if ((results[cursor]?.meta.changes ?? 0) === 0) {
      shortfalls.push(line.label);
    }
    cursor += 1;
  }

  for (const detail of shortfalls) {
    await sendPaymentAuditAlert({ kind: "stock_shortfall", merchantOid: order.orderNumber, detail });
  }

  await syncProductStockCache(db, [...affectedProductIds], now, false);

  return {
    ...order,
    stockDeducted: true,
    ...(shortfalls.length > 0 ? { stockShortfall: true } : {}),
  };
}

// Puts units back on the shelf for returned or cancelled items. Each order_item can only be restocked once.
export async function restockOrderItems(order: Order, itemIds?: string[]): Promise<void> {
  const db = await getD1Database();
  const now = new Date().toISOString();
  const currentCatalog = await loadCurrentProductsCatalog();
  const statements: D1PreparedStatement[] = [];
  const affectedProductIds = new Set<string>();

  for (const item of order.items || []) {
    if (itemIds && !itemIds.includes(item.id)) continue;
    const qty = Math.max(1, Number(item.quantity) || 1);
    const sizeKey = String(item.size || "").trim();
    const colorKey = String(item.color || "").trim().toLowerCase();
    if (!sizeKey) continue;

    const product =
      currentCatalog.find((p) => p.id === item.productId) ||
      currentCatalog.find((p) => p.title === item.productTitle);
    if (!product || !isStockTrackedProduct(product)) continue;

    statements.push(
      db
        .prepare(
          `UPDATE product_stock SET stock = stock + ?, updated_at = ?
           WHERE product_id = ? AND color_key = ? AND size_key = ?
             AND NOT EXISTS (SELECT 1 FROM order_items WHERE id = ? AND restocked = 1)`
        )
        .bind(qty, now, product.id, resolveVariantColorKey(product, colorKey, sizeKey), sizeKey, item.id),
      db
        .prepare("UPDATE order_items SET restocked = 1 WHERE id = ? AND restocked = 0")
        .bind(item.id)
    );
    affectedProductIds.add(product.id);
  }

  if (statements.length === 0) return;
  await db.batch(statements);
  await syncProductStockCache(db, [...affectedProductIds], now, true);
}

export async function areAllOrderItemsRestocked(orderId: string): Promise<boolean> {
  const db = await getD1Database();
  const row = await db
    .prepare("SELECT COUNT(*) AS remaining FROM order_items WHERE order_id = ? AND restocked = 0")
    .bind(orderId)
    .first<{ remaining: number }>();
  return Number(row?.remaining ?? 0) === 0;
}

// Must exceed the PayTR iframe timeout (30 min) so a late success still finds its stock hold.
// shortcut: 5 min margin over PAYTR_TIMEOUT_LIMIT_MINUTES, raise if PayTR timeout changes.
export const CHECKOUT_HOLD_TTL_MS = 35 * 60 * 1000;

// Returns active reserved quantities keyed by `${productId}|${colorKey}|${sizeKey}`.
export async function loadActiveStockReservations(excludeOrderNumber?: string): Promise<Map<string, number>> {
  const db = await getD1Database();
  const nowMs = Date.now();
  const exclude = String(excludeOrderNumber || "").trim();
  const res = await db
    .prepare(
      `SELECT product_id, color_key, size_key, SUM(quantity) AS total_qty
       FROM stock_reservations
       WHERE expires_at > ? AND (? = '' OR order_number != ?)
       GROUP BY product_id, color_key, size_key`
    )
    .bind(nowMs, exclude, exclude)
    .all<{ product_id: string; color_key: string; size_key: string; total_qty: number }>();

  const map = new Map<string, number>();
  for (const row of res.results || []) {
    map.set(`${row.product_id}|${row.color_key}|${row.size_key}`, Number(row.total_qty) || 0);
  }
  return map;
}

// Returns a copy of catalog with active stock_reservations subtracted so verifyCartPrices enforces live availability.
export function applyStockReservationsToCatalog(
  catalog: StoreProduct[],
  reservations: Map<string, number>
): StoreProduct[] {
  if (reservations.size === 0) return catalog;
  return catalog.map((product) => {
    const hasRelevant = [...reservations.keys()].some((k) => k.startsWith(`${product.id}|`));
    if (!hasRelevant) return product;
    return {
      ...product,
      sizeStocks: product.sizeStocks
        ? Object.fromEntries(
            Object.entries(product.sizeStocks).map(([sizeKey, qty]) => {
              const reserved = reservations.get(`${product.id}||${sizeKey}`) || 0;
              return [sizeKey, Math.max(0, (Number(qty) || 0) - reserved)];
            })
          )
        : undefined,
      colorVariants: product.colorVariants?.map((v) => {
        const colorKey = v.color.trim().toLowerCase();
        return {
          ...v,
          sizeStocks: v.sizeStocks
            ? Object.fromEntries(
                Object.entries(v.sizeStocks).map(([sizeKey, qty]) => {
                  const reserved = reservations.get(`${product.id}|${colorKey}|${sizeKey}`) || 0;
                  return [sizeKey, Math.max(0, (Number(qty) || 0) - reserved)];
                })
              )
            : undefined,
        };
      }),
    };
  });
}

export async function releaseCheckoutHold(
  orderNumber: string,
  cancelPendingOrder = false
): Promise<void> {
  const cleanOrderNumber = String(orderNumber || "").trim();
  if (!cleanOrderNumber) return;
  const db = await getD1Database();
  const stmts: D1PreparedStatement[] = [
    db.prepare("DELETE FROM stock_reservations WHERE order_number = ?").bind(cleanOrderNumber),
    db.prepare("DELETE FROM coupon_reservations WHERE order_number = ?").bind(cleanOrderNumber),
  ];
  if (cancelPendingOrder) {
    stmts.push(
      db
        .prepare(
          `UPDATE orders
           SET payment_status = 'failed', order_status = 'cancelled', updated_at = ?
           WHERE order_number = ? AND payment_status = 'pending'`
        )
        .bind(new Date().toISOString(), cleanOrderNumber)
    );
  }
  await db.batch(stmts);
}

// Atomically acquires stock and coupon holds for an orderNumber so concurrent checkouts cannot oversell or exceed maxUses.
export async function reserveCheckoutHold(params: {
  orderNumber: string;
  items: Array<{ productId: string; title: string; size: string; color: string; quantity: number }>;
  catalog: StoreProduct[];
  coupon?: CouponConfig;
  customerId?: string;
  email?: string;
  phone?: string;
  ttlMs?: number;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const db = await getD1Database();
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const expiresAt = nowMs + (params.ttlMs ?? CHECKOUT_HOLD_TTL_MS);

  // Aggregate duplicate lines per tracked variant.
  const aggStock = new Map<string, { product: StoreProduct; colorKey: string; sizeKey: string; qty: number }>();
  for (const item of params.items) {
    const qty = Math.max(1, Number(item.quantity) || 1);
    const sizeKey = String(item.size || "").trim();
    const colorKey = String(item.color || "").trim().toLowerCase();
    const product =
      params.catalog.find((p) => p.id === item.productId) ||
      params.catalog.find((p) => p.title === item.title);
    if (!product || !isStockTrackedProduct(product) || !sizeKey) continue;
    const available = getProductSizeStock(product, sizeKey, item.color);
    if (typeof available !== "number") continue;
    const resolvedColor = resolveVariantColorKey(product, colorKey, sizeKey);
    const key = `${product.id}|${resolvedColor}|${sizeKey}`;
    const existing = aggStock.get(key);
    if (existing) {
      existing.qty += qty;
    } else {
      aggStock.set(key, { product, colorKey: resolvedColor, sizeKey, qty });
    }
  }

  const stmts: D1PreparedStatement[] = [
    db.prepare("DELETE FROM stock_reservations WHERE expires_at <= ? OR order_number = ?").bind(nowMs, params.orderNumber),
    db.prepare("DELETE FROM coupon_reservations WHERE expires_at <= ? OR order_number = ?").bind(nowMs, params.orderNumber),
  ];

  const stockChecks: Array<{ label: string }> = [];
  for (const entry of aggStock.values()) {
    stmts.push(
      db
        .prepare(
          `INSERT INTO stock_reservations
             (id, order_number, product_id, color_key, size_key, quantity, expires_at, created_at)
           SELECT ?, ?, ?, ?, ?, ?, ?, ?
           WHERE (
             COALESCE((SELECT stock FROM product_stock WHERE product_id = ? AND color_key = ? AND size_key = ?), 0) -
             COALESCE((SELECT SUM(quantity) FROM stock_reservations
                       WHERE product_id = ? AND color_key = ? AND size_key = ? AND expires_at > ?), 0)
           ) >= ?`
        )
        .bind(
          crypto.randomUUID(),
          params.orderNumber,
          entry.product.id,
          entry.colorKey,
          entry.sizeKey,
          entry.qty,
          expiresAt,
          nowIso,
          entry.product.id,
          entry.colorKey,
          entry.sizeKey,
          entry.product.id,
          entry.colorKey,
          entry.sizeKey,
          nowMs,
          entry.qty
        )
    );
    stockChecks.push({ label: entry.product.title });
  }

  let hasCouponCheck = false;
  if (params.coupon && (params.coupon.maxUses || params.coupon.perCustomer || params.coupon.firstOrderOnly)) {
    hasCouponCheck = true;
    const code = params.coupon.code.trim().toUpperCase();
    const customerId = String(params.customerId || "").trim();
    const email = String(params.email || "").trim().toLowerCase();
    const phoneDigits = normalizePhoneDigits(params.phone);
    const maxUses = params.coupon.maxUses || 0;
    const rawPerCustomer = params.coupon.perCustomer || 0;
    const perCustomer = params.coupon.firstOrderOnly
      ? (rawPerCustomer > 0 ? Math.min(rawPerCustomer, 1) : 1)
      : rawPerCustomer;

    stmts.push(
      db
        .prepare(
          `INSERT INTO coupon_reservations
             (id, order_number, coupon_code, customer_id, customer_email, customer_phone_digits, expires_at, created_at)
           SELECT ?, ?, ?, ?, ?, ?, ?, ?
           WHERE (
             ? <= 0 OR (
               (SELECT COUNT(*) FROM orders WHERE coupon_code = ? AND payment_status IN ('paid', 'refunded')) +
               (SELECT COUNT(*) FROM coupon_reservations WHERE coupon_code = ? AND expires_at > ?)
             ) < ?
           )
           AND (
             ? <= 0 OR (
               (SELECT COUNT(*) FROM orders
                WHERE coupon_code = ? AND payment_status IN ('paid', 'refunded')
                  AND ((? != '' AND customer_id = ?) OR (? != '' AND LOWER(customer_email) = ?) OR (? != '' AND LENGTH(?) = 10 AND customer_phone_digits = ?))) +
               (SELECT COUNT(*) FROM coupon_reservations
                WHERE coupon_code = ? AND expires_at > ?
                  AND ((? != '' AND customer_id = ?) OR (? != '' AND customer_email = ?) OR (? != '' AND LENGTH(?) = 10 AND customer_phone_digits = ?)))
             ) < ?
           )`
        )
        .bind(
          crypto.randomUUID(),
          params.orderNumber,
          code,
          customerId,
          email,
          phoneDigits,
          expiresAt,
          nowIso,
          maxUses,
          code,
          code,
          nowMs,
          maxUses,
          perCustomer,
          code,
          customerId,
          customerId,
          email,
          email,
          phoneDigits,
          phoneDigits,
          phoneDigits,
          code,
          nowMs,
          customerId,
          customerId,
          email,
          email,
          phoneDigits,
          phoneDigits,
          phoneDigits,
          perCustomer
        )
    );
  }

  if (stmts.length === 2) {
    await db.batch(stmts);
    return { ok: true };
  }

  const results = await db.batch(stmts);
  let cursor = 2;
  for (const check of stockChecks) {
    if ((results[cursor]?.meta.changes ?? 0) === 0) {
      await releaseCheckoutHold(params.orderNumber);
      return { ok: false, error: `'${check.label}' için yeterli stok kalmadı.` };
    }
    cursor += 1;
  }
  if (hasCouponCheck && (results[cursor]?.meta.changes ?? 0) === 0) {
    await releaseCheckoutHold(params.orderNumber);
    return { ok: false, error: "Kupon kodu geçersiz veya kullanım limitine ulaşmıştır." };
  }

  return { ok: true };
}

export interface PaymentAuditEntry {
  kind:
    | "callback_unknown_order"
    | "payment_failed"
    | "callback_amount_mismatch"
    | "callback_currency_mismatch"
    | "callback_test_mode_rejected"
    | "callback_after_final_state"
    | "late_success_applied"
    | "stock_shortfall"
    | "refund_stale_order"
    | "refund_unknown_outcome"
    | "refund_manual_resolution";
  merchantOid: string;
  status?: string;
  totalAmount?: string;
  paymentAmount?: string;
  detail?: string;
}

// Keeps a record of PayTR notifications and money movements that need reconciliation. Repeats are stored once.
// Returns true only for a new row; a new row also alerts the shop owner (a mail failure never throws).
export async function recordPaymentAudit(entry: PaymentAuditEntry): Promise<boolean> {
  const db = await getD1Database();
  const res = await db
    .prepare(
      `INSERT OR IGNORE INTO payment_audit
         (id, kind, merchant_oid, status, total_amount, payment_amount, detail, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      crypto.randomUUID(),
      entry.kind,
      entry.merchantOid,
      entry.status ?? "",
      entry.totalAmount ?? "",
      entry.paymentAmount ?? "",
      entry.detail ?? "",
      new Date().toISOString()
    )
    .run();
  const inserted = (res.meta.changes ?? 0) > 0;
  // Customer declines are routine; only reconciliation problems mail the owner.
  if (inserted && entry.kind !== "payment_failed") {
    await sendPaymentAuditAlert(entry);
  }
  return inserted;
}

// Moves an order out of `from` (default 'pending') only while it is still in that status. False means a lost race.
export async function transitionPendingOrderPayment(
  orderNumber: string,
  next: { paymentStatus: PaymentStatus; orderStatus: OrderStatus },
  from: PaymentStatus = "pending"
): Promise<boolean> {
  const db = await getD1Database();
  const res = await db
    .prepare(
      `UPDATE orders SET payment_status = ?, order_status = ?, updated_at = ?
       WHERE order_number = ? AND payment_status = ?`
    )
    .bind(next.paymentStatus, next.orderStatus, new Date().toISOString(), orderNumber, from)
    .run();
  return (res.meta.changes ?? 0) > 0;
}

// Admin status edits write only the columns they change. The payment status is written only while it still equals
// the value the admin read, so a PayTR callback that lands meanwhile is not reverted. False means a lost race.
export async function applyAdminOrderUpdate(
  order: Order,
  expectedPaymentStatus: PaymentStatus,
  restockOnCancel: boolean
): Promise<boolean> {
  const db = await getD1Database();
  const res = await db
    .prepare(
      `UPDATE orders
       SET payment_status = ?, order_status = ?, tracking_number = ?,
           delivered_at = COALESCE(delivered_at, ?),
           stock_deducted = CASE WHEN ? = 1 THEN 0 ELSE stock_deducted END,
           updated_at = ?
       WHERE order_number = ? AND payment_status = ?`
    )
    .bind(
      order.paymentStatus,
      order.orderStatus,
      order.trackingNumber ?? null,
      order.deliveredAt ?? null,
      restockOnCancel ? 1 : 0,
      new Date().toISOString(),
      order.orderNumber,
      expectedPaymentStatus
    )
    .run();
  return (res.meta.changes ?? 0) > 0;
}

// Paid/refunded orders plus active checkout holds that carry this coupon code, split by customer (account id, email, or phone).
export async function countCouponRedemptions(
  couponCode: string,
  identity: { customerId?: string; email?: string; phone?: string; excludeOrderNumber?: string }
): Promise<{ total: number; forCustomer: number }> {
  const code = String(couponCode || "").trim().toUpperCase();
  if (!code) return { total: 0, forCustomer: 0 };
  const customerId = String(identity.customerId || "").trim();
  const email = String(identity.email || "").trim().toLowerCase();
  const phoneDigits = normalizePhoneDigits(identity.phone);
  const excludeOrder = String(identity.excludeOrderNumber || "").trim();
  const nowMs = Date.now();

  const db = await getD1Database();
  const [orderRow, resRow] = await Promise.all([
    db
      .prepare(
        `SELECT COUNT(*) AS total,
                COALESCE(SUM(CASE WHEN (? != '' AND customer_id = ?)
                                    OR (? != '' AND LOWER(customer_email) = ?)
                                    OR (? != '' AND LENGTH(?) = 10 AND customer_phone_digits = ?)
                                  THEN 1 ELSE 0 END), 0) AS mine
         FROM orders
         WHERE coupon_code = ? AND payment_status IN ('paid', 'refunded')`
      )
      .bind(customerId, customerId, email, email, phoneDigits, phoneDigits, phoneDigits, code)
      .first<{ total: number; mine: number }>(),
    db
      .prepare(
        `SELECT COUNT(*) AS total,
                COALESCE(SUM(CASE WHEN (? != '' AND customer_id = ?)
                                    OR (? != '' AND customer_email = ?)
                                    OR (? != '' AND LENGTH(?) = 10 AND customer_phone_digits = ?)
                                  THEN 1 ELSE 0 END), 0) AS mine
         FROM coupon_reservations
         WHERE coupon_code = ? AND expires_at > ? AND (? = '' OR order_number != ?)`
      )
      .bind(
        customerId,
        customerId,
        email,
        email,
        phoneDigits,
        phoneDigits,
        phoneDigits,
        code,
        nowMs,
        excludeOrder,
        excludeOrder
      )
      .first<{ total: number; mine: number }>(),
  ]);
  return {
    total: (Number(orderRow?.total) || 0) + (Number(resRow?.total) || 0),
    forCustomer: (Number(orderRow?.mine) || 0) + (Number(resRow?.mine) || 0),
  };
}

// A refund is claimed by inserting a 'pending' row. The partial unique index allows one pending refund per order,
// so a second request for the same order cannot start PayTR's refund while the first is still open.
export async function claimPaytrRefund(orderNumber: string, requestedAmount: number): Promise<string | null> {
  const db = await getD1Database();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const res = await db
    .prepare(
      `INSERT INTO payment_refunds (id, order_number, requested_amount, status, paytr_reference_no, created_at, updated_at)
       SELECT ?, ?, ?, 'pending', NULL, ?, ?
       WHERE NOT EXISTS (SELECT 1 FROM payment_refunds WHERE order_number = ? AND status = 'pending')`
    )
    .bind(id, orderNumber, requestedAmount, now, now, orderNumber)
    .run();
  return (res.meta.changes ?? 0) > 0 ? id : null;
}

// A 'pending' claim is left in place when PayTR's outcome is unknown, so nobody refunds again before it is checked.
export async function settlePaytrRefund(
  id: string,
  status: "succeeded" | "failed",
  referenceNo?: string | null
): Promise<void> {
  const db = await getD1Database();
  await db
    .prepare(
      `UPDATE payment_refunds
       SET status = ?, paytr_reference_no = ?,
           applied_to_order = CASE WHEN ? = 'succeeded' THEN 1 ELSE applied_to_order END,
           updated_at = ?
       WHERE id = ?`
    )
    .bind(status, referenceNo ?? null, status, new Date().toISOString(), id)
    .run();
}

export interface PaymentAuditRecord {
  id: string;
  kind: string;
  merchantOid: string;
  status: string;
  totalAmount: string;
  paymentAmount: string;
  detail: string;
  createdAt: string;
}

export interface PendingPaytrRefund {
  id: string;
  orderNumber: string;
  requestedAmount: number;
  paytrReferenceNo: string | null;
  appliedToOrder: boolean;
  createdAt: string;
}

// Admin reconciliation view: the newest payment_audit rows first.
export async function listRecentPaymentAudit(limit: number): Promise<PaymentAuditRecord[]> {
  const db = await getD1Database();
  const res = await db
    .prepare(
      `SELECT id, kind, merchant_oid, status, total_amount, payment_amount, detail, created_at
       FROM payment_audit ORDER BY created_at DESC, id DESC LIMIT ?`
    )
    .bind(limit)
    .all<{
      id: string;
      kind: string;
      merchant_oid: string;
      status: string;
      total_amount: string;
      payment_amount: string;
      detail: string;
      created_at: string;
    }>();
  return (res.results || []).map((row) => ({
    id: row.id,
    kind: row.kind,
    merchantOid: row.merchant_oid,
    status: row.status,
    totalAmount: row.total_amount,
    paymentAmount: row.payment_amount,
    detail: row.detail,
    createdAt: row.created_at,
  }));
}

export async function listPendingPaytrRefunds(): Promise<PendingPaytrRefund[]> {
  const db = await getD1Database();
  const res = await db
    .prepare(
      `SELECT id, order_number, requested_amount, paytr_reference_no, applied_to_order, created_at
       FROM payment_refunds WHERE status = 'pending' ORDER BY created_at DESC`
    )
    .all<{
      id: string;
      order_number: string;
      requested_amount: number;
      paytr_reference_no: string | null;
      applied_to_order: number;
      created_at: string;
    }>();
  return (res.results || []).map((row) => ({
    id: row.id,
    orderNumber: row.order_number,
    requestedAmount: Number(row.requested_amount),
    paytrReferenceNo: row.paytr_reference_no,
    appliedToOrder: Number(row.applied_to_order) === 1,
    createdAt: row.created_at,
  }));
}

// Admin clears a stuck 'pending' claim after checking PayTR's panel. Only pending rows change.
// Returns the order number of the resolved claim, or null when no pending claim has this id.
// This does not touch the order's payment status or refund amounts.
export async function resolvePendingPaytrRefund(
  id: string,
  status: "succeeded" | "failed"
): Promise<string | null> {
  const db = await getD1Database();
  const row = await db
    .prepare("SELECT order_number FROM payment_refunds WHERE id = ? AND status = 'pending'")
    .bind(id)
    .first<{ order_number: string }>();
  if (!row) return null;
  const res = await db
    .prepare(
      `UPDATE payment_refunds
       SET status = ?, applied_to_order = CASE WHEN ? = 'succeeded' THEN 1 ELSE applied_to_order END, updated_at = ?
       WHERE id = ? AND status = 'pending'`
    )
    .bind(status, status, new Date().toISOString(), id)
    .run();
  return (res.meta.changes ?? 0) > 0 ? row.order_number : null;
}

export interface RefundOutcomePatch {
  orderStatus: OrderStatus;
  refundAmount: number;
  refundedAt: string;
  refundReason: string;
  paytrReferenceNo: string | null;
  returnRequest?: ReturnRequest;
  stockDeducted: boolean;
}

// Writes only the refund columns, and only while refund_amount still equals the value the refund was calculated from.
// When claimId is given, marks payment_refunds.applied_to_order = 1 atomically in the same batch so reconciliation cannot double-book.
export async function applyRefundOutcome(
  orderNumber: string,
  previousRefundAmount: number,
  patch: RefundOutcomePatch,
  claimId?: string
): Promise<boolean> {
  const db = await getD1Database();
  const now = new Date().toISOString();
  const updateOrderStmt = db
    .prepare(
      `UPDATE orders
       SET payment_status = 'refunded', order_status = ?, refund_amount = ?, refunded_at = ?,
           refund_reason = ?, paytr_reference_no = ?, return_request_json = ?, stock_deducted = ?, updated_at = ?
       WHERE order_number = ? AND COALESCE(refund_amount, 0) = ?`
    )
    .bind(
      patch.orderStatus,
      patch.refundAmount,
      patch.refundedAt,
      patch.refundReason,
      patch.paytrReferenceNo,
      patch.returnRequest ? JSON.stringify(patch.returnRequest) : null,
      patch.stockDeducted ? 1 : 0,
      now,
      orderNumber,
      previousRefundAmount
    );

  if (!claimId) {
    const res = await updateOrderStmt.run();
    return (res.meta.changes ?? 0) > 0;
  }

  const markClaimStmt = db
    .prepare(
      `UPDATE payment_refunds
       SET applied_to_order = 1, updated_at = ?
       WHERE id = ? AND EXISTS (SELECT 1 FROM orders WHERE order_number = ? AND refund_amount = ?)`
    )
    .bind(now, claimId, orderNumber, patch.refundAmount);

  const results = await db.batch([updateOrderStmt, markClaimStmt]);
  return (results[0]?.meta.changes ?? 0) > 0;
}

// Writes only return_request_json, and only while the payment status and the stored request still match what was read.
export async function applyReturnRequestUpdate(
  orderNumber: string,
  expectedPaymentStatus: PaymentStatus,
  expectedReturnRequest: ReturnRequest | undefined,
  returnRequest: ReturnRequest
): Promise<boolean> {
  const db = await getD1Database();
  const res = await db
    .prepare(
      `UPDATE orders
       SET return_request_json = ?, updated_at = ?
       WHERE order_number = ? AND payment_status = ? AND COALESCE(return_request_json, '') = ?`
    )
    .bind(
      JSON.stringify(returnRequest),
      new Date().toISOString(),
      orderNumber,
      expectedPaymentStatus,
      expectedReturnRequest ? JSON.stringify(expectedReturnRequest) : ""
    )
    .run();
  return (res.meta.changes ?? 0) > 0;
}

export async function hasCustomerPreviousPaidOrders(
  email?: string,
  phone?: string,
  excludeOrderNumber?: string
): Promise<boolean> {
  const db = await getD1Database();
  const normEmail = String(email || "").trim().toLowerCase();
  const normPhone = normalizePhoneDigits(phone);
  if (!normEmail && !normPhone) return false;

  const matchClauses: string[] = [];
  const params: unknown[] = [];

  if (normEmail) {
    matchClauses.push("LOWER(customer_email) = ?");
    params.push(normEmail);
  }
  if (normPhone && normPhone.length === 10) {
    matchClauses.push("customer_phone_digits = ?");
    params.push(normPhone);
  }
  if (matchClauses.length === 0) return false;

  let sql = `SELECT 1 as found FROM orders WHERE payment_status = 'paid' AND (${matchClauses.join(" OR ")})`;
  if (excludeOrderNumber) {
    sql += " AND order_number != ?";
    params.push(excludeOrderNumber);
  }
  sql += " LIMIT 1";

  const row = await db.prepare(sql).bind(...params).first<{ found: number }>();
  return Boolean(row?.found === 1);
}

// Touches only the deleting account's orders: linked by customer id, or unlinked guest orders under its own verified email.
// Orders inside the 10-year legal retention window are kept for accounting and consumer disputes (KVKK m.5/2-ç, e):
// they are only unlinked from the account and lose phone and free-text notes. Older orders are anonymised fully, and
// the nightly purge anonymises the rest when their window ends. Errors propagate so the caller can report a failed deletion.
export async function anonymizeCustomerOrders(customerId: string, email: string): Promise<number> {
  const cleanId = String(customerId || "").trim();
  const normEmail = String(email || "").trim().toLowerCase();
  if (!cleanId || !normEmail) throw new Error("ANONYMIZE_OWNER_REQUIRED");

  const db = await getD1Database();
  const now = new Date().toISOString();
  const cutoff = orderRetentionCutoffIso(Date.now());
  const owner = "(customer_id = ? OR (customer_id IS NULL AND LOWER(customer_email) = ?))";
  const [expired, held] = await db.batch([
    db
      .prepare(`UPDATE orders SET ${ORDER_ANONYMIZE_SET_SQL}, anonymized_at = ?, updated_at = ? WHERE ${owner} AND created_at < ?`)
      .bind(now, now, cleanId, normEmail, cutoff),
    db
      .prepare(
        `UPDATE orders SET customer_id = NULL, customer_phone = '0000000000', customer_phone_digits = '', notes = NULL, updated_at = ?
         WHERE ${owner} AND created_at >= ? AND anonymized_at IS NULL`
      )
      .bind(now, cleanId, normEmail, cutoff),
  ]);

  return Number(expired?.meta?.changes ?? 0) + Number(held?.meta?.changes ?? 0);
}
