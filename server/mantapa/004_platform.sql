-- Mantapa platform metadata · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
-- mydesignnexus
-- Additive only: quota metadata is not billing and does not rewrite venue-workspace records.
ALTER TABLE mantapa_venues ADD COLUMN IF NOT EXISTS plan_json JSON NULL;
UPDATE mantapa_venues
SET plan_json = JSON_OBJECT(
  'key', 'demo',
  'label', 'Demo plan, no billing',
  'noBilling', TRUE,
  'quotas', JSON_OBJECT('halls', 12, 'activeBookings', 250, 'monthlyEnquiries', 500, 'teamMembers', 20)
)
WHERE plan_json IS NULL;
