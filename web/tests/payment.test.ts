/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { test } from 'node:test';
import assert from 'node:assert';
import { verifyCartPrices, createPaytrTokenHash, verifyPaytrCallbackHash, FREE_SHIPPING_THRESHOLD, STANDARD_SHIPPING_FEE } from '../src/lib/payment-service.ts';
import type { CartItem } from '../src/types/index.ts';

const MOCK_CATALOG = [
  {
    id: "prod-01",
    title: "Üçlü Takım",
    price: 4500,
    discountPrice: 4000,
    inStock: true
  },
  {
    id: "prod-02",
    title: "İpek Gömlek",
    price: 800,
    inStock: true
  },
  {
    id: "prod-out",
    title: "Tükenen Elbise",
    price: 1500,
    inStock: false
  }
];

test('Payment Security: verifyCartPrices overrides client tampered price with server catalog price', () => {
  const tamperedCart: CartItem[] = [
    {
      id: "prod-01-38-Siyah",
      productId: "prod-01",
      title: "Üçlü Takım",
      slug: "uclu-takim",
      price: 1, // Tampered by client from 4000 TL to 1 TL!
      size: "38",
      color: "Siyah",
      quantity: 1
    }
  ];

  const result = verifyCartPrices(tamperedCart, MOCK_CATALOG);
  assert.strictEqual(result.valid, true);
  assert.strictEqual(result.summary?.subtotal, 4000); // Must be strictly 4000 TL, not 1 TL!
  assert.strictEqual(result.summary?.totalAmount, 4000); // Over 1000 TL, free shipping
  assert.strictEqual(result.summary?.shippingFee, 0);
});

test('Payment Security: verifyCartPrices rejects out of stock products', () => {
  const cartWithOutOfStock: CartItem[] = [
    {
      id: "prod-out-std-std",
      productId: "prod-out",
      title: "Tükenen Elbise",
      slug: "tukenen-elbise",
      price: 1500,
      size: "Standart",
      color: "Standart",
      quantity: 1
    }
  ];

  const result = verifyCartPrices(cartWithOutOfStock, MOCK_CATALOG);
  assert.strictEqual(result.valid, false);
  assert.match(result.error || "", /out of stock/i);
});

test('Payment Security: verifyCartPrices calculates shipping fee under free threshold', () => {
  const smallCart: CartItem[] = [
    {
      id: "prod-02-std-std",
      productId: "prod-02",
      title: "İpek Gömlek",
      slug: "ipek-gomlek",
      price: 800,
      size: "Standart",
      color: "Beyaz",
      quantity: 1
    }
  ];

  const result = verifyCartPrices(smallCart, MOCK_CATALOG);
  assert.strictEqual(result.valid, true);
  assert.strictEqual(result.summary?.subtotal, 800);
  assert.strictEqual(result.summary?.shippingFee, STANDARD_SHIPPING_FEE);
  assert.strictEqual(result.summary?.totalAmount, 800 + STANDARD_SHIPPING_FEE);
});

test('Payment Security: HMAC token hash and callback verification', async () => {
  const merchantSalt = "test_salt_secret";
  const merchantKey = "test_key_secret";

  const tokenHash = await createPaytrTokenHash({
    merchantId: "123456",
    userIp: "127.0.0.1",
    merchantOid: "MB-2026-1001",
    email: "test@example.com",
    paymentAmount: 400000,
    userBasketBase64: "W1sidGVzdCIsMSwxXV0=",
    noInstallment: 0,
    maxInstallment: 0,
    currency: "TL",
    testMode: 1,
    merchantSalt,
    merchantKey
  });

  assert.ok(tokenHash.length > 20);

  // Generate valid callback hash
  const hashStr = `MB-2026-1001${merchantSalt}success400000`;
  const encoder = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(merchantKey),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(hashStr));
  const validCallbackHash = Buffer.from(sig).toString("base64");

  const isVerified = await verifyPaytrCallbackHash(
    "MB-2026-1001",
    "success",
    "400000",
    merchantSalt,
    merchantKey,
    validCallbackHash
  );

  assert.strictEqual(isVerified, true);

  const isFakeVerified = await verifyPaytrCallbackHash(
    "MB-2026-1001",
    "success",
    "400000",
    merchantSalt,
    merchantKey,
    "tampered_invalid_hash"
  );

  assert.strictEqual(isFakeVerified, false);
});
