-- Payment reconciliation: delivery date for the return window, callback/stock anomaly audit,
-- and a refund claim table whose partial unique index lets only one refund run per order at a time.

ALTER TABLE orders ADD COLUMN delivered_at TEXT;

CREATE TABLE IF NOT EXISTS payment_audit (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  merchant_oid TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT '',
  total_amount TEXT NOT NULL DEFAULT '',
  payment_amount TEXT NOT NULL DEFAULT '',
  detail TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

-- PayTR retries the same notification, so identical records are stored once.
CREATE UNIQUE INDEX IF NOT EXISTS payment_audit_dedupe
  ON payment_audit (kind, merchant_oid, status, total_amount, payment_amount, detail);

CREATE TABLE IF NOT EXISTS payment_refunds (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL,
  requested_amount REAL NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'succeeded', 'failed')),
  paytr_reference_no TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS payment_refunds_one_pending
  ON payment_refunds (order_number) WHERE status = 'pending';
