-- Staff roles for local databases. Safe to run on every start.
-- Deployed databases get these two from the migrated CATS data, and the service type
-- seeder adds Mentor. Without them the permissions seeder has nothing to attach the
-- Caseworker and Statutory Decision Maker permissions to.

INSERT INTO cats.participant_role (
  abbrev, description, is_ministry, is_active, display_order, row_version_count,
  created_by, created_date_time, updated_by, updated_date_time, ts, role_type
)
SELECT
  r.abbrev, r.description, true, true, r.display_order, 0,
  'fixture', now(), 'fixture', now(), '\x', 'STAFF'
FROM (VALUES
  ('CSWKR', 'Caseworker', 5),
  ('SDM', 'Statutory Decision Maker', 6)
) AS r (abbrev, description, display_order)
WHERE NOT EXISTS (
  SELECT 1 FROM cats.participant_role p WHERE p.abbrev = r.abbrev
);
