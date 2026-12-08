-- Mantapa management domain · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
-- mydesignnexus
-- Additive only. Existing bookings, payments, documents, users, and venue settings are not deleted or rewritten.

ALTER TABLE mantapa_quotes
  ADD COLUMN IF NOT EXISTS approved_by INT NULL,
  ADD COLUMN IF NOT EXISTS approval_note VARCHAR(500) NULL;

CREATE TABLE IF NOT EXISTS mantapa_rate_cards (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  venue_id BIGINT NOT NULL,
  label VARCHAR(180) NULL,
  hall_id BIGINT NULL,
  combination_id BIGINT NULL,
  slot_id BIGINT NULL,
  season VARCHAR(32) NOT NULL,
  price_paise INT NOT NULL,
  gst_rate DECIMAL(7,3) NULL,
  source_key VARCHAR(180) NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_rate_card_source (venue_id, source_key),
  KEY ix_rate_card_venue (venue_id, active),
  KEY ix_rate_card_lookup (venue_id, hall_id, combination_id, slot_id, season),
  CONSTRAINT fk_rate_card_venue FOREIGN KEY (venue_id) REFERENCES mantapa_venues(id),
  CONSTRAINT fk_rate_card_hall FOREIGN KEY (hall_id) REFERENCES mantapa_halls(id),
  CONSTRAINT fk_rate_card_combination FOREIGN KEY (combination_id) REFERENCES mantapa_hall_combinations(id),
  CONSTRAINT fk_rate_card_slot FOREIGN KEY (slot_id) REFERENCES mantapa_slots(id)
);

CREATE TABLE IF NOT EXISTS mantapa_packages (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  venue_id BIGINT NOT NULL,
  name VARCHAR(180) NOT NULL,
  description VARCHAR(1000) NULL,
  items JSON NOT NULL,
  sac VARCHAR(32) NULL,
  gst_rate DECIMAL(7,3) NULL,
  price_paise INT NOT NULL,
  pricing_model VARCHAR(16) NOT NULL DEFAULT 'flat',
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY ix_package_venue (venue_id, active),
  CONSTRAINT fk_package_venue FOREIGN KEY (venue_id) REFERENCES mantapa_venues(id)
);

CREATE TABLE IF NOT EXISTS mantapa_policies (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  venue_id BIGINT NOT NULL,
  name VARCHAR(140) NOT NULL,
  description VARCHAR(1000) NULL,
  rules JSON NOT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY ix_policy_venue (venue_id, active),
  CONSTRAINT fk_policy_venue FOREIGN KEY (venue_id) REFERENCES mantapa_venues(id)
);

CREATE TABLE IF NOT EXISTS mantapa_invites (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  venue_id BIGINT NOT NULL,
  email VARCHAR(320) NOT NULL,
  name VARCHAR(180) NOT NULL,
  role VARCHAR(32) NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at DATETIME NOT NULL,
  invited_by INT NOT NULL,
  accepted_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_invite_lookup (venue_id, email, accepted_at),
  KEY ix_invite_expiry (expires_at),
  CONSTRAINT fk_invite_venue FOREIGN KEY (venue_id) REFERENCES mantapa_venues(id)
);

CREATE TABLE IF NOT EXISTS mantapa_step_up_authorizations (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  venue_id BIGINT NOT NULL,
  user_id INT NOT NULL,
  session_token_hash CHAR(64) NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  action VARCHAR(80) NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_step_up_lookup (session_token_hash, user_id, venue_id, action, expires_at),
  CONSTRAINT fk_step_up_venue FOREIGN KEY (venue_id) REFERENCES mantapa_venues(id)
);

CREATE TABLE IF NOT EXISTS mantapa_privacy_requests (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  venue_id BIGINT NOT NULL,
  user_id INT NOT NULL,
  request_type VARCHAR(24) NOT NULL,
  consent_given TINYINT(1) NOT NULL DEFAULT 0,
  reason VARCHAR(500) NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'requested',
  data JSON NULL,
  requested_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at DATETIME NULL,
  KEY ix_privacy_request_venue (venue_id, requested_at),
  CONSTRAINT fk_privacy_request_venue FOREIGN KEY (venue_id) REFERENCES mantapa_venues(id)
);
