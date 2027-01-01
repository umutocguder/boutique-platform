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
  anonymizeCustomerOrders,
  applyAdminOrderUpdate,
  deductStockForOrder,
  findOrderByNumber,
  loadCurrentProductsCatalog,
  loadProductsCatalogWithMeta,
  loadSettingsWithMeta,
  releaseCheckoutHold,
  reserveCheckoutHold,
  saveAdminProductsCatalog,
  saveBoutiqueSettings,
  saveOrderRecord,
  transitionPendingOrderPayment,
} from "../src/lib/order-store.ts";
import { findInvalidCatalogProducts, findInvalidStockDeltas } from "../src/lib/catalog-validation.ts";
import {
  COMMON_BOUTIQUE_COLORS,
  COMMON_BOUTIQUE_SIZES,
  computeStockDeltas,
  DEFAULT_BOUTIQUE_SETTINGS,
  DEFAULT_PRODUCT_CATEGORIES,
  DEFAULT_SIZE_PRESETS,
  DEFAULT_STORE_PRODUCTS,
  mergeWithDefaultSettings,
  normalizeFeaturedProductIds,
  normalizePresetTokens,
  normalizeProductCategories,
  normalizeSizePresets,
  resolveVitrinProducts,
  toPublicBoutiqueSettings,
} from "../src/lib/store-service.ts";
import { isSafeImageUrl } from "../src/lib/security.ts";
import type { StoreProduct } from "../src/lib/store-service.ts";
import { verifyCartPrices, STANDARD_SHIPPING_FEE } from "../src/lib/payment-service.ts";
import { isCrossOriginCookieMutation } from "../src/lib/request-origin.ts";
import { sniffImageMime, storeMediaObject } from "../src/lib/media-store.ts";
import type { CartItem, Order } from "../src/types/index.ts";

function makeProduct(overrides: Partial<StoreProduct> = {}): StoreProduct {
  return {
    id: "p1",
    boutiqueId: "b_misbetyy",
    title: "Test Elbise",
    slug: "test-elbise",
    description: "Test",
    price: 1000,
    category: "Elbise",
    sizes: ["M", "L"],
    colors: [],
    inStock: true,
    sizeStocks: { M: 5 },
    ...overrides,
  };
}

function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: "ord-1",
    orderNumber: "MB-TEST-1",
    boutiqueId: "b_misbetyy",
    customerName: "Ayşe Yılmaz",
    customerEmail: "ayse@example.com",
    customerPhone: "0532 111 22 33",
    shippingAddress: "Sarıyakup Mah. 1",
    shippingCity: "Konya",
    shippingDistrict: "Karatay",
    paymentMethod: "credit_card",
    paymentStatus: "pending",
    orderStatus: "received",
    totalAmount: 300,
    shippingFee: 0,
    discountAmount: 0,
    items: [
      {
        id: "item-1",
        orderId: "ord-1",
        productId: "p1",
        productTitle: "Test Elbise",
        size: "M",
        color: "",
        unitPrice: 100,
        quantity: 3,
        subtotal: 300,
      },
    ],
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

test("Catalog saves never overwrite live stock with a stale editor copy; only the admin's deltas move stock", async () => {
  const db = createTestD1Database();
  setTestD1Database(db);
  try {
    await saveAdminProductsCatalog([makeProduct()], [{ productId: "p1", color: "", size: "M", delta: 5 }]);

    // A customer buys 3 units; the stock is now 2 while the admin's editor still holds 5.
    await saveOrderRecord(makeOrder());
    await deductStockForOrder(makeOrder());
    assert.equal((await loadCurrentProductsCatalog())[0].sizeStocks?.M, 2);

    // The admin changes only the price. The stale stock value in the body must not be written back.
    await saveAdminProductsCatalog([makeProduct({ price: 1200, sizeStocks: { M: 5 } })], []);
    const afterPriceEdit = (await loadCurrentProductsCatalog())[0];
    assert.equal(afterPriceEdit.price, 1200);
    assert.equal(afterPriceEdit.sizeStocks?.M, 2, "live stock must survive a catalog save with a stale copy");

    // A restock by two is applied relative to the live value.
    await saveAdminProductsCatalog([makeProduct({ price: 1200, sizeStocks: { M: 4 } })], [
      { productId: "p1", color: "", size: "M", delta: 2 },
    ]);
    assert.equal((await loadCurrentProductsCatalog())[0].sizeStocks?.M, 4);

    // A delta for a size the product does not have is refused.
    await assert.rejects(
      saveAdminProductsCatalog([makeProduct()], [{ productId: "p1", color: "", size: "XL", delta: 1 }]),
      /STOCK_DELTA_UNKNOWN_KEY/
    );
  } finally {
    setTestD1Database(null);
  }
});

