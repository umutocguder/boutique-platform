-- Separate invoice (billing) address captured at checkout. NULL when the order used the shipping address.
ALTER TABLE orders ADD COLUMN billing_contact_name TEXT;
ALTER TABLE orders ADD COLUMN billing_address TEXT;
ALTER TABLE orders ADD COLUMN billing_city TEXT;
ALTER TABLE orders ADD COLUMN billing_district TEXT;
