-- Mantapa accounting persistence · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
-- mydesignnexus
-- This migration is deliberately additive. Existing financial rows and documents are never rewritten.

CREATE TABLE IF NOT EXISTS mantapa_document_series (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  venue_id BIGINT NOT NULL,
  document_type VARCHAR(32) NOT NULL,
  financial_year VARCHAR(9) NOT NULL,
  prefix VARCHAR(8) NOT NULL,
  next_number INT NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_accounting_series (venue_id, document_type, financial_year),
  KEY ix_accounting_series_venue (venue_id),
  CONSTRAINT fk_accounting_series_venue FOREIGN KEY (venue_id) REFERENCES mantapa_venues(id)
);

CREATE TABLE IF NOT EXISTS mantapa_document_lines (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  document_id BIGINT NOT NULL,
  line_number INT NOT NULL,
  description VARCHAR(255) NOT NULL,
  sac VARCHAR(32) NULL,
  quantity DECIMAL(12,3) NOT NULL DEFAULT 1,
  taxable_paise INT NOT NULL DEFAULT 0,
  gst_rate DECIMAL(7,3) NULL,
  cgst_paise INT NOT NULL DEFAULT 0,
  sgst_paise INT NOT NULL DEFAULT 0,
  igst_paise INT NOT NULL DEFAULT 0,
  tax_paise INT NOT NULL DEFAULT 0,
  total_paise INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_document_line (document_id, line_number),
  KEY ix_document_lines_document (document_id),
  CONSTRAINT fk_document_lines_document FOREIGN KEY (document_id) REFERENCES mantapa_documents(id)
);

CREATE TABLE IF NOT EXISTS mantapa_accounting_idempotency (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  venue_id BIGINT NOT NULL,
  idempotency_key VARCHAR(180) NOT NULL,
  operation VARCHAR(80) NOT NULL,
  response_json JSON NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_accounting_idempotency (venue_id, idempotency_key, operation),
  CONSTRAINT fk_accounting_idempotency_venue FOREIGN KEY (venue_id) REFERENCES mantapa_venues(id)
);

CREATE TABLE IF NOT EXISTS mantapa_accounting_audit (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  venue_id BIGINT NOT NULL,
  user_id INT NULL,
  action VARCHAR(80) NOT NULL,
  entity_type VARCHAR(40) NOT NULL,
  entity_id BIGINT NULL,
  metadata JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_accounting_audit_venue (venue_id, created_at),
  CONSTRAINT fk_accounting_audit_venue FOREIGN KEY (venue_id) REFERENCES mantapa_venues(id)
);

CREATE TABLE IF NOT EXISTS mantapa_vendor_ledger (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  venue_id BIGINT NOT NULL,
  vendor_id BIGINT NOT NULL,
  booking_id BIGINT NULL,
  entry_type VARCHAR(32) NOT NULL,
  amount_paise INT NOT NULL,
  reference VARCHAR(180) NULL,
  note VARCHAR(500) NULL,
  created_by INT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_vendor_ledger_scope (venue_id, vendor_id, created_at),
  KEY ix_vendor_ledger_booking (booking_id),
  CONSTRAINT fk_vendor_ledger_venue FOREIGN KEY (venue_id) REFERENCES mantapa_venues(id),
  CONSTRAINT fk_vendor_ledger_vendor FOREIGN KEY (vendor_id) REFERENCES mantapa_vendors(id)
);

CREATE TABLE IF NOT EXISTS mantapa_payment_reversals (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  venue_id BIGINT NOT NULL,
  original_payment_id BIGINT NOT NULL,
  reversal_payment_id BIGINT NOT NULL,
  reason VARCHAR(500) NOT NULL,
  created_by INT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_payment_reversal_original (original_payment_id),
  KEY ix_payment_reversal_venue (venue_id),
  CONSTRAINT fk_payment_reversal_venue FOREIGN KEY (venue_id) REFERENCES mantapa_venues(id)
);

CREATE TABLE IF NOT EXISTS mantapa_booking_settlements (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  venue_id BIGINT NOT NULL,
  booking_id BIGINT NOT NULL,
  deposit_paise INT NOT NULL DEFAULT 0,
  deductions_paise INT NOT NULL DEFAULT 0,
  refund_paise INT NOT NULL DEFAULT 0,
  family_acknowledged TINYINT(1) NOT NULL DEFAULT 0,
  data JSON NOT NULL,
  created_by INT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_booking_settlement (booking_id),
  KEY ix_settlement_venue (venue_id),
  CONSTRAINT fk_settlement_venue FOREIGN KEY (venue_id) REFERENCES mantapa_venues(id)
);

CREATE TABLE IF NOT EXISTS mantapa_booking_cancellations (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  venue_id BIGINT NOT NULL,
  booking_id BIGINT NOT NULL,
  reason VARCHAR(500) NOT NULL,
  refund_paise INT NOT NULL DEFAULT 0,
  approved_by INT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_booking_cancellation (booking_id),
  KEY ix_cancellation_venue (venue_id),
  CONSTRAINT fk_cancellation_venue FOREIGN KEY (venue_id) REFERENCES mantapa_venues(id)
);

CREATE TABLE IF NOT EXISTS mantapa_event_records (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  venue_id BIGINT NOT NULL,
  booking_id BIGINT NOT NULL,
  kind VARCHAR(40) NOT NULL,
  data JSON NOT NULL,
  created_by INT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_event_records_scope (venue_id, booking_id, created_at),
  CONSTRAINT fk_event_record_venue FOREIGN KEY (venue_id) REFERENCES mantapa_venues(id)
);