test("Catalog save removes products and stock cells the editor dropped, and keeps the customized flag", async () => {
  const db = createTestD1Database();
  setTestD1Database(db);
  try {
    await saveAdminProductsCatalog(
      [makeProduct(), makeProduct({ id: "p2", slug: "p2", title: "Diğer", sizeStocks: { S: 1 } })],
      [
        { productId: "p1", color: "", size: "M", delta: 5 },
        { productId: "p2", color: "", size: "S", delta: 1 },
      ]
    );
    await saveAdminProductsCatalog([makeProduct({ sizeStocks: undefined, colorVariants: undefined })], []);

    const { products, customized } = await loadProductsCatalogWithMeta();
    assert.equal(customized, true);
    assert.deepEqual(products.map((p) => p.id), ["p1"]);
    assert.equal(products[0].sizeStocks, undefined, "a size removed from the editor leaves no stock cell");
  } finally {
    setTestD1Database(null);
  }
});

test("computeStockDeltas reports only the cells the admin changed, relative to the loaded copy", () => {
  const loaded = makeProduct({ sizeStocks: { M: 5, L: 0 } });
  const edited = makeProduct({ sizeStocks: { M: 7, L: 0, XL: 3 } });
  const deltas = computeStockDeltas(loaded, edited);
  assert.deepEqual(
    deltas.map((d) => [d.size, d.delta]).sort(),
    [
      ["M", 2],
      ["XL", 3],
    ]
  );
  assert.deepEqual(computeStockDeltas(loaded, loaded), []);
});

test("Admin order status update cannot revert a payment that landed during the request", async () => {
  const db = createTestD1Database();
  setTestD1Database(db);
  try {
    await saveOrderRecord(makeOrder());
    const read = await findOrderByNumber("MB-TEST-1");
    assert.equal(read?.paymentStatus, "pending");

    // The PayTR success callback lands while the admin's request is in flight.
    assert.equal(
      await transitionPendingOrderPayment("MB-TEST-1", { paymentStatus: "paid", orderStatus: "received" }),
      true
    );

    const stale = { ...read!, orderStatus: "shipped" as const, paymentStatus: "pending" as const };
    assert.equal(await applyAdminOrderUpdate(stale, "pending", false), false, "stale payment read must be refused");

    const current = await findOrderByNumber("MB-TEST-1");
    assert.equal(current?.paymentStatus, "paid");
    assert.equal(current?.orderStatus, "received");

    const fresh = { ...current!, orderStatus: "shipped" as const, trackingNumber: "TRK-1" };
    assert.equal(await applyAdminOrderUpdate(fresh, "paid", false), true);
    const shipped = await findOrderByNumber("MB-TEST-1");
    assert.equal(shipped?.orderStatus, "shipped");
    assert.equal(shipped?.paymentStatus, "paid");
    assert.equal(shipped?.trackingNumber, "TRK-1");
  } finally {
    setTestD1Database(null);
  }
});

test("Separate billing address is stored with the order and erased on account anonymisation", async () => {
  const db = createTestD1Database();
  setTestD1Database(db);
  try {
    await saveOrderRecord(
      makeOrder({
        customerId: "cust-ayse",
        billingContactName: "Ayşe Yılmaz",
        billingAddress: "Fatura Caddesi 9",
        billingCity: "Konya",
        billingDistrict: "Meram",
      })
    );
    const stored = await findOrderByNumber("MB-TEST-1");
    assert.equal(stored?.billingAddress, "Fatura Caddesi 9");
    assert.equal(stored?.billingDistrict, "Meram");
    assert.equal(stored?.billingContactName, "Ayşe Yılmaz");

    // A recent order keeps its invoice address through account deletion (10-year legal retention).
    await anonymizeCustomerOrders("cust-ayse", "ayse@example.com");
    const held = await findOrderByNumber("MB-TEST-1");
    assert.equal(held?.billingAddress, "Fatura Caddesi 9");
    assert.equal(held?.customerId, undefined);
  } finally {
    setTestD1Database(null);
  }
});

