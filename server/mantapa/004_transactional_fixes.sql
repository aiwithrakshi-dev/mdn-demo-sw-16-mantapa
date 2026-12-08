-- Mantapa transactional fixes · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
-- Additive only: existing financial and booking rows are not rewritten.

ALTER TABLE mantapa_slots
  ADD COLUMN IF NOT EXISTS setup_buffer_minutes INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cleanup_buffer_minutes INT NOT NULL DEFAULT 0;

ALTER TABLE mantapa_quotes
  ADD COLUMN IF NOT EXISTS accepted_version INT NULL;

CREATE TABLE IF NOT EXISTS mantapa_hall_combinations (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  venue_id BIGINT NOT NULL,
  name VARCHAR(140) NOT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_hall_combination_name (venue_id, name),
  KEY ix_hall_combination_venue (venue_id),
  CONSTRAINT fk_hall_combination_venue FOREIGN KEY (venue_id) REFERENCES mantapa_venues(id)
);

CREATE TABLE IF NOT EXISTS mantapa_combination_halls (
  combination_id BIGINT NOT NULL,
  hall_id BIGINT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (combination_id, hall_id),
  KEY ix_combination_hall_hall (hall_id),
  CONSTRAINT fk_combination_hall_combination FOREIGN KEY (combination_id) REFERENCES mantapa_hall_combinations(id),
  CONSTRAINT fk_combination_hall_hall FOREIGN KEY (hall_id) REFERENCES mantapa_halls(id)
);
