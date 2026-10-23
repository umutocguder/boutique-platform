/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { Order, OrderItem } from "@/types";
import { verifyCartPrices } from "@/lib/payment-service";
import { DEFAULT_STORE_PRODUCTS, StoreProduct } from "@/lib/store-service";
import { isAdminRequest } from "@/lib/crypto-auth";
import fs from "fs";
import path from "path";
import os from "os";

// Persistent order backup files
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

function readCurrentCatalog(): StoreProduct[] {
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

let IN_MEMORY_ORDERS: Order[] = readStoredOrders();

const UNAUTHORIZED_RESPONSE = () =>
  NextResponse.json({ error: "Unauthorized" }, { status: 401 });

export async function GET(request: NextRequest) {
  // Orders contain customer PII (name, phone, address): admin only.
  if (!(await isAdminRequest(request))) {
    return UNAUTHORIZED_RESPONSE();
  }

  const { searchParams } = new URL(request.url);
  const orderNumber = searchParams.get("orderNumber");

  if (orderNumber) {
    const order = IN_MEMORY_ORDERS.find((o) => o.orderNumber === orderNumber);
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    return NextResponse.json({ order });
  }

  return NextResponse.json({ orders: IN_MEMORY_ORDERS });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      boutiqueId,
      customerName,
      customerEmail,
      customerPhone,
      shippingAddress,
      shippingCity,
      shippingDistrict,
      shippingPostalCode,
      notes,
      paymentMethod,
      items
    } = body;

    if (!customerName || !customerPhone || !shippingAddress || !items || items.length === 0) {
      return NextResponse.json(
        { error: "Lütfen zorunlu alanları (Ad Soyad, Telefon, Adres, Ürünler) eksiksiz doldurunuz." },
        { status: 400 }
      );
    }

    // 🔴 SECURITY RULE #1: STRICT SERVER-SIDE CART & PRICE VALIDATION
    // Any price tampered by the client is completely overridden by server catalog
    const currentCatalog = readCurrentCatalog();
    const cartValidation = verifyCartPrices(items, currentCatalog);

    if (!cartValidation.valid || !cartValidation.summary) {
      return NextResponse.json(
        { error: cartValidation.error || "Sepet tutarı doğrulanamadı." },
        { status: 400 }
      );
    }

    const { summary } = cartValidation;
    const randomDigits = Math.floor(1000 + Math.random() * 9000);
    const orderNumber = `MB-2026-${randomDigits}`;
    const orderId = `ord-${Date.now()}-${randomDigits}`;

    const orderItems: OrderItem[] = summary.items.map((item, idx) => ({
      id: `item-${orderId}-${idx}`,
      orderId,
      productId: item.productId,
      productTitle: item.title,
      size: item.size,
      color: item.color,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      subtotal: item.subtotal
    }));

    const newOrder: Order = {
      id: orderId,
      orderNumber,
      boutiqueId: boutiqueId || "b_misbetyy",
      customerName: String(customerName).trim(),
      customerEmail: customerEmail ? String(customerEmail).trim() : "",
      customerPhone: String(customerPhone).trim(),
      shippingAddress: String(shippingAddress).trim(),
      shippingCity: shippingCity ? String(shippingCity).trim() : "Konya",
      shippingDistrict: shippingDistrict ? String(shippingDistrict).trim() : "Karatay",
      shippingPostalCode: shippingPostalCode ? String(shippingPostalCode).trim() : "",
      notes: notes ? String(notes).trim() : "",
      paymentMethod: paymentMethod || "credit_card",
      // Never trust the client: an order is only "paid" after a verified payment-provider callback.
      paymentStatus: "pending",
      orderStatus: "received",
      totalAmount: summary.totalAmount, // STRICTLY from server-side verification!
      shippingFee: summary.shippingFee,
      discountAmount: 0,
      items: orderItems,
      createdAt: new Date().toISOString()
    };

    IN_MEMORY_ORDERS.unshift(newOrder);
    writeStoredOrders(IN_MEMORY_ORDERS);

    return NextResponse.json({
      success: true,
      message: "Order placed successfully",
      order: newOrder
    });
  } catch (error) {
    console.error("Order creation error:", error);
    return NextResponse.json(
      { error: "Sipariş oluşturulurken sunucu hatası meydana geldi." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  // Only an authenticated admin may change order or payment status.
  if (!(await isAdminRequest(request))) {
    return UNAUTHORIZED_RESPONSE();
  }

  try {
    const body = await request.json();
    const { orderNumber, orderStatus, paymentStatus, trackingNumber } = body;

    const orderIndex = IN_MEMORY_ORDERS.findIndex((o) => o.orderNumber === orderNumber);
    if (orderIndex === -1) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (orderStatus) IN_MEMORY_ORDERS[orderIndex].orderStatus = orderStatus;
    if (paymentStatus) IN_MEMORY_ORDERS[orderIndex].paymentStatus = paymentStatus;
    if (trackingNumber) IN_MEMORY_ORDERS[orderIndex].trackingNumber = trackingNumber;

    writeStoredOrders(IN_MEMORY_ORDERS);

    return NextResponse.json({
      success: true,
      order: IN_MEMORY_ORDERS[orderIndex]
    });
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to update order" },
      { status: 500 }
    );
  }
}