test("Catalog writes reject negative prices, impossible stock and oversized text", () => {
  assert.equal(findInvalidCatalogProducts(DEFAULT_STORE_PRODUCTS), null);
  assert.ok(findInvalidCatalogProducts([makeProduct({ price: -500 })]));
  assert.ok(findInvalidCatalogProducts([makeProduct({ price: Number.NaN })]));
  assert.ok(findInvalidCatalogProducts([makeProduct({ discountPrice: 2000 })]));
  assert.ok(findInvalidCatalogProducts([makeProduct({ sizeStocks: { M: -1 } })]));
  assert.ok(findInvalidCatalogProducts([makeProduct({ sizeStocks: { M: 1.5 } })]));
  assert.ok(findInvalidCatalogProducts([makeProduct({ title: "" })]));
  assert.ok(findInvalidCatalogProducts([makeProduct({ title: "x".repeat(201) })]));
  assert.ok(findInvalidCatalogProducts([makeProduct(), makeProduct()]), "duplicate ids are refused");
  assert.ok(findInvalidCatalogProducts("not a list"));
});

test("Stock delta payloads must be integers for a known shape", () => {
  assert.equal(findInvalidStockDeltas(undefined), null);
  assert.equal(findInvalidStockDeltas([{ productId: "p1", color: "", size: "M", delta: 2 }]), null);
  assert.ok(findInvalidStockDeltas([{ productId: "p1", color: "", size: "M", delta: 1.5 }]));
  assert.ok(findInvalidStockDeltas([{ productId: "p1", color: "", size: "", delta: 1 }]));
  assert.ok(findInvalidStockDeltas([{ productId: "p1", color: "", size: "M", delta: 1e12 }]));
});

test("A negative catalog price cannot reduce a cart total", () => {
  const catalog = [makeProduct({ price: -1000, sizeStocks: undefined })];
  const cart: CartItem[] = [
    { id: "p1-M", productId: "p1", title: "Test Elbise", slug: "test-elbise", price: -1000, size: "M", color: "", quantity: 1 },
  ];
  const result = verifyCartPrices(cart, catalog, {});
  assert.equal(result.valid, false);
});

test("Public settings omit coupon codes and the carrier agreement; the admin view keeps them", () => {
  const settings = {
    ...DEFAULT_BOUTIQUE_SETTINGS,
    coupons: [
      { code: "HIDDEN50", type: "percent" as const, value: 50, minOrderAmount: 0, active: false, description: "gizli" },
    ],
    returnAgreement: { carrierName: "Aras Kargo", agreementCode: "TEST-AGREEMENT-42", policyDays: 14 },
  };
  const publicSettings = toPublicBoutiqueSettings(settings);
  const serialized = JSON.stringify(publicSettings);
  assert.equal("coupons" in publicSettings, false);
  assert.equal("returnAgreement" in publicSettings, false);
  assert.equal(serialized.includes("HIDDEN50"), false);
  assert.equal(serialized.includes("TEST-AGREEMENT-42"), false);
  assert.equal(publicSettings.name, settings.name);
  assert.equal(settings.coupons.length, 1, "the admin object itself is not modified");
});

