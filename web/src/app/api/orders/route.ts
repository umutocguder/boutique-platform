/**
 * Created by 11hopem (11 Hopem Software Ltd. Şti.)
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11 Hopem Software Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { Order, OrderItem } from "@/types";

// In-memory store for orders to guarantee instantaneous operation with or without active Supabase credentials
const IN_MEMORY_ORDERS: Order[] = [
  {
    id: "ord-sample-01",
    orderNumber: "MB-2026-8942",
    boutiqueId: "b_misbetyy",
    customerName: "Ayşe Yılmaz",
    customerEmail: "ayse.yilmaz@example.com",
    customerPhone: "0533 111 22 33",
    shippingAddress: "Melikşah Mah. Beyşehir Cad. No:14 Daire:5",
    shippingCity: "Konya",
    shippingDistrict: "Meram",
    shippingPostalCode: "42090",
    notes: "Kapıyı çalmadan önce lütfen arayınız.",
    paymentMethod: "credit_card",
    paymentStatus: "paid",
    orderStatus: "preparing",
    totalAmount: 4000,
    shippingFee: 0,
    discountAmount: 0,
    trackingNumber: "YRT-99824128",
    items: [
      {
        id: "item-01",
        orderId: "ord-sample-01",
        productId: "mb-01",
        productTitle: "Üçlü Takım",
        size: "38",
        color: "Siyah",
        unitPrice: 4000,
        quantity: 1,
        subtotal: 4000
      }
    ],
    createdAt: new Date(Date.now() - 3600000 * 4).toISOString()
  },
  {
    id: "ord-sample-02",
    orderNumber: "MB-2026-8910",
    boutiqueId: "b_misbetyy",
    customerName: "Zeynep Demir",
    customerEmail: "zeynep.demir@example.com",
    customerPhone: "0544 222 33 44",
    shippingAddress: "Bosna Hersek Mah. Mesaj Cad. Kardelen Sitesi B Blok No:8",
    shippingCity: "Konya",
    shippingDistrict: "Selçuklu",
    shippingPostalCode: "42250",
    paymentMethod: "bank_transfer",
    paymentStatus: "pending",
    orderStatus: "received",
    totalAmount: 3200,
    shippingFee: 0,
    discountAmount: 0,
    items: [
      {
        id: "item-02",
        orderId: "ord-sample-02",
        productId: "mb-03",
        productTitle: "003 Kabartma Çiçek Desenli Elbise",
        size: "40",
        color: "Ekru / Bej",
        unitPrice: 3200,
        quantity: 1,
        subtotal: 3200
      }
    ],
    createdAt: new Date(Date.now() - 3600000 * 18).toISOString()
  }
];

export async function GET(request: NextRequest) {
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
      items,
      totalAmount,
      shippingFee,
      discountAmount
    } = body;

    if (!customerName || !customerPhone || !shippingAddress || !items || items.length === 0) {
      return NextResponse.json(
        { error: "Missing required order fields" },
        { status: 400 }
      );
    }

    const randomDigits = Math.floor(1000 + Math.random() * 9000);
    const orderNumber = `MB-2026-${randomDigits}`;
    const orderId = `ord-${Date.now()}-${randomDigits}`;

    const orderItems: OrderItem[] = items.map((item: any, idx: number) => ({
      id: `item-${orderId}-${idx}`,
      orderId,
      productId: item.productId,
      productTitle: item.title,
      size: item.size || "Standart",
      color: item.color || "Standart",
      unitPrice: Number(item.price),
      quantity: Number(item.quantity) || 1,
      subtotal: Number(item.price) * (Number(item.quantity) || 1)
    }));

    const newOrder: Order = {
      id: orderId,
      orderNumber,
      boutiqueId: boutiqueId || "b_misbetyy",
      customerName,
      customerEmail: customerEmail || "",
      customerPhone,
      shippingAddress,
      shippingCity: shippingCity || "Konya",
      shippingDistrict: shippingDistrict || "Karatay",
      shippingPostalCode: shippingPostalCode || "",
      notes: notes || "",
      paymentMethod: paymentMethod || "credit_card",
      paymentStatus: paymentMethod === "credit_card" || paymentMethod === "shopier" ? "paid" : "pending",
      orderStatus: "received",
      totalAmount: Number(totalAmount),
      shippingFee: Number(shippingFee) || 0,
      discountAmount: Number(discountAmount) || 0,
      items: orderItems,
      createdAt: new Date().toISOString()
    };

    IN_MEMORY_ORDERS.unshift(newOrder);

    return NextResponse.json({
      success: true,
      message: "Order placed successfully",
      order: newOrder
    });
  } catch (error) {
    console.error("Order creation error:", error);
    return NextResponse.json(
      { error: "Internal server error while processing order" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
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
