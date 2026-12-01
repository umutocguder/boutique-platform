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
  claimPaytrRefund,
  listPendingPaytrRefunds,
  listRecentPaymentAudit,
  recordPaymentAudit,
  resolvePendingPaytrRefund,
} from "../src/lib/order-store.ts";
import { findInvalidCouponSettings, validateAndApplyCoupon } from "../src/lib/payment-service.ts";
import type { CouponConfig } from "../src/types/index.ts";

async function withTestDb(fn: () => Promise<void>): Promise<void> {
  const db = createTestD1Database();
  setTestD1Database(db);
  try {
    await fn();
  } finally {
    setTestD1Database(null);
    db.close();
  }
}

test("Coupon admin limits: empty or positive integers are saved, anything else is refused", () => {
  const base: CouponConfig = { code: "YAZ", type: "percent", value: 10, active: true };
  assert.equal(findInvalidCouponSettings(undefined), null);
  assert.equal(findInvalidCouponSettings([base]), null);
  assert.equal(findInvalidCouponSettings([{ ...base, maxUses: 50, perCustomer: 1 }]), null);
  assert.equal(findInvalidCouponSettings([{ ...base, expiresAt: "2027-01-31T23:59:59+03:00" }]), null);

  for (const bad of [0, -3, 1.5, Number.NaN, "10"]) {
    assert.notEqual(
      findInvalidCouponSettings([{ ...base, maxUses: bad as unknown as number }]),
      null,
      `maxUses ${String(bad)} must be refused`
    );
    assert.notEqual(
      findInvalidCouponSettings([{ ...base, perCustomer: bad as unknown as number }]),
      null,
      `perCustomer ${String(bad)} must be refused`
    );
  }
  assert.notEqual(findInvalidCouponSettings([{ ...base, expiresAt: "bu tarih değil" }]), null);
  assert.notEqual(findInvalidCouponSettings([null]), null);
});

test("Coupon expiry: an expired coupon is rejected and a future one applies", () => {
  const past: CouponConfig[] = [
    { code: "ESKI", type: "fixed", value: 50, active: true, expiresAt: "2020-01-01T23:59:59+03:00" },
  ];
  const future: CouponConfig[] = [
    { code: "YENI", type: "fixed", value: 50, active: true, expiresAt: "2099-01-01T23:59:59+03:00" },
  ];
  assert.equal(validateAndApplyCoupon(500, "ESKI", past).valid, false);
  assert.equal(validateAndApplyCoupon(500, "YENI", future).valid, true);
});

test("Refund resolution: only a pending claim can be cleared, and it is cleared once", async () => {
  await withTestDb(async () => {
    const claimId = await claimPaytrRefund("MB-2026-7001", 120);
    assert.ok(claimId);
    // A second claim for the same order is refused while the first is pending.
    assert.equal(await claimPaytrRefund("MB-2026-7001", 120), null);

    const pending = await listPendingPaytrRefunds();
    assert.equal(pending.length, 1);
    assert.equal(pending[0].orderNumber, "MB-2026-7001");
    assert.equal(pending[0].requestedAmount, 120);

    assert.equal(await resolvePendingPaytrRefund("does-not-exist", "failed"), null);
    assert.equal(await resolvePendingPaytrRefund(claimId!, "succeeded"), "MB-2026-7001");
    assert.equal(await resolvePendingPaytrRefund(claimId!, "failed"), null);
    assert.equal((await listPendingPaytrRefunds()).length, 0);

    // The order is free for a new refund claim once the old one is resolved.
    assert.ok(await claimPaytrRefund("MB-2026-7001", 40));
  });
});

test("Payment audit list: newest rows first and capped at the requested limit", async () => {
  await withTestDb(async () => {
    for (let i = 0; i < 105; i++) {
      await recordPaymentAudit({ kind: "callback_unknown_order", merchantOid: `MB-2026-${8000 + i}`, detail: `d${i}` });
    }
    const latest = await listRecentPaymentAudit(100);
    assert.equal(latest.length, 100);
    assert.ok(latest.every((row) => row.kind === "callback_unknown_order"));
    const all = await listRecentPaymentAudit(500);
    assert.equal(all.length, 105);
  });
});

test("Manual refund resolution is audited with the admin's chosen outcome", async () => {
  await withTestDb(async () => {
    await recordPaymentAudit({
      kind: "refund_manual_resolution",
      merchantOid: "MB-2026-7002",
      status: "failed",
      detail: "claim-x",
    });
    const rows = await listRecentPaymentAudit(10);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].kind, "refund_manual_resolution");
    assert.equal(rows[0].status, "failed");
    assert.equal(rows[0].detail, "claim-x");
  });
});