test("Cookie-authenticated mutations must come from the site's own origin", () => {
  const site = "https://example-boutique.test";
  const post = (headers: Record<string, string>, method = "POST") =>
    new Request(`${site}/api/products`, { method, headers });

  assert.equal(isCrossOriginCookieMutation(post({ cookie: "s=1", origin: site })), false);
  assert.equal(isCrossOriginCookieMutation(post({ cookie: "s=1", origin: "https://evil.test" })), true);
  assert.equal(isCrossOriginCookieMutation(post({ cookie: "s=1" })), true, "a cookie without an Origin or Fetch Metadata is refused");
  assert.equal(isCrossOriginCookieMutation(post({ cookie: "s=1", "sec-fetch-site": "same-origin" })), false);
  assert.equal(isCrossOriginCookieMutation(post({ cookie: "s=1", "sec-fetch-site": "cross-site" })), true);
  assert.equal(isCrossOriginCookieMutation(post({ origin: "https://evil.test" })), false, "no cookie, not cookie-authenticated");
  assert.equal(isCrossOriginCookieMutation(post({ cookie: "s=1", origin: "https://evil.test" }, "GET")), false);

  // Cloudflare Pages routes apex missbetyy.com requests to misbetyy-butik.pages.dev while browsers send Origin: https://missbetyy.com.
  const cfApex = (headers: Record<string, string>) =>
    new Request("https://misbetyy-butik.pages.dev/api/products", { method: "POST", headers });
  assert.equal(
    isCrossOriginCookieMutation(cfApex({ cookie: "s=1", origin: "https://missbetyy.com", "sec-fetch-site": "same-origin" })),
    false
  );
  assert.equal(
    isCrossOriginCookieMutation(cfApex({ cookie: "s=1", origin: "https://www.missbetyy.com" })),
    false
  );
  assert.equal(
    isCrossOriginCookieMutation(cfApex({ cookie: "s=1", origin: "http://missbetyy.com" })),
    true
  );
  assert.equal(
    isCrossOriginCookieMutation(cfApex({ cookie: "s=1", origin: "https://missbetyy.com", "sec-fetch-site": "cross-site" })),
    true
  );
  assert.equal(
    isCrossOriginCookieMutation(cfApex({ cookie: "s=1", origin: "https://evil.test" })),
    true
  );
});

test("Uploads and media reads only accept bytes that are the declared image type", async () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46]);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const html = new TextEncoder().encode("<html><script>alert(1)</script></html>");

  assert.equal(sniffImageMime(jpeg), "image/jpeg");
  assert.equal(sniffImageMime(png), "image/png");
  assert.equal(sniffImageMime(html), null);
  assert.equal(sniffImageMime(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>')), null);

  // A JPEG declared as PNG is refused before anything is written to storage.
  await assert.rejects(
    storeMediaObject({ folder: "products", bytes: jpeg, contentType: "image/png", extension: "png" }),
    /UNSUPPORTED_IMAGE_TYPE/
  );
});

test("Free shipping threshold normalization preserves 0 and positive limits while rejecting invalid inputs", () => {
  assert.equal(mergeWithDefaultSettings({ freeShippingThreshold: 5000 }).freeShippingThreshold, 5000);
  assert.equal(mergeWithDefaultSettings({ freeShippingThreshold: 0 }).freeShippingThreshold, 0);
  assert.equal(
    mergeWithDefaultSettings({ freeShippingThreshold: -100 }).freeShippingThreshold,
    DEFAULT_BOUTIQUE_SETTINGS.freeShippingThreshold
  );
  assert.equal(
    mergeWithDefaultSettings({ freeShippingThreshold: Number.NaN }).freeShippingThreshold,
    DEFAULT_BOUTIQUE_SETTINGS.freeShippingThreshold
  );
});

test("Storefront hero/showcase R2 media URLs and custom free shipping threshold persist cleanly in D1", async () => {
  const db = createTestD1Database();
  setTestD1Database(db);
  try {
    const heroMediaUrl = "/api/media?key=banners%2Fhero-123.jpg";
    const showcaseMediaUrl = "/api/media?key=banners%2Fsc-456.jpg";
    assert.equal(isSafeImageUrl(heroMediaUrl), true);
    assert.equal(isSafeImageUrl("javascript:alert(1)"), false);

    const updatedShowcases = DEFAULT_BOUTIQUE_SETTINGS.showcases.map((sc, idx) =>
      idx === 0 ? { ...sc, imageUrl: showcaseMediaUrl } : sc
    );

    const saved = await saveBoutiqueSettings(
      {
        ...DEFAULT_BOUTIQUE_SETTINGS,
        freeShippingThreshold: 5000,
        announcement: {
          ...DEFAULT_BOUTIQUE_SETTINGS.announcement,
          text: "5.000 TL VE ÜZERİ TÜM SİPARİŞLERDE KARGO BEDAVA!",
        },
        heroBanner: {
          ...DEFAULT_BOUTIQUE_SETTINGS.heroBanner!,
          imageUrl: heroMediaUrl,
        },
        showcases: updatedShowcases,
      },
      true
    );

    assert.equal(saved.freeShippingThreshold, 5000);
    assert.equal(saved.heroBanner?.imageUrl, heroMediaUrl);
    assert.equal(saved.showcases[0].imageUrl, showcaseMediaUrl);

    const reloaded = await loadSettingsWithMeta();
    assert.equal(reloaded.customized, true);
    assert.equal(reloaded.settings.freeShippingThreshold, 5000);
    assert.equal(reloaded.settings.announcement.text, "5.000 TL VE ÜZERİ TÜM SİPARİŞLERDE KARGO BEDAVA!");
    assert.equal(reloaded.settings.heroBanner?.imageUrl, heroMediaUrl);
    assert.equal(reloaded.settings.showcases[0].imageUrl, showcaseMediaUrl);

    // Zero free-shipping threshold must stay 0 and not fall back to default 1500
    await saveBoutiqueSettings({ ...reloaded.settings, freeShippingThreshold: 0 }, true);
    const reloadedZero = await loadSettingsWithMeta();
    assert.equal(reloadedZero.settings.freeShippingThreshold, 0);
  } finally {
    setTestD1Database(null);
  }
});

