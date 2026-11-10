/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { Order } from "../types/index.ts";
import { DEFAULT_STORE_PRODUCTS } from "./store-service.ts";
import type { StoreProduct } from "./store-service.ts";
import {
  firestoreGetDoc,
  firestoreListDocs,
  firestoreSetDoc,
  isFirestoreConfigured,
} from "./firestore-rest.ts";

const ORDERS_COLLECTION = "misbetyy_orders";
const CATALOG_COLLECTION = "misbetyy_catalog";
const CATALOG_DOC_ID = "main";
const DATA_DIR = path.join(process.cwd(), ".data");
const ORDERS_FILE = path.join(DATA_DIR, "orders.json");
const TMP_ORDERS_FILE = path.join(os.tmpdir(), "misbetyy_orders.json");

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

export async function loadCurrentProductsCatalog(): Promise<StoreProduct[]> {
  if (isFirestoreConfigured()) {
    try {
      const cloudDoc = await firestoreGetDoc<{ products?: StoreProduct[] }>(CATALOG_COLLECTION, CATALOG_DOC_ID);
      if (cloudDoc && Array.isArray(cloudDoc.products) && cloudDoc.products.length > 0) {
        return cloudDoc.products;
      }
    } catch {}
  }

  const prodFile = path.join(DATA_DIR, "products.json");
  const tmpProdFile = path.join(os.tmpdir(), "misbetyy_products.json");
  for (const filePath of [prodFile, tmpProdFile]) {
    try {
      if (fs.existsSync(filePath)) {
        const content = fs.readFileSync(filePath, "utf-8");
        const parsed = JSON.parse(content);
        if (parsed && Array.isArray(parsed.products) && parsed.products.length > 0) {
          return parsed.products;
        }
      }
    } catch {}
  }

  return DEFAULT_STORE_PRODUCTS;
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
