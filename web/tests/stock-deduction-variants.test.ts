/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { createTestD1Database } from "../src/lib/d1/sqlite-adapter.ts";
import { setTestD1Database } from "../src/lib/runtime-env.ts";
import {
  deductStockForOrder,
  loadCurrentProductsCatalog,
  reserveCheckoutHold,
  saveAdminProductsCatalog,
  saveOrderRecord,
} from "../src/lib/order-store.ts";
import { findMissingStockCells } from "../src/lib/catalog-validation.ts";
import type { StoreProduct } from "../src/lib/store-service.ts";
import type { Order } from "../src/types/index.ts";

function variantProduct(overrides: Partial<StoreProduct> = {}): StoreProduct {
  return {
    id: "mb-krem-takim",
    boutiqueId: "b_misbetyy",
    title: "Etekli Takım",
    slug: "etekli-takim",
    description: "",
    price: 3600,
    category: "Takım",
    sizes: ["2", "3"],
    colors: ["Krem"],
    inStock: true,
    colorVariants: [{ color: "Krem", sizes: ["2", "3"], sizeStocks: { "2": 1, "3": 1 } }],
    ...overrides,
  } as StoreProduct;
}

function orderFor(orderNumber: string, size: string, color = "Krem", productId = "mb-krem-takim"): Order {
  return {
    id: `ord-${orderNumber}`,
    orderNumber,
    boutiqueId: "b_misbetyy",
    customerName: "Test Müşteri",
    customerEmail: "test@example.com",
    customerPhone: "0532 111 22 33",
    shippingAddress: "Test Mah. 1",
    shippingCity: "Konya",
    paymentMethod: "credit_card",
    paymentStatus: "pending",
    orderStatus: "received",
    totalAmount: 3600,
    shippingFee: 0,
    discountAmount: 0,
    items: [
      {
        id: `item-${orderNumber}`,
        orderId: `ord-${orderNumber}`,
        productId,
        productTitle: "Etekli Takım",
        size,
        color,
        unitPrice: 3600,
        quantity: 1,
        subtotal: 3600,
      },
    ],
    createdAt: new Date().toISOString(),
  } as Order;
}

async function withDb(fn: () => Promise<void>): Promise<void> {
  const db = createTestD1Database();
  setTestD1Database(db);
  try {
    await fn();
  } finally {
    setTestD1Database(null);
    db.close();
  }
}

async function seedVariantProduct(): Promise<void> {
  await saveAdminProductsCatalog(
    [variantProduct()],
    [
      { productId: "mb-krem-takim", color: "Krem", size: "2", delta: 1 },
      { productId: "mb-krem-takim", color: "Krem", size: "3", delta: 1 },
    ]
  );
}

async function buy(orderNumber: string, size: string, color = "Krem"): Promise<Order & { stockShortfall?: boolean }> {
  const order = orderFor(orderNumber, size, color);
  const hold = await reserveCheckoutHold({
    orderNumber,
    items: order.items.map((i) => ({ productId: i.productId, title: i.productTitle, size: i.size, color: i.color, quantity: i.quantity })),
    catalog: await loadCurrentProductsCatalog(),
  });
  assert.equal(hold.ok, true, `hold for ${orderNumber}`);
  await saveOrderRecord(order);
  return deductStockForOrder(order);
}

test("A paid order on a colour variant lowers that size's stock in the live catalog", async () => {
  await withDb(async () => {
    await seedVariantProduct();
    const result = await buy("MB-V-1", "2");
    assert.equal(result.stockShortfall, undefined);

    const product = (await loadCurrentProductsCatalog()).find((p) => p.id === "mb-krem-takim")!;
    assert.equal(product.colorVariants?.[0].sizeStocks?.["2"], 0);
    assert.equal(product.colorVariants?.[0].sizeStocks?.["3"], 1);
    assert.equal(product.inStock, true);
  });
});

test("Selling the last unit of every size takes the product off sale", async () => {
  await withDb(async () => {
    await seedVariantProduct();
    await buy("MB-V-2", "2");
    await buy("MB-V-3", "3");
    const product = (await loadCurrentProductsCatalog()).find((p) => p.id === "mb-krem-takim")!;
    assert.equal(product.inStock, false);
  });
});

test("A sold-out size cannot be held for a second checkout", async () => {
  await withDb(async () => {
    await seedVariantProduct();
    await buy("MB-V-4", "2");
    const hold = await reserveCheckoutHold({
      orderNumber: "MB-V-5",
      items: [{ productId: "mb-krem-takim", title: "Etekli Takım", size: "2", color: "Krem", quantity: 1 }],
      catalog: await loadCurrentProductsCatalog(),
    });
    assert.equal(hold.ok, false);
  });
});

test("Colour casing from the cart does not stop the deduction", async () => {
  await withDb(async () => {
    await seedVariantProduct();
    await buy("MB-V-6", "2", "KREM");
    const product = (await loadCurrentProductsCatalog()).find((p) => p.id === "mb-krem-takim")!;
    assert.equal(product.colorVariants?.[0].sizeStocks?.["2"], 0);
  });
});

test("A product saved with an empty stock cell is never deducted, so the panel must refuse it", async () => {
  await withDb(async () => {
    const untracked = variantProduct({ colorVariants: [{ color: "Mavi", sizes: ["1", "2"] }], colors: ["Mavi"], sizes: ["1", "2"] });
    await saveAdminProductsCatalog([untracked], []);
    const order = orderFor("MB-V-7", "1", "Mavi");
    await saveOrderRecord(order);
    const result = await deductStockForOrder(order);
    assert.equal(result.stockDeducted, true);
    assert.equal((await loadCurrentProductsCatalog())[0].inStock, true, "an untracked product keeps selling");

    assert.deepEqual(findMissingStockCells(untracked), ["Mavi / 1", "Mavi / 2"]);
  });
});

test("findMissingStockCells lists every size without a stock number", () => {
  assert.deepEqual(findMissingStockCells(variantProduct()), []);
  assert.deepEqual(
    findMissingStockCells(variantProduct({ colorVariants: [{ color: "Krem", sizes: ["2", "3"], sizeStocks: { "2": 0 } }] })),
    ["Krem / 3"]
  );
  assert.deepEqual(
    findMissingStockCells(variantProduct({ colorVariants: undefined, sizes: ["S", "M"], sizeStocks: { S: 2 } })),
    ["M"]
  );
  assert.deepEqual(
    findMissingStockCells(variantProduct({ colorVariants: undefined, sizes: ["Standart"], sizeStocks: { Standart: 4 } })),
    []
  );
});
