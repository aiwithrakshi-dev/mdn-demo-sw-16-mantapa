-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
-- mydesignnexus
-- Scheduling domain: database queue, waitlists, simulator outbox, audit trail and imported muhurtham days.

CREATE TABLE IF NOT EXISTS mantapa_muhurtham_days (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  venue_id BIGINT NOT NULL,
  event_date DATE NOT NULL,
  label VARCHAR(180) NOT NULL,
  source VARCHAR(32) NOT NULL DEFAULT 'manual',
  hold_hours SMALLINT UNSIGNED NOT NULL DEFAULT 48,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_muhurtham_venue_date (venue_id,event_date),
  KEY ix_muhurtham_venue_date (venue_id,event_date),
  CONSTRAINT fk_muhurtham_venue FOREIGN KEY (venue_id) REFERENCES mantapa_venues(id)
);

CREATE TABLE IF NOT EXISTS mantapa_waitlist_entries (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  venue_id BIGINT NOT NULL,
  enquiry_id BIGINT NOT NULL,
  hall_id BIGINT NOT NULL,
  slot_id BIGINT NOT NULL,
  event_date DATE NOT NULL,
  position INT UNSIGNED NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'queued',
  offered_at DATETIME NULL,
  offer_expires_at DATETIME NULL,
  response VARCHAR(24) NULL,
  hold_id BIGINT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_waitlist_request (venue_id,enquiry_id,hall_id,slot_id,event_date),
  UNIQUE KEY uq_waitlist_position (venue_id,hall_id,slot_id,event_date,position),
  KEY ix_waitlist_order (venue_id,hall_id,slot_id,event_date,status,position),
  CONSTRAINT fk_waitlist_venue FOREIGN KEY (venue_id) REFERENCES mantapa_venues(id),
  CONSTRAINT fk_waitlist_enquiry FOREIGN KEY (enquiry_id) REFERENCES mantapa_enquiries(id),
  CONSTRAINT fk_waitlist_hall FOREIGN KEY (hall_id) REFERENCES mantapa_halls(id),
  CONSTRAINT fk_waitlist_slot FOREIGN KEY (slot_id) REFERENCES mantapa_slots(id)
);

CREATE TABLE IF NOT EXISTS mantapa_jobs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  venue_id BIGINT NULL,
  job_type VARCHAR(64) NOT NULL,
  idempotency_key VARCHAR(180) NOT NULL,
  payload JSON NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'queued',
  attempts SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  max_attempts SMALLINT UNSIGNED NOT NULL DEFAULT 5,
  available_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  locked_at DATETIME NULL,
  locked_by VARCHAR(120) NULL,
  last_error TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_job_idempotency (idempotency_key),
  KEY ix_job_claim (status,available_at),
  KEY ix_job_venue (venue_id,status),
  CONSTRAINT fk_job_venue FOREIGN KEY (venue_id) REFERENCES mantapa_venues(id)
);

CREATE TABLE IF NOT EXISTS mantapa_job_runs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  job_id BIGINT NULL,
  venue_id BIGINT NULL,
  job_type VARCHAR(64) NOT NULL,
  status VARCHAR(16) NOT NULL,
  worker_id VARCHAR(120) NOT NULL,
  started_at DATETIME NOT NULL,
  finished_at DATETIME NULL,
  error TEXT NULL,
  metadata JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_job_run_venue (venue_id,created_at),
  KEY ix_job_run_job (job_id,created_at),
  CONSTRAINT fk_job_run_job FOREIGN KEY (job_id) REFERENCES mantapa_jobs(id),
  CONSTRAINT fk_job_run_venue FOREIGN KEY (venue_id) REFERENCES mantapa_venues(id)
);

CREATE TABLE IF NOT EXISTS mantapa_outbox (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  venue_id BIGINT NOT NULL,
  enquiry_id BIGINT NULL,
  channel VARCHAR(24) NOT NULL DEFAULT 'simulator',
  kind VARCHAR(48) NOT NULL,
  recipient VARCHAR(180) NULL,
  payload JSON NOT NULL,
  consent_required TINYINT(1) NOT NULL DEFAULT 1,
  status VARCHAR(16) NOT NULL DEFAULT 'queued',
  idempotency_key VARCHAR(180) NOT NULL,
  available_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  sent_at DATETIME NULL,
  last_error TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_outbox_idempotency (idempotency_key),
  KEY ix_outbox_claim (status,available_at),
  KEY ix_outbox_venue (venue_id,created_at),
  CONSTRAINT fk_outbox_venue FOREIGN KEY (venue_id) REFERENCES mantapa_venues(id),
  CONSTRAINT fk_outbox_enquiry FOREIGN KEY (enquiry_id) REFERENCES mantapa_enquiries(id)
);

CREATE TABLE IF NOT EXISTS mantapa_audit_log (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  venue_id BIGINT NULL,
  user_id BIGINT NULL,
  action VARCHAR(80) NOT NULL,
  entity_type VARCHAR(48) NOT NULL,
  entity_id BIGINT NULL,
  metadata JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_audit_venue_time (venue_id,created_at),
  CONSTRAINT fk_audit_venue FOREIGN KEY (venue_id) REFERENCES mantapa_venues(id)
);

CREATE TABLE IF NOT EXISTS mantapa_consents (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  venue_id BIGINT NOT NULL,
  enquiry_id BIGINT NOT NULL,
  channel VARCHAR(24) NOT NULL,
  given_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  revoked_at DATETIME NULL,
  UNIQUE KEY uq_consent_current (venue_id,enquiry_id,channel),
  KEY ix_consent_lookup (venue_id,enquiry_id,channel,revoked_at),
  CONSTRAINT fk_consent_venue FOREIGN KEY (venue_id) REFERENCES mantapa_venues(id),
  CONSTRAINT fk_consent_enquiry FOREIGN KEY (enquiry_id) REFERENCES mantapa_enquiries(id)
);

-- Fictional demo marker only. Mantapa imports/marks dates; it never calculates astrology.
INSERT INTO mantapa_muhurtham_days (venue_id,event_date,label,source,hold_hours)
SELECT id,
       STR_TO_DATE(CONCAT(YEAR(CURDATE()) + IF(DATE_FORMAT(CURDATE(),'%m-%d') > '02-14',1,0), '-02-14'), '%Y-%m-%d'),
       'Fictional demo muhurtham · 14 February',
       'demo',
       24
FROM mantapa_venues
WHERE slug='kaveri-convention-centre-demo'
ON DUPLICATE KEY UPDATE label=VALUES(label), source=VALUES(source), hold_hours=VALUES(hold_hours), active=1;
