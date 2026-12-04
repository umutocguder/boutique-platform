-- Distance-sales consent evidence (Law 6502): when the customer accepted the Mesafeli Satış Sözleşmesi and
-- Ön Bilgilendirme Formu, and which text version. Stamped by the server at order creation; never updated afterwards.
ALTER TABLE orders ADD COLUMN consent_accepted_at TEXT;
ALTER TABLE orders ADD COLUMN consent_doc_version TEXT;
