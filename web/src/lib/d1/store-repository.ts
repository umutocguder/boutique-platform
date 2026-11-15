/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import type { Order, OrderItem, ReturnRequest } from "../../types/index.ts";
import { getD1Database } from "../runtime-env.ts";
import {
  DEFAULT_BOUTIQUE_SETTINGS,
  DEFAULT_STORE_PRODUCTS,
  mergeWithDefaultSettings,
} from "../store-service.ts";
import type { BoutiqueSettings, StoreProduct } from "../store-service.ts";
import type { D1Database, D1PreparedStatement } from "./types.ts";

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
  encrypted_identity_number: string | null;
  shipping_address: string;
  shipping_city: string;
  shipping_district: string | null;
  shipping_postal_code: string | null;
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
  db: D1Database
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
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    customerPhone: row.customer_phone,
    ...(row.encrypted_identity_number ? { encryptedIdentityNumber: row.encrypted_identity_number } : {}),
    shippingAddress: row.shipping_address,
    shippingCity: row.shipping_city,
    ...(row.shipping_district ? { shippingDistrict: row.shipping_district } : {}),
    ...(row.shipping_postal_code ? { shippingPostalCode: row.shipping_postal_code } : {}),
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
    const like = `%${query.search.trim()}%`;
    conditions.push(
      "(order_number LIKE ? OR customer_name LIKE ? OR customer_email LIKE ? OR customer_phone LIKE ?)"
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

  const placeholders = orderRows.map(() => "?").join(",");
  const itemsRes = await db
    .prepare(`SELECT * FROM order_items WHERE order_id IN (${placeholders})`)
    .bind(...orderRows.map((o) => o.id))
    .all<OrderItemRow>();

  const itemsByOrder = new Map<string, OrderItemRow[]>();
  for (const item of itemsRes.results || []) {
    const list = itemsByOrder.get(item.order_id) || [];
    list.push(item);
    itemsByOrder.set(item.order_id, list);
  }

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

export async function loadOrdersForCustomer(
  email?: string,
  phones: string[] = []
): Promise<Order[]> {
  const db = await getD1Database();
  const normEmail = String(email || "").trim().toLowerCase();
  const phoneDigitsList = Array.from(
    new Set(phones.map((p) => normalizePhoneDigits(p)).filter((d) => d.length === 10))
  );

  if (!normEmail && phoneDigitsList.length === 0) return [];

  const clauses: string[] = [];
  const params: unknown[] = [];

  if (normEmail) {
    clauses.push("LOWER(customer_email) = ?");
    params.push(normEmail);
  }
  if (phoneDigitsList.length > 0) {
    const ph = phoneDigitsList.map(() => "?").join(",");
    clauses.push(`customer_phone_digits IN (${ph})`);
    params.push(...phoneDigitsList);
  }

  const ordersRes = await db
    .prepare(`SELECT * FROM orders WHERE ${clauses.join(" OR ")} ORDER BY created_at DESC LIMIT 200`)
    .bind(...params)
    .all<OrderRow>();

  const orderRows = ordersRes.results || [];
  if (orderRows.length === 0) return [];

  const placeholders = orderRows.map(() => "?").join(",");
  const itemsRes = await db
    .prepare(`SELECT * FROM order_items WHERE order_id IN (${placeholders})`)
    .bind(...orderRows.map((o) => o.id))
    .all<OrderItemRow>();

  const itemsByOrder = new Map<string, OrderItemRow[]>();
  for (const item of itemsRes.results || []) {
    const list = itemsByOrder.get(item.order_id) || [];
    list.push(item);
    itemsByOrder.set(item.order_id, list);
  }

  return orderRows.map((row) => hydrateOrderRow(row, itemsByOrder.get(row.id) || []));
}

export async function saveOrderRecord(order: Order): Promise<void> {
  const db = await getD1Database();
  const now = new Date().toISOString();
  const phoneDigits = normalizePhoneDigits(order.customerPhone);

  const stmts: D1PreparedStatement[] = [
    db
      .prepare(
        `INSERT INTO orders (
          id, order_number, boutique_id, customer_name, customer_email, customer_phone,
          customer_phone_digits, encrypted_identity_number, shipping_address, shipping_city,
          shipping_district, shipping_postal_code, notes, payment_method, payment_status,
          order_status, total_amount, shipping_fee, discount_amount, coupon_code,
          tracking_number, stock_deducted, refund_amount, refunded_at, refund_reason,
          paytr_reference_no, return_request_json, anonymized_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(order_number) DO UPDATE SET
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
          updated_at = excluded.updated_at`
      )
      .bind(
        order.id,
        order.orderNumber,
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
        order.createdAt || now,
        now
      ),
    db.prepare("DELETE FROM order_items WHERE order_id = ?").bind(order.id),
  ];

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

  await db.batch(stmts);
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
           WHERE UPPER(REPLACE(REPLACE(order_number, '-', ''), ' ', '')) = ?
           LIMIT 1`
        )
        .bind(normTarget)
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

export async function deductStockForOrder(order: Order): Promise<Order> {
  if (order.stockDeducted) {
    return order;
  }

  const db = await getD1Database();
  const now = new Date().toISOString();

  // Atomically claim stock_deducted = 1 in SQL so concurrent webhook callbacks never double-deduct.
  const existingOrderRow = await db
    .prepare("SELECT id, stock_deducted FROM orders WHERE order_number = ? LIMIT 1")
    .bind(order.orderNumber)
    .first<{ id: string; stock_deducted: number }>();

  if (existingOrderRow) {
    if (existingOrderRow.stock_deducted === 1) {
      return { ...order, stockDeducted: true };
    }
    const claim = await db
      .prepare(
        "UPDATE orders SET stock_deducted = 1, updated_at = ? WHERE order_number = ? AND stock_deducted = 0"
      )
      .bind(now, order.orderNumber)
      .run();
    if ((claim.meta.changes ?? 0) === 0) {
      return { ...order, stockDeducted: true };
    }
  }

  // Ensure catalog rows exist in D1 before atomic stock updates if catalog was still uncustomized.
  const catalogMeta = await loadProductsCatalogWithMeta();
  if (!catalogMeta.customized && catalogMeta.products.length > 0) {
    await persistProductsCatalog(catalogMeta.products, false);
  }

  const currentCatalog = await loadCurrentProductsCatalog();
  const atomicStockStmts: D1PreparedStatement[] = [];
  const affectedProductIds = new Set<string>();

  for (const item of order.items || []) {
    const qty = Math.max(1, Number(item.quantity) || 1);
    const sizeKey = String(item.size || "").trim();
    const colorKey = String(item.color || "").trim().toLowerCase();
    if (!sizeKey) continue;

    const product =
      currentCatalog.find((p) => p.id === item.productId) ||
      currentCatalog.find((p) => p.title === item.productTitle);
    if (!product) continue;

    affectedProductIds.add(product.id);
    const hasVariantStock =
      colorKey.length > 0 &&
      Array.isArray(product.colorVariants) &&
      product.colorVariants.some(
        (v) => v.color.trim().toLowerCase() === colorKey && v.sizeStocks?.[sizeKey] !== undefined
      );

    const targetColorKey = hasVariantStock ? colorKey : "";
    atomicStockStmts.push(
      db
        .prepare(
          `UPDATE product_stock
           SET stock = CASE WHEN stock >= ? THEN stock - ? ELSE 0 END,
               updated_at = ?
           WHERE product_id = ? AND color_key = ? AND size_key = ?`
        )
        .bind(qty, qty, now, product.id, targetColorKey, sizeKey)
    );
  }

  if (atomicStockStmts.length > 0) {
    await db.batch(atomicStockStmts);

    // Sync cached JSON fields and in_stock flag on affected products from authoritative product_stock rows.
    const refreshedCatalog = await loadCurrentProductsCatalog();
    const syncStmts: D1PreparedStatement[] = [];
    for (const product of refreshedCatalog) {
      if (!affectedProductIds.has(product.id)) continue;
      const stillHasStock = hasAnyRemainingTrackedStock(product);
      const nextInStock = stillHasStock === false ? false : product.inStock !== false;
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

export async function anonymizeCustomerOrders(email: string, phones?: string[]): Promise<number> {
  const db = await getD1Database();
  const normEmail = String(email || "").trim().toLowerCase();
  const normPhones = Array.from(
    new Set((phones || []).map((p) => normalizePhoneDigits(p)).filter((d) => d.length === 10))
  );
  if (!normEmail && normPhones.length === 0) return 0;

  const matchClauses: string[] = [];
  const params: unknown[] = [];

  if (normEmail) {
    matchClauses.push("LOWER(customer_email) = ?");
    params.push(normEmail);
  }
  if (normPhones.length > 0) {
    const ph = normPhones.map(() => "?").join(",");
    matchClauses.push(`customer_phone_digits IN (${ph})`);
    params.push(...normPhones);
  }

  const now = new Date().toISOString();
  const res = await db
    .prepare(
      `UPDATE orders
       SET customer_name = 'Anonim Müşteri',
           customer_email = 'anonim@silindi.invalid',
           customer_phone = '0000000000',
           customer_phone_digits = '',
           shipping_address = 'KVKK kapsamında anonimleştirildi',
           shipping_city = '-',
           shipping_district = '-',
           encrypted_identity_number = NULL,
           anonymized_at = ?,
           updated_at = ?
       WHERE ${matchClauses.join(" OR ")}`
    )
    .bind(now, now, ...params)
    .run();

  return Number(res.meta.changes ?? 0);
}
