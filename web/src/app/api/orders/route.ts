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
import { findOrderByNumber, loadAllOrders, saveOrderRecord } from "@/lib/order-store";
import fs from "fs";
import path from "path";
import os from "os";

const DATA_DIR = path.join(process.cwd(), ".data");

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

const UNAUTHORIZED_RESPONSE = () => NextResponse.json({ error: "Unauthorized" }, { status: 401 });

export async function GET(request: NextRequest) {
  if (!(await isAdminRequest(request))) {
    return UNAUTHORIZED_RESPONSE();
  }

  const { searchParams } = new URL(request.url);
  const orderNumber = searchParams.get("orderNumber");

  if (orderNumber) {
    const order = await findOrderByNumber(orderNumber);
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    return NextResponse.json({ order });
  }

  const orders = await loadAllOrders();
  return NextResponse.json({ orders });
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
      items,
    } = body;

    if (!customerName || !customerPhone || !shippingAddress || !items || items.length === 0) {
      return NextResponse.json(
        { error: "Lütfen zorunlu alanları (Ad Soyad, Telefon, Adres, Ürünler) eksiksiz doldurunuz." },
        { status: 400 }
      );
    }

    const cleanPhone = String(customerPhone).trim();
    if (!/^[0-9+\s()-]{10,20}$/.test(cleanPhone)) {
      return NextResponse.json(
        { error: "Lütfen geçerli bir telefon numarası giriniz (Örn: 0532 000 00 00)." },
        { status: 400 }
      );
    }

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
      subtotal: item.subtotal,
    }));

    const newOrder: Order = {
      id: orderId,
      orderNumber,
      boutiqueId: boutiqueId || "b_misbetyy",
      customerName: String(customerName).trim(),
      customerEmail: customerEmail ? String(customerEmail).trim() : "",
      customerPhone: cleanPhone,
      shippingAddress: String(shippingAddress).trim(),
      shippingCity: shippingCity ? String(shippingCity).trim() : "Konya",
      shippingDistrict: shippingDistrict ? String(shippingDistrict).trim() : "Karatay",
      shippingPostalCode: shippingPostalCode ? String(shippingPostalCode).trim() : "",
      notes: notes ? String(notes).trim() : "",
      paymentMethod: paymentMethod || "credit_card",
      paymentStatus: "pending",
      orderStatus: "received",
      totalAmount: summary.totalAmount,
      shippingFee: summary.shippingFee,
      discountAmount: 0,
      items: orderItems,
      createdAt: new Date().toISOString(),
    };

    await saveOrderRecord(newOrder);

    return NextResponse.json({
      success: true,
      message: "Order placed successfully",
      order: newOrder,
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
  if (!(await isAdminRequest(request))) {
    return UNAUTHORIZED_RESPONSE();
  }

  try {
    const body = await request.json();
    const { orderNumber, orderStatus, paymentStatus, trackingNumber } = body;

    if (!orderNumber || typeof orderNumber !== "string") {
      return NextResponse.json({ error: "Order number is required" }, { status: 400 });
    }

    const existing = await findOrderByNumber(orderNumber);
    if (!existing) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const updated: Order = {
      ...existing,
      orderStatus: orderStatus ?? existing.orderStatus,
      paymentStatus: paymentStatus ?? existing.paymentStatus,
      trackingNumber: trackingNumber ?? existing.trackingNumber,
    };

    await saveOrderRecord(updated);

    return NextResponse.json({
      success: true,
      order: updated,
    });
  } catch {
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
  }
}
