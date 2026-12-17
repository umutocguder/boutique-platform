/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createTestD1Database } from "../src/lib/d1/sqlite-adapter.ts";
import { runWithWorkerContext, setTestD1Database } from "../src/lib/runtime-env.ts";
import {
  findOrderByNumber,
  recordPaymentAudit,
  saveOrderRecord,
  transitionPendingOrderPayment,
} from "../src/lib/order-store.ts";
import { sendPaymentAuditAlert } from "../src/lib/order-mailer.ts";
import type { MailMessage, Mailer } from "../src/lib/auth/types.ts";
import type { Order } from "../src/types/index.ts";

function makeOrder(orderNumber: string, overrides: Partial<Order> = {}): Order {
  return {
    id: `ord-${orderNumber}`,
    orderNumber,
    boutiqueId: "b_misbetyy",
    customerName: "Test Müşteri",
    customerEmail: "test@example.com",
    customerPhone: "0532 555 44 33",
    shippingAddress: "Test Mahallesi No:1",
    shippingCity: "Konya",
    paymentMethod: "credit_card",
    paymentStatus: "failed",
    orderStatus: "cancelled",
    totalAmount: 1200,
    shippingFee: 0,
    discountAmount: 0,
    items: [],
    createdAt: new Date().toISOString(),
    ...overrides,
  } as Order;
}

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

function fakeMailer(sent: MailMessage[], fail = false): Mailer {
  return {
    async send(message: MailMessage) {
      if (fail) throw new Error("SMTP_DOWN");
      sent.push(message);
    },
  } as Mailer;
}

test("Late success: a failed order moves to paid exactly once, and refunded orders stay final", async () => {
  await withTestDb(async () => {
    await saveOrderRecord(makeOrder("MB-LS-1"));
    await saveOrderRecord(makeOrder("MB-LS-2", { paymentStatus: "refunded", refundAmount: 1200 }));

    assert.equal(
      await transitionPendingOrderPayment("MB-LS-1", { paymentStatus: "paid", orderStatus: "received" }, "failed"),
      true
    );
    assert.equal(
      await transitionPendingOrderPayment("MB-LS-1", { paymentStatus: "paid", orderStatus: "received" }, "failed"),
      false
    );
    assert.equal(
      await transitionPendingOrderPayment("MB-LS-2", { paymentStatus: "paid", orderStatus: "received" }, "failed"),
      false
    );

    const applied = await findOrderByNumber("MB-LS-1");
    assert.equal(applied?.paymentStatus, "paid");
    assert.equal(applied?.orderStatus, "received");
    const refunded = await findOrderByNumber("MB-LS-2");
    assert.equal(refunded?.paymentStatus, "refunded");
  });
});

test("Audit: recordPaymentAudit reports true for a new row and false for a repeat", async () => {
  await withTestDb(async () => {
    const entry = {
      kind: "late_success_applied" as const,
      merchantOid: "MB-LS-3",
      status: "success",
      totalAmount: "120000",
      paymentAmount: "120000",
      detail: "failed",
    };
    assert.equal(await recordPaymentAudit(entry), true);
    assert.equal(await recordPaymentAudit(entry), false);
  });
});

test("Owner alert: no ALERT_EMAIL means no mail and no error", async () => {
  const sent: MailMessage[] = [];
  const ok = await sendPaymentAuditAlert(
    { kind: "late_success_applied", merchantOid: "MB-LS-4" },
    fakeMailer(sent)
  );
  assert.equal(ok, false);
  assert.equal(sent.length, 0);
});

test("Owner alert: one plain message to ALERT_EMAIL with kind, order, amounts and time, and no card data", async () => {
  const sent: MailMessage[] = [];
  const ok = await runWithWorkerContext(
    { ALERT_EMAIL: "owner@example.com", RESEND_API_KEY: "re_test_key" },
    () =>
      sendPaymentAuditAlert(
        {
          kind: "late_success_applied",
          merchantOid: "MB-LS-5",
          status: "success",
          totalAmount: "120000",
          paymentAmount: "120000",
          detail: "failed",
        },
        fakeMailer(sent)
      )
  );
  assert.equal(ok, true);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, "owner@example.com");
  assert.match(sent[0].text, /late_success_applied/);
  assert.match(sent[0].text, /MB-LS-5/);
  assert.match(sent[0].text, /120000/);
  assert.match(sent[0].text, /Zaman: /);
  assert.doesNotMatch(sent[0].text + sent[0].html, /card|kart|cvv|\d{12,}/i);
});

test("Owner alert: a mail failure returns false and does not throw", async () => {
  const sent: MailMessage[] = [];
  const ok = await runWithWorkerContext(
    { ALERT_EMAIL: "owner@example.com", RESEND_API_KEY: "re_test_key" },
    () =>
      sendPaymentAuditAlert({ kind: "callback_amount_mismatch", merchantOid: "MB-LS-6" }, fakeMailer(sent, true))
  );
  assert.equal(ok, false);
  assert.equal(sent.length, 0);
});

test("Failed payment: the PayTR decline reason is stored and the callback records it", async () => {
  const db = createTestD1Database();
  setTestD1Database(db);
  try {
    const entry = {
      kind: "payment_failed" as const,
      merchantOid: "MB-FAIL-1",
      status: "failed",
      totalAmount: "100",
      detail: "6 3D Secure doğrulaması başarısız",
    };
    assert.equal(await recordPaymentAudit(entry), true);
    const row = await db
      .prepare("SELECT detail FROM payment_audit WHERE kind = 'payment_failed' AND merchant_oid = ?")
      .bind("MB-FAIL-1")
      .first<{ detail: string }>();
    assert.equal(row?.detail, "6 3D Secure doğrulaması başarısız");
  } finally {
    setTestD1Database(null);
    db.close();
  }

  const callback = readFileSync(fileURLToPath(new URL("../src/app/api/payment/callback/route.ts", import.meta.url)), "utf8");
  assert.match(callback, /failed_reason_code/);
  assert.match(callback, /failed_reason_msg/);
  assert.match(callback, /kind: "payment_failed"/);
  const repo = readFileSync(fileURLToPath(new URL("../src/lib/d1/store-repository.ts", import.meta.url)), "utf8");
  assert.match(repo, /entry\.kind !== "payment_failed"/);
});
