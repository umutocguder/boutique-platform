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
  applyRefundOutcome,
  applyReturnRequestUpdate,
  findOrderByNumber,
  loadOrdersForCustomer,
  saveOrderRecord,
} from "../src/lib/order-store.ts";
import { createAuthService } from "../src/lib/auth/service.ts";
import { decryptSensitiveField } from "../src/lib/auth/crypto.ts";
import { customerOwnsOrder, findOverlongOrderField, maskIdentityNumber } from "../src/lib/personal-data-guards.ts";
import { CapturingMailer, MemoryAuthStore } from "./helpers/memory-store.ts";
import type { Order } from "../src/types/index.ts";

const TEST_SECRET = "test-master-secret-at-least-32-chars-long-2026";

function makeOrder(orderNumber: string, overrides: Partial<Order> = {}): Order {
  return {
    id: `ord-${orderNumber}`,
    orderNumber,
    boutiqueId: "b_misbetyy",
    customerName: "Zeynep Kaya",
    customerEmail: "zeynep@example.com",
    customerPhone: "0532 555 44 33",
    notes: "Kapı kodu 1907",
    shippingAddress: "Meram Yeni Yol No:10",
    shippingCity: "Konya",
    shippingDistrict: "Meram",
    shippingPostalCode: "42090",
    paymentMethod: "credit_card",
    paymentStatus: "paid",
    orderStatus: "received",
    totalAmount: 1200,
    shippingFee: 0,
    discountAmount: 0,
    items: [],
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

test("Order ownership: account lists and anonymisation follow the account id, never a shared phone number", async () => {
  const db = createTestD1Database();
  setTestD1Database(db);

  try {
    // Account A owns O1 (linked) and has a guest order O2 under its own email; account B's order shares A's phone.
    await saveOrderRecord(makeOrder("MB-A-1", { customerId: "cust-a", customerEmail: "a@example.com", customerPhone: "0532 111 22 33" }));
    await saveOrderRecord(makeOrder("MB-A-GUEST", { customerEmail: "a@example.com", customerPhone: "0532 999 99 99" }));
    await saveOrderRecord(makeOrder("MB-B-1", { customerId: "cust-b", customerEmail: "b@example.com", customerPhone: "0532 111 22 33" }));
    const elevenYearsAgo = new Date(Date.now() - 11 * 366 * 24 * 60 * 60 * 1000).toISOString();
    await saveOrderRecord(makeOrder("MB-A-OLD", { customerId: "cust-a", customerEmail: "a@example.com", createdAt: elevenYearsAgo }));

    const aOrders = await loadOrdersForCustomer("cust-a");
    assert.deepEqual(aOrders.map((o) => o.orderNumber).sort(), ["MB-A-1", "MB-A-OLD"]);
    assert.equal(aOrders[0].customerId, "cust-a");
    assert.deepEqual(await loadOrdersForCustomer(""), []);

    // Deleting account A touches its own orders only. B's order (same phone digits) must stay untouched.
    const touched = await anonymizeCustomerOrders("cust-a", "a@example.com");
    assert.equal(touched, 3);
    assert.deepEqual(await loadOrdersForCustomer("cust-a"), []);

    // Inside the 10-year legal window the invoice data stays; the account link, phone and notes go.
    const aLinked = await findOrderByNumber("MB-A-1");
    assert.equal(aLinked?.customerName, "Zeynep Kaya");
    assert.equal(aLinked?.customerId, undefined);
    assert.equal(aLinked?.customerPhone, "0000000000");
    assert.equal(aLinked?.notes, undefined);
    assert.equal(aLinked?.shippingAddress, "Meram Yeni Yol No:10");

    const aOld = await findOrderByNumber("MB-A-OLD");
    assert.equal(aOld?.customerName, "Anonim Müşteri");
    assert.equal(aOld?.shippingPostalCode, undefined);

    const aGuest = await findOrderByNumber("MB-A-GUEST");
    assert.equal(aGuest?.customerPhone, "0000000000");

    const bOrder = await findOrderByNumber("MB-B-1");
    assert.equal(bOrder?.customerName, "Zeynep Kaya");
    assert.equal(bOrder?.customerEmail, "b@example.com");
    assert.equal(bOrder?.notes, "Kapı kodu 1907");
    assert.equal(bOrder?.customerId, "cust-b");

    await assert.rejects(() => anonymizeCustomerOrders("", "a@example.com"));
  } finally {
    setTestD1Database(null);
    db.close();
  }
});

test("Order ownership: a re-saved order keeps the account it was placed with", async () => {
  const db = createTestD1Database();
  setTestD1Database(db);

  try {
    await saveOrderRecord(makeOrder("MB-KEEP-1", { customerId: "cust-a" }));
    const existing = await findOrderByNumber("MB-KEEP-1");
    assert.ok(existing);
    // Admin status updates pass the loaded order back; the link must survive that write.
    await saveOrderRecord({ ...existing, orderStatus: "shipped", customerId: undefined });

    const reloaded = await findOrderByNumber("MB-KEEP-1");
    assert.equal(reloaded?.orderStatus, "shipped");
    assert.equal(reloaded?.customerId, "cust-a");
  } finally {
    setTestD1Database(null);
    db.close();
  }
});

test("customerOwnsOrder: only the linked account id grants ownership", () => {
  assert.equal(customerOwnsOrder({ id: "cust-a" }, { customerId: "cust-a" }), true);
  assert.equal(customerOwnsOrder({ id: "cust-b" }, { customerId: "cust-a" }), false);
  // Guest orders carry no account id, even when the email or phone matches.
  assert.equal(customerOwnsOrder({ id: "cust-a" }, { customerId: undefined }), false);
  assert.equal(customerOwnsOrder({ id: "" }, { customerId: "" }), false);
});

test("maskIdentityNumber: exposes only the display shape and never a malformed value", () => {
  assert.equal(maskIdentityNumber("12345678901"), "123******01");
  assert.equal(maskIdentityNumber("1234"), "");
  assert.equal(maskIdentityNumber(undefined), "");
});

test("findOverlongOrderField: flags fields above their limits and ignores valid input", () => {
  assert.equal(findOverlongOrderField({ customerName: "Ayşe", notes: "not" }), null);
  assert.equal(findOverlongOrderField({ customerName: "a".repeat(81) }), "customerName");
  assert.equal(findOverlongOrderField({ shippingAddress: "a".repeat(301) }), "shippingAddress");
  assert.equal(findOverlongOrderField({ notes: "a".repeat(501) }), "notes");
});

test("Account deletion: a failing order anonymisation is reported and the account is left intact", async () => {
  const now = () => 1_700_000_000_000;
  const store = new MemoryAuthStore(now);
  const mailer = new CapturingMailer();
  const auth = createAuthService({
    store,
    mailer,
    masterSecret: TEST_SECRET,
    requireCaptcha: false,
    autoVerifyOnRegister: true,
    now,
    onAccountAnonymized: async () => {
      throw new Error("D1_UNAVAILABLE");
    },
  });

  const reg = await auth.register({
    fullName: "Ayşe Yılmaz",
    email: "ayse@example.com",
    password: "Password123!",
    passwordConfirm: "Password123!",
    ip: "1.2.3.4",
  });
  assert.equal(reg.status, 200);

  const deleted = await auth.deleteAccount(reg.session!.token, { password: "Password123!", ip: "1.2.3.4" });
  assert.equal(deleted.status, 500);
  assert.ok(await store.findCustomerByEmail("ayse@example.com"), "account must not be anonymised when orders failed");
});

test("TCKN: a masked value echoed back keeps the stored TCKN, and a real value replaces it", async () => {
  const now = () => 1_700_000_000_000;
  const store = new MemoryAuthStore(now);
  const mailer = new CapturingMailer();
  const auth = createAuthService({
    store,
    mailer,
    masterSecret: TEST_SECRET,
    requireCaptcha: false,
    autoVerifyOnRegister: true,
    now,
  });

  const reg = await auth.register({
    fullName: "Ayşe Yılmaz",
    email: "ayse@example.com",
    password: "Password123!",
    passwordConfirm: "Password123!",
    ip: "1.2.3.4",
  });
  const token = reg.session!.token;
  const address = { fullName: "Ayşe Yılmaz", phone: "0532 111 22 33", city: "Konya", district: "Karatay", address: "Mevlana Cad. No:12" };

  await auth.saveAddress(token, { ...address, identityNumber: "10987654321" });
  const before = (await store.findCustomerByEmail("ayse@example.com"))!.savedAddresses[0].encryptedIdentityNumber;
  assert.ok(before);

  // The account page sends the masked value back unchanged: the stored TCKN must survive.
  const kept = await auth.saveAddress(token, { ...address, identityNumber: "109******21" });
  assert.equal(kept.status, 200);
  const stored = (await store.findCustomerByEmail("ayse@example.com"))!.savedAddresses[0].encryptedIdentityNumber;
  assert.equal(stored, before);

  // Editing the street keeps the TCKN on the new primary entry, and never stores the mask as digits.
  await auth.saveAddress(token, { ...address, address: "Yeni Sokak No:3", identityNumber: "109******21" });
  const fresh = (await store.findCustomerByEmail("ayse@example.com"))!.savedAddresses.find((a) => a.address === "Yeni Sokak No:3");
  assert.equal(fresh?.encryptedIdentityNumber, before);
  assert.equal(fresh?.identityNumber, undefined);

  // A legacy plaintext TCKN is re-encrypted rather than dropped when the masked value is saved.
  const customerId = (await store.findCustomerByEmail("ayse@example.com"))!.id;
  const legacy = (await store.findCustomerByEmail("ayse@example.com"))!.savedAddresses.map((a) => ({
    ...a,
    encryptedIdentityNumber: undefined,
    identityNumber: "11122233344",
  }));
  await store.updateCustomer(customerId, { savedAddresses: legacy });
  await auth.saveAddress(token, { ...address, identityNumber: "111******44" });
  const migrated = (await store.findCustomerByEmail("ayse@example.com"))!.savedAddresses[0];
  assert.equal(migrated.identityNumber, undefined);
  assert.equal(decryptSensitiveField(migrated.encryptedIdentityNumber!, TEST_SECRET), "11122233344");

  // A new full value replaces the stored one.
  await auth.saveAddress(token, { ...address, identityNumber: "11122233344" });
  const replaced = (await store.findCustomerByEmail("ayse@example.com"))!.savedAddresses[0].encryptedIdentityNumber;
  assert.equal(decryptSensitiveField(replaced!, TEST_SECRET), "11122233344");
});

test("Return requests: a stale write cannot undo a refund that committed after the read", async () => {
  const db = createTestD1Database();
  setTestD1Database(db);

  try {
    await saveOrderRecord(makeOrder("MB-RET-1", { customerId: "cust-r", customerEmail: "r@example.com", orderStatus: "delivered" }));
    const staleRead = (await findOrderByNumber("MB-RET-1"))!;

    // An admin refund commits between the read and the return-request write.
    const refunded = await applyRefundOutcome("MB-RET-1", 0, {
      orderStatus: "delivered",
      refundAmount: 1200,
      refundedAt: new Date().toISOString(),
      refundReason: "test",
      paytrReferenceNo: "REF-1",
      stockDeducted: false,
    });
    assert.equal(refunded, true);

    const requestNow = { id: "RET-1", status: "requested" as const, itemIds: [], reason: "Beden uymadı", requestedAmount: 1200, requestedAt: new Date().toISOString() };
    const stale = await applyReturnRequestUpdate("MB-RET-1", staleRead.paymentStatus, staleRead.returnRequest, requestNow);
    assert.equal(stale, false);

    const stored = await findOrderByNumber("MB-RET-1");
    assert.equal(stored?.paymentStatus, "refunded");
    assert.equal(stored?.refundAmount, 1200);
    assert.equal(stored?.returnRequest, undefined);

    // The same write from a fresh read succeeds only while the order is still in the expected state.
    const fresh = await applyReturnRequestUpdate("MB-RET-1", "refunded", undefined, requestNow);
    assert.equal(fresh, true);
  } finally {
    setTestD1Database(null);
    db.close();
  }
});
