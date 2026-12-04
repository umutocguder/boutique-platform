import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { CHECKOUT_HOLD_TTL_MS } from "../src/lib/d1/store-repository.ts";
import { PAYTR_TIMEOUT_LIMIT_MINUTES } from "../src/lib/payment-service.ts";

const readSource = (relativePath: string) =>
  readFileSync(fileURLToPath(new URL(relativePath, import.meta.url)), "utf8");

test("stock holds outlive the PayTR iframe session so late successes still find their stock", () => {
  assert.equal(PAYTR_TIMEOUT_LIMIT_MINUTES, 30);
  assert.ok(CHECKOUT_HOLD_TTL_MS > PAYTR_TIMEOUT_LIMIT_MINUTES * 60 * 1000);
});

test("payment token route never takes a client-chosen order number", () => {
  const source = readSource("../src/app/api/payment/token/route.ts");
  assert.equal(source.includes("requestedOrderNumber"), false);
  assert.equal(/\borderNumber\b/.test(source.split("const displayOrderNumber")[0] ?? ""), false);
  assert.match(source, /const displayOrderNumber = `MB-2026-\$\{crypto\.randomBytes/);
});

test("public order creation is card-only", () => {
  const source = readSource("../src/app/api/orders/route.ts");
  assert.equal(source.includes("VALID_PAYMENT_METHODS"), false);
  assert.match(source, /const normalizedPaymentMethod: PaymentMethod = "credit_card";/);
});

test("distance-sales consent starts unchecked and is stamped server-side on each order", () => {
  const checkout = readSource("../src/app/checkout/page.tsx");
  assert.match(checkout, /useState\(false\);\s*\n?[^\n]*termsAccepted|const \[termsAccepted, setTermsAccepted\] = useState\(false\);/);
  assert.equal(checkout.includes("useState(true);\n  // Separate"), false);
  const orders = readSource("../src/app/api/orders/route.ts");
  assert.match(orders, /body\.consent\?\.accepted !== true/);
  assert.match(orders, /consentAcceptedAt: new Date\(\)\.toISOString\(\)/);
  assert.match(orders, /consentDocVersion: DISTANCE_SALES_CONSENT_VERSION/);
});

test("paid orders get their confirmation email even when stock is short", () => {
  const callback = readSource("../src/app/api/payment/callback/route.ts");
  assert.equal(/else\s*\{\s*await sendOrderConfirmationEmail/.test(callback), false);
  assert.match(callback, /await sendOrderConfirmationEmail\(\{/);
});

test("checkout form labels are bound to their inputs with autocomplete hints", () => {
  const checkout = readSource("../src/app/checkout/page.tsx");
  const labelFor = checkout.match(/htmlFor="checkout-[a-z-]+"/g) ?? [];
  assert.ok(labelFor.length >= 12, `expected 12 bound labels, got ${labelFor.length}`);
  for (const hint of ["name", "tel", "email", "address-level1", "address-level2", "street-address"]) {
    assert.ok(checkout.includes(`autoComplete="${hint}"`), `missing autoComplete=${hint}`);
  }
});

test("storefront hero title is the page h1", () => {
  const storefront = readSource("../src/components/storefront-view.tsx");
  assert.match(storefront, /<h1 className="text-2xl sm:text-4xl font-serif/);
});
