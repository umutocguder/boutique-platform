-- Security & concurrency hardening (v1.10.0):
-- 1. Normalized merchant_oid uniqueness to prevent order_number/hyphen collisions in PayTR callbacks.
-- 2. Item-level restock tracking to prevent partial-refund + cancel double restocking.
-- 3. Refund ledger flag so manual reconciliation never double-books refund_amount.
-- 4. Time-bounded stock and coupon reservations during active checkout sessions.
-- 5. Pending registration credentials bound to single-use OTP records to prevent pre-hijacking.

ALTER TABLE orders ADD COLUMN merchant_oid TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_merchant_oid
  ON orders (merchant_oid) WHERE merchant_oid IS NOT NULL;

ALTER TABLE order_items ADD COLUMN restocked INTEGER NOT NULL DEFAULT 0;

ALTER TABLE payment_refunds ADD COLUMN applied_to_order INTEGER NOT NULL DEFAULT 0;

ALTER TABLE otp_codes ADD COLUMN pending_full_name TEXT;
ALTER TABLE otp_codes ADD COLUMN pending_password_hash TEXT;
ALTER TABLE otp_codes ADD COLUMN pending_password_salt TEXT;

CREATE TABLE IF NOT EXISTS stock_reservations (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL,
  product_id TEXT NOT NULL,
  color_key TEXT NOT NULL DEFAULT '',
  size_key TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_stock_res_unique
  ON stock_reservations (order_number, product_id, color_key, size_key);
CREATE INDEX IF NOT EXISTS idx_stock_res_lookup
  ON stock_reservations (product_id, color_key, size_key, expires_at);

CREATE TABLE IF NOT EXISTS coupon_reservations (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL,
  coupon_code TEXT NOT NULL,
  customer_id TEXT NOT NULL DEFAULT '',
  customer_email TEXT NOT NULL DEFAULT '',
  customer_phone_digits TEXT NOT NULL DEFAULT '',
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_coupon_res_unique
  ON coupon_reservations (order_number, coupon_code);
CREATE INDEX IF NOT EXISTS idx_coupon_res_lookup
  ON coupon_reservations (coupon_code, expires_at);