test("Configurable shippingFee defaults to 125 TL, normalizes cleanly, and overrides checkout/D1 pricing", async () => {
  assert.equal(STANDARD_SHIPPING_FEE, 125);
  assert.equal(DEFAULT_BOUTIQUE_SETTINGS.shippingFee, 125);

  assert.equal(mergeWithDefaultSettings({ shippingFee: 185 }).shippingFee, 185);
  assert.equal(mergeWithDefaultSettings({ shippingFee: 0 }).shippingFee, 0);
  assert.equal(mergeWithDefaultSettings({ shippingFee: -25 }).shippingFee, 125);
  assert.equal(mergeWithDefaultSettings({ shippingFee: Number.NaN }).shippingFee, 125);

  const catalog = [makeProduct({ price: 800, sizeStocks: undefined })];
  const cart: CartItem[] = [
    { id: "p1-M", productId: "p1", title: "Test Elbise", slug: "test-elbise", price: 800, size: "M", color: "", quantity: 1 },
  ];

  // Default 125 TL shipping when under threshold
  const defaultVerify = verifyCartPrices(cart, catalog, { freeShippingThreshold: 1500 });
  assert.equal(defaultVerify.valid, true);
  assert.equal(defaultVerify.summary?.shippingFee, 125);
  assert.equal(defaultVerify.summary?.totalAmount, 925);

  // Admin increases shipping fee to 180 TL -> checkout follows 180 TL under threshold, 0 TL at/above threshold
  const raisedVerify = verifyCartPrices(cart, catalog, {
    freeShippingThreshold: 1500,
    shippingFee: 180,
  });
  assert.equal(raisedVerify.valid, true);
  assert.equal(raisedVerify.summary?.shippingFee, 180);
  assert.equal(raisedVerify.summary?.totalAmount, 980);

  const aboveThreshold = verifyCartPrices(
    [{ ...cart[0], quantity: 2 }],
    catalog,
    { freeShippingThreshold: 1500, shippingFee: 180 }
  );
  assert.equal(aboveThreshold.valid, true);
  assert.equal(aboveThreshold.summary?.shippingFee, 0);
  assert.equal(aboveThreshold.summary?.totalAmount, 1600);

  const db = createTestD1Database();
  setTestD1Database(db);
  try {
    await saveBoutiqueSettings({ ...DEFAULT_BOUTIQUE_SETTINGS, shippingFee: 165, freeShippingThreshold: 2500 }, true);
    const reloaded = await loadSettingsWithMeta();
    assert.equal(reloaded.settings.shippingFee, 165);
    assert.equal(reloaded.settings.freeShippingThreshold, 2500);
  } finally {
    setTestD1Database(null);
  }
});

