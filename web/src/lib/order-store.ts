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
  firestoreGetDoc,
  firestoreListDocs,
  firestoreSetDoc,
  isFirestoreConfigured,
} from "./firestore-rest.ts";

const ORDERS_COLLECTION = "misbetyy_orders";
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

export async function findOrderByNumber(orderNumber: string): Promise<Order | null> {
  if (isFirestoreConfigured()) {
    try {
      const found = await firestoreGetDoc<Order>(ORDERS_COLLECTION, orderNumber);
      if (found) return found;
    } catch {}
  }
  return IN_MEMORY_ORDERS.find((item) => item.orderNumber === orderNumber) ?? null;
}
