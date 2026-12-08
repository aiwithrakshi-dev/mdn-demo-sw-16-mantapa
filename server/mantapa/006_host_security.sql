-- Mantapa host security fixes · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
-- Additive only: this table records request claims and never rewrites payment records.

CREATE TABLE IF NOT EXISTS mantapa_payment_idempotency (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  venue_id BIGINT NOT NULL,
  operation VARCHAR(32) NOT NULL,
  idempotency_key VARCHAR(180) NOT NULL,
  request_hash CHAR(64) NOT NULL,
  payment_id BIGINT NOT NULL DEFAULT 0,
  response_json JSON NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_payment_idempotency (venue_id, operation, idempotency_key),
  KEY ix_payment_idempotency_payment (venue_id, payment_id)
);
