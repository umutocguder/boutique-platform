-- Orders are linked to the account that placed them (verified session).
-- Guest orders keep customer_id NULL and never appear in an account's order list.
-- No backfill from customer_email: that address is unverified, so historical guest orders stay unlinked.
ALTER TABLE orders ADD COLUMN customer_id TEXT;

CREATE INDEX IF NOT EXISTS idx_orders_customer_id ON orders(customer_id);