test("Hardening regressions: firstOrderOnly reservation, modal cancel order transition, imageUrl trust & isSafeImageUrl", async () => {
  assert.equal(isSafeImageUrl("/products/ok.jpg"), true);
  assert.equal(isSafeImageUrl("/\\evil.com/x.jpg"), false);
  assert.equal(isSafeImageUrl("javascript:alert(1)"), false);

  // Untrusted client item.imageUrl must not enter VerifiedCartSummary when catalog product imageUrl is absent
  const noImgCatalog = [makeProduct({ imageUrl: "", images: [], sizeStocks: undefined })];
  const verified = verifyCartPrices(
    [{ productId: "p1", title: "Test Elbise", size: "M", color: "", price: 1000, quantity: 1, imageUrl: "https://evil.test/phish.jpg" } as CartItem],
    noImgCatalog
  );
  assert.equal(verified.valid, true);
  assert.equal(verified.summary?.items[0].imageUrl, undefined);

  const db = createTestD1Database();
  setTestD1Database(db);
  try {
    const firstOrderCoupon = {
      code: "ILKSIPARIS",
      type: "fixed" as const,
      value: 100,
      minOrderAmount: 500,
      active: true,
      firstOrderOnly: true,
    };
    const holdA = await reserveCheckoutHold({
      orderNumber: "MB-FO-1",
      items: [],
      catalog: noImgCatalog,
      coupon: firstOrderCoupon,
      email: "guest@example.com",
      phone: "05321112233",
    });
    assert.equal(holdA.ok, true);

    const holdB = await reserveCheckoutHold({
      orderNumber: "MB-FO-2",
      items: [],
      catalog: noImgCatalog,
      coupon: firstOrderCoupon,
      email: "guest@example.com",
      phone: "05321112233",
    });
    assert.equal(holdB.ok, false, "concurrent second session cannot double-spend firstOrderOnly coupon");

    await saveOrderRecord({
      id: "ord-fo-1",
      orderNumber: "MB-FO-1",
      boutiqueId: "b_misbetyy",
      customerName: "Test Müşteri",
      customerEmail: "guest@example.com",
      customerPhone: "05321112233",
      shippingAddress: "Test Adres",
      shippingCity: "Konya",
      paymentMethod: "credit_card",
      paymentStatus: "pending",
      orderStatus: "received",
      totalAmount: 1000,
      shippingFee: 125,
      discountAmount: 100,
      items: [],
      createdAt: new Date().toISOString(),
    });
    await releaseCheckoutHold("MB-FO-1", true);
    const cancelled = await findOrderByNumber("MB-FO-1");
    assert.equal(cancelled?.paymentStatus, "failed");
    assert.equal(cancelled?.orderStatus, "cancelled");
  } finally {
    setTestD1Database(null);
  }
});

test("Dynamic product categories normalize cleanly, persist in D1, and expose publicly to storefront", async () => {
  assert.deepEqual(normalizeProductCategories(undefined), DEFAULT_PRODUCT_CATEGORIES);
  assert.deepEqual(normalizeProductCategories([]), DEFAULT_PRODUCT_CATEGORIES);
  assert.equal(DEFAULT_PRODUCT_CATEGORIES.includes("Büyük Beden"), true);
  assert.equal(DEFAULT_PRODUCT_CATEGORIES.includes("İç Giyim"), true);
  assert.equal(DEFAULT_PRODUCT_CATEGORIES.includes("Çocuk Giyim"), true);

  const normalized = normalizeProductCategories([
    "  Abiye  ",
    "all",
    "İNDİRİM",
    "<b>İpek Gömlek</b>",
    "ipek gömlek",
    "  ",
    "Triko",
  ]);
  assert.deepEqual(normalized, ["Abiye", "İpek Gömlek", "Triko"]);

  const db = createTestD1Database();
  setTestD1Database(db);
  try {
    const customCategories = ["Abiye", "İkili Takım", "Şal & Aksesuar"];
    const customPresets = [{ label: "Çocuk Yaş", sizes: ["3-4 Yaş", "5-6 Yaş", "7-8 Yaş"] }];
    const customSizes = ["XS", "2XL", "3XL", "4XL", "5XL", "52", "54", "56", "58", "60"];
    const customColors = ["Şampanya", "Lila"];
    const saved = await saveBoutiqueSettings(
      {
        ...DEFAULT_BOUTIQUE_SETTINGS,
        categories: customCategories,
        sizePresets: customPresets,
        commonSizes: customSizes,
        commonColors: customColors,
      },
      true
    );
    assert.deepEqual(saved.categories, customCategories);
    assert.deepEqual(saved.sizePresets, customPresets);
    assert.deepEqual(saved.commonSizes, customSizes);
    assert.deepEqual(saved.commonColors, customColors);

    const reloaded = await loadSettingsWithMeta();
    assert.deepEqual(reloaded.settings.categories, customCategories);
    assert.deepEqual(reloaded.settings.sizePresets, customPresets);
    assert.deepEqual(reloaded.settings.commonSizes, customSizes);
    assert.deepEqual(reloaded.settings.commonColors, customColors);

    const publicSettings = toPublicBoutiqueSettings(reloaded.settings);
    assert.deepEqual(publicSettings.categories, customCategories);
    assert.equal("sizePresets" in publicSettings, false);
    assert.equal("commonSizes" in publicSettings, false);
    assert.equal("commonColors" in publicSettings, false);
  } finally {
    setTestD1Database(null);
  }
});

