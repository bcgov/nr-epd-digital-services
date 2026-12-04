-- Local onboarding fixture, anonymized from application 122 and site 182.
-- Kept: application id 122, site id 182, SDS type, Pending status, received date,
--       city MAPLE RIDGE.
-- Replaced: common name, street, people, emails, phones, usernames, notes,
--           coordinates, and file numbers.
-- Migrations already load the status types. This file adds the SDS type when
-- it is missing, then one application.
-- Review this file before committing it.

INSERT INTO cats.app_type (
  abbrev, description, fore_colour, back_colour, is_active, display_order,
  row_version_count, created_by, created_date_time, updated_by, updated_date_time, ts
)
SELECT
  'SDS', 'Site Disclosure Statement', 0, 0, true, 4,
  1, 'fixture', TIMESTAMP '2026-10-09 00:00:00', 'fixture', TIMESTAMP '2026-10-09 00:00:00', '\x00'
WHERE NOT EXISTS (SELECT 1 FROM cats.app_type WHERE abbrev = 'SDS');

INSERT INTO cats.site (
  id, common_name, address, city, is_active, row_version_count,
  created_by, created_date_time, updated_by, updated_date_time, ts
) VALUES (
  182, 'Example Industrial Site', '100 Local Road', 'MAPLE RIDGE', true, 1,
  'fixture', TIMESTAMP '2026-10-09 00:00:00', 'fixture', TIMESTAMP '2026-10-09 00:00:00', '\x00'
);

INSERT INTO cats.application (
  id, site_id, app_type_id, received_date, app_description, row_version_count,
  is_multi_site, created_by, created_date_time, updated_by, updated_date_time
) VALUES (
  122,
  182,
  (SELECT id FROM cats.app_type WHERE abbrev = 'SDS'),
  DATE '2026-10-09',
  'Local onboarding SDS application',
  1,
  false,
  'fixture', TIMESTAMP '2026-10-09 00:00:00', 'fixture', TIMESTAMP '2026-10-09 00:00:00'
);

INSERT INTO cats.app_status (
  application_id, status_type_id, is_current, row_version_count,
  created_by, created_date_time, updated_by, updated_date_time, ts
) VALUES (
  122,
  (SELECT id FROM cats.status_type WHERE abbrev = 'PEND'),
  true,
  1,
  'fixture', TIMESTAMP '2026-10-09 00:00:00', 'fixture', TIMESTAMP '2026-10-09 00:00:00', '\x00'
);

INSERT INTO cats.application_site (
  application_id, site_id, created_by, created_date_time, updated_by, updated_date_time
) VALUES (
  122, 182, 'fixture', TIMESTAMP '2026-10-09 00:00:00', 'fixture', TIMESTAMP '2026-10-09 00:00:00'
);

INSERT INTO cats.application_submission (
  id, application_id, chefs_form_id, chefs_submission_id, form_data, received_at,
  created_by, created_date_time, updated_by, updated_date_time
) VALUES (
  '11111111-1111-4111-8111-111111111122',
  122,
  '93007d33-685d-4ada-9ead-0f87f09f0039',
  'fixture-sds-122',
  '{
    "ApprovingAuth-ContactName": "Alex Example",
    "ApprovingAuth-ContactEmail": "alex.example@example.com",
    "ApprovingAuth-ContactPhone": "250-555-0100",
    "ApprovingAuth-ContactAddress": "100 Local Road",
    "ApprovingAuth-ContactAgency": "Example Agency",
    "submit": true
  }'::jsonb,
  TIMESTAMP WITH TIME ZONE '2026-10-09 01:45:13+00',
  'fixture', TIMESTAMP '2026-10-09 00:00:00', 'fixture', TIMESTAMP '2026-10-09 00:00:00'
);

SELECT setval(pg_get_serial_sequence('cats.application', 'id'), (SELECT MAX(id) FROM cats.application));