test("Default size presets include 52-60 and XS/2XL-5XL and normalize custom presets cleanly", () => {
  const flatDefaultSizes = DEFAULT_SIZE_PRESETS.flatMap((p) => p.sizes);
  for (const required of ["52", "54", "56", "58", "60", "XS", "2XL", "3XL", "4XL", "5XL"]) {
    assert.equal(flatDefaultSizes.includes(required), true, `Missing ${required} in DEFAULT_SIZE_PRESETS`);
    assert.equal(COMMON_BOUTIQUE_SIZES.includes(required), true, `Missing ${required} in COMMON_BOUTIQUE_SIZES`);
  }

  const normalizedPresets = normalizeSizePresets([
    { label: "  Çocuk Serisi ", sizes: [" 3-4 ", "3-4", "<b>5-6</b>"] },
    { label: "çocuk serisi", sizes: ["9-10"] },
    { label: "", sizes: ["S"] },
    { label: "Boş", sizes: [] },
  ]);
  assert.deepEqual(normalizedPresets, [{ label: "Çocuk Serisi", sizes: ["3-4", "5-6"] }]);
  assert.deepEqual(
    normalizePresetTokens([" Şampanya ", "şampanya", "Lila"], COMMON_BOUTIQUE_COLORS),
    ["Şampanya", "Lila"]
  );
});

test("Vitrin featuredProductIds normalizes, persists in D1, exposes publicly, and resolves in exact admin order", async () => {
  assert.equal(normalizeFeaturedProductIds(undefined), undefined);
  assert.deepEqual(normalizeFeaturedProductIds([" p2 ", "p1", "p2", "", "  "]), ["p2", "p1"]);

  // Reserved "vitrin" cannot be added as a custom category
  const cats = normalizeProductCategories(["Vitrin", "Takım", "VİTRİN"]);
  assert.deepEqual(cats, ["Takım"]);

  const sampleProducts: StoreProduct[] = [
    { ...DEFAULT_STORE_PRODUCTS[0], id: "p-1", title: "Birinci", isFeatured: false },
    { ...DEFAULT_STORE_PRODUCTS[0], id: "p-2", title: "İkinci", isFeatured: true },
    { ...DEFAULT_STORE_PRODUCTS[0], id: "p-3", title: "Üçüncü", isFeatured: false },
  ];

  // Explicit admin selection preserves exact order and skips deleted IDs
  assert.deepEqual(
    resolveVitrinProducts(sampleProducts, ["p-3", "deleted-id", "p-1"]).map((p) => p.id),
    ["p-3", "p-1"]
  );
  // Explicit empty array shows 0 products (does not fall back to all products)
  assert.deepEqual(resolveVitrinProducts(sampleProducts, []), []);
  // Unconfigured (undefined) falls back to isFeatured products
  assert.deepEqual(
    resolveVitrinProducts(sampleProducts, undefined).map((p) => p.id),
    ["p-2"]
  );

  // Category is mandatory in catalog validation
  const emptyCatErr = findInvalidCatalogProducts([
    { ...sampleProducts[0], category: "   " },
  ]);
  assert.ok(emptyCatErr, "Expected empty category to be rejected");

  const db = createTestD1Database();
  setTestD1Database(db);
  try {
    await saveBoutiqueSettings(
      { ...DEFAULT_BOUTIQUE_SETTINGS, featuredProductIds: ["p-3", "p-1"] },
      true
    );
    const reloaded = await loadSettingsWithMeta();
    assert.deepEqual(reloaded.settings.featuredProductIds, ["p-3", "p-1"]);
    const pub = toPublicBoutiqueSettings(reloaded.settings);
    assert.deepEqual(pub.featuredProductIds, ["p-3", "p-1"]);
  } finally {
    setTestD1Database(null);
  }
});
