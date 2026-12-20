-- =============================================================================
-- Muster — development seed data
-- =============================================================================
-- Loaded by `supabase db reset` (see [db.seed] in config.toml).
--
-- Everything here is fictional. "NRQ Dental Clinic", its branches, staff names,
-- phone numbers, emails and salary figures are invented for local development
-- and must never be loaded into a real environment.
--
-- UUIDs are fixed literals rather than random so the fixture is reproducible and
-- a developer can reference a specific row from the Supabase Studio or a test.
-- =============================================================================

begin;

-- =============================================================================
-- Demo accounts
-- =============================================================================
-- These rows exist only so the local stack has something to sign in with. The
-- password below is a development placeholder, published here on purpose so it
-- is never mistaken for a credential. A real environment provisions users through
-- the signup or admin API and never runs this file.
--
-- Supabase requires a matching auth.identities row for email sign-in, so both
-- are created together.
-- =============================================================================
insert into auth.users
  (id, email, encrypted_password, email_confirmed_at, raw_user_meta_data) values
  ('a1000000-0000-0000-0000-000000000001', 'admin@nrq.example',    crypt('MusterDemo!2024', gen_salt('bf')), now(), '{"full_name":"Ayesha Khan"}'),
  ('a1000000-0000-0000-0000-000000000002', 'hr@nrq.example',       crypt('MusterDemo!2024', gen_salt('bf')), now(), '{"full_name":"Bilal Ahmed"}'),
  ('a1000000-0000-0000-0000-000000000003', 'manager@nrq.example',  crypt('MusterDemo!2024', gen_salt('bf')), now(), '{"full_name":"Sana Malik"}'),
  ('a1000000-0000-0000-0000-000000000004', 'dentist@nrq.example',  crypt('MusterDemo!2024', gen_salt('bf')), now(), '{"full_name":"Dr. Omar Farooq"}'),
  ('a1000000-0000-0000-0000-000000000005', 'hygienist@nrq.example',crypt('MusterDemo!2024', gen_salt('bf')), now(), '{"full_name":"Zainab Raza"}'),
  ('a1000000-0000-0000-0000-000000000006', 'reception@nrq.example',crypt('MusterDemo!2024', gen_salt('bf')), now(), '{"full_name":"Hamza Tariq"}'),
  ('a1000000-0000-0000-0000-000000000007', 'assistant@nrq.example',crypt('MusterDemo!2024', gen_salt('bf')), now(), '{"full_name":"Areeba Nadeem"}')
on conflict (id) do nothing;

insert into auth.identities
  (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select
  gen_random_uuid(), u.id::text, u.id,
  jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
  'email', now(), now(), now()
from auth.users u
where u.email like '%@nrq.example'
on conflict (provider_id, provider) do nothing;

-- =============================================================================
-- Organization
-- =============================================================================
insert into public.organizations
  (id, name, slug, timezone, default_currency, status) values
  ('b2000000-0000-0000-0000-000000000001', 'NRQ Dental Clinic', 'nrq-dental-clinic', 'Asia/Karachi', 'PKR', 'ACTIVE');

insert into public.user_profiles (id, full_name, phone) values
  ('a1000000-0000-0000-0000-000000000001', 'Ayesha Khan', '+92 300 5550101'),
  ('a1000000-0000-0000-0000-000000000002', 'Bilal Ahmed', '+92 300 5550102'),
  ('a1000000-0000-0000-0000-000000000003', 'Sana Malik', '+92 300 5550103'),
  ('a1000000-0000-0000-0000-000000000004', 'Dr. Omar Farooq', '+92 300 5550104'),
  ('a1000000-0000-0000-0000-000000000005', 'Zainab Raza', '+92 300 5550105'),
  ('a1000000-0000-0000-0000-000000000006', 'Hamza Tariq', '+92 300 5550106'),
  ('a1000000-0000-0000-0000-000000000007', 'Areeba Nadeem', '+92 300 5550107');

-- Roles follow the documented model: HR powers are separate from tenant
-- administration, and platform access is never granted by a membership row.
insert into public.organization_members
  (id, organization_id, user_id, role, status) values
  ('c3000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', 'ORGANIZATION_ADMIN', 'ACTIVE'),
  ('c3000000-0000-0000-0000-000000000002', 'b2000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000002', 'HR_ADMIN', 'ACTIVE'),
  ('c3000000-0000-0000-0000-000000000003', 'b2000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000003', 'MANAGER', 'ACTIVE'),
  ('c3000000-0000-0000-0000-000000000004', 'b2000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000004', 'MANAGER', 'ACTIVE'),
  ('c3000000-0000-0000-0000-000000000005', 'b2000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000005', 'EMPLOYEE', 'ACTIVE'),
  ('c3000000-0000-0000-0000-000000000006', 'b2000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000006', 'EMPLOYEE', 'ACTIVE'),
  ('c3000000-0000-0000-0000-000000000007', 'b2000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000007', 'EMPLOYEE', 'ACTIVE');

-- =============================================================================
-- Branches and departments
-- =============================================================================
insert into public.branches
  (id, organization_id, name, code, city, country, timezone, is_active) values
  ('d4000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000001', 'NRQ Dental — Clifton', 'KHI-CL', 'Karachi', 'Pakistan', 'Asia/Karachi', true),
  ('d4000000-0000-0000-0000-000000000002', 'b2000000-0000-0000-0000-000000000001', 'NRQ Dental — Gulberg', 'LHE-GB', 'Lahore', 'Pakistan', 'Asia/Karachi', true);

insert into public.departments
  (id, organization_id, branch_id, name, code, description, is_active) values
  ('e5000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000001', 'd4000000-0000-0000-0000-000000000001', 'General Dentistry', 'GD', 'Routine examinations, restorations and extractions.', true),
  ('e5000000-0000-0000-0000-000000000002', 'b2000000-0000-0000-0000-000000000001', 'd4000000-0000-0000-0000-000000000001', 'Orthodontics', 'OR', 'Braces, aligners and orthodontic retainers.', true),
  ('e5000000-0000-0000-0000-000000000003', 'b2000000-0000-0000-0000-000000000001', 'd4000000-0000-0000-0000-000000000001', 'Hygiene & Prevention', 'HY', 'Scaling, polishing and preventive patient education.', true),
  ('e5000000-0000-0000-0000-000000000004', 'b2000000-0000-0000-0000-000000000001', null, 'Administration', 'AD', 'Scheduling, front desk and records.', true);

-- =============================================================================
-- Employees
-- =============================================================================
-- Sana manages the clinical team; Omar and Zainab are leads in their own fields,
-- so the reporting tree is two levels deep and manager-scoped RLS has something
-- real to traverse.
insert into public.employees
  (id, organization_id, user_id, employee_number, first_name, last_name, email, phone,
   job_title, employment_status, hire_date, termination_date, branch_id, department_id, manager_employee_id) values
  ('f6000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', 'NRQ-001', 'Ayesha', 'Khan',   'admin@nrq.example',     '+92 300 5550101', 'Clinic Director',            'ACTIVE', '2021-03-01', null, 'd4000000-0000-0000-0000-000000000001', 'e5000000-0000-0000-0000-000000000004', null),
  ('f6000000-0000-0000-0000-000000000002', 'b2000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000002', 'NRQ-002', 'Bilal',  'Ahmed',  'hr@nrq.example',        '+92 300 5550102', 'HR & Operations Lead',       'ACTIVE', '2021-06-15', null, 'd4000000-0000-0000-0000-000000000001', 'e5000000-0000-0000-0000-000000000004', null),
  ('f6000000-0000-0000-0000-000000000003', 'b2000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000003', 'NRQ-003', 'Sana',   'Malik',  'manager@nrq.example',   '+92 300 5550103', 'Clinical Manager',           'ACTIVE', '2021-09-01', null, 'd4000000-0000-0000-0000-000000000001', 'e5000000-0000-0000-0000-000000000004', null),
  ('f6000000-0000-0000-0000-000000000004', 'b2000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000004', 'NRQ-004', 'Omar',   'Farooq', 'dentist@nrq.example',   '+92 300 5550104', 'Lead Orthodontist',          'ACTIVE', '2022-01-10', null, 'd4000000-0000-0000-0000-000000000001', 'e5000000-0000-0000-0000-000000000002', 'f6000000-0000-0000-0000-000000000003'),
  ('f6000000-0000-0000-0000-000000000005', 'b2000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000005', 'NRQ-005', 'Zainab', 'Raza',   'hygienist@nrq.example', '+92 300 5550105', 'Lead Hygienist',             'ACTIVE', '2022-04-01', null, 'd4000000-0000-0000-0000-000000000001', 'e5000000-0000-0000-0000-000000000003', 'f6000000-0000-0000-0000-000000000003'),
  ('f6000000-0000-0000-0000-000000000006', 'b2000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000006', 'NRQ-006', 'Hamza',  'Tariq',  'reception@nrq.example',  '+92 300 5550106', 'Front Desk Executive',       'ACTIVE', '2023-02-20', null, 'd4000000-0000-0000-0000-000000000001', 'e5000000-0000-0000-0000-000000000004', null),
  ('f6000000-0000-0000-0000-000000000007', 'b2000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000007', 'NRQ-007', 'Areeba', 'Nadeem', 'assistant@nrq.example', '+92 300 5550107', 'Dental Assistant',           'ACTIVE', '2023-08-07', null, 'd4000000-0000-0000-0000-000000000001', 'e5000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000003'),
  -- An employee with no Auth account: identity and employment are separate, and
  -- this row proves an employee record does not depend on a login existing.
  ('f6000000-0000-0000-0000-000000000008', 'b2000000-0000-0000-0000-000000000001', null, 'NRQ-008', 'Usman',  'Baig',   'usman.baig@nrq.example', '+92 300 5550108', 'Associate Dentist',       'ACTIVE', '2024-01-15', null, 'd4000000-0000-0000-0000-000000000002', 'e5000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000003'),
  -- An archived employee. The row survives so attendance, task and performance
  -- history stays intact, which is why employees are never hard-deleted. The
  -- termination date travels with the status, and deleted_at marks the archival.
  ('f6000000-0000-0000-0000-000000000009', 'b2000000-0000-0000-0000-000000000001', null, 'NRQ-009', 'Komal',  'Shah',   'komal.shah@nrq.example', '+92 300 5550109', 'Receptionist',            'TERMINATED', '2022-05-02', '2024-11-30', 'd4000000-0000-0000-0000-000000000001', 'e5000000-0000-0000-0000-000000000004', null)
on conflict (id) do nothing;

-- Department leadership is linked after the employees exist, since
-- manager_employee_id is a foreign key.
update public.departments
set manager_employee_id = 'f6000000-0000-0000-0000-000000000003'
where id = 'e5000000-0000-0000-0000-000000000001';

update public.departments
set manager_employee_id = 'f6000000-0000-0000-0000-000000000004'
where id = 'e5000000-0000-0000-0000-000000000002';

update public.departments
set manager_employee_id = 'f6000000-0000-0000-0000-000000000005'
where id = 'e5000000-0000-0000-0000-000000000003';

-- Archival marker. The employment status and termination date are already set on
-- the row; deleted_at is what hides it from day-to-day views while its attendance,
-- task and performance history stays queryable.
update public.employees
set deleted_at = '2024-11-30T12:00:00+05'
where id = 'f6000000-0000-0000-0000-000000000009';

-- A second tenant, so cross-tenant isolation is visible in local development
-- rather than only in tests.
insert into public.organizations (id, name, slug, timezone, default_currency, status) values
  ('b2000000-0000-0000-0000-000000000002', 'Bright Smiles Dental', 'bright-smiles-dental', 'Asia/Karachi', 'PKR', 'ACTIVE');

insert into public.branches (id, organization_id, name, code, city, country, timezone, is_active) values
  ('d4000000-0000-0000-0000-000000000003', 'b2000000-0000-0000-0000-000000000002', 'Bright Smiles — PECHS', 'KHI-PS', 'Karachi', 'Pakistan', 'Asia/Karachi', true);

insert into public.organization_members (id, organization_id, user_id, role, status) values
  ('c3000000-0000-0000-0000-000000000008', 'b2000000-0000-0000-0000-000000000002', 'a1000000-0000-0000-0000-000000000006', 'ORGANIZATION_ADMIN', 'ACTIVE');

insert into public.employees
  (id, organization_id, employee_number, first_name, last_name, job_title, employment_status, hire_date, branch_id) values
  ('f6000000-0000-0000-0000-000000000010', 'b2000000-0000-0000-0000-000000000002', 'BSD-001', 'Bilal', 'Noor', 'Principal Dentist', 'ACTIVE', '2022-03-01', 'd4000000-0000-0000-0000-000000000003');

-- =============================================================================
-- Employment history
-- =============================================================================
insert into public.employee_employment_history
  (organization_id, employee_id, employment_status, job_title, effective_from, effective_to, event_type, reason, created_by) values
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000003', 'ACTIVE', 'Dentist',                '2021-09-01', '2023-04-01', 'PROMOTION', 'Promoted to Clinical Manager', 'a1000000-0000-0000-0000-000000000002'),
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000003', 'ACTIVE', 'Clinical Manager',       '2023-04-01', null,          'PROMOTION', 'Accepted team leadership',    'a1000000-0000-0000-0000-000000000002'),
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000004', 'ACTIVE', 'Orthodontist',            '2022-01-10', '2024-01-01', 'PROMOTION', 'Recognised for clinical work','a1000000-0000-0000-0000-000000000002'),
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000004', 'ACTIVE', 'Lead Orthodontist',       '2024-01-01', null,          'PROMOTION', 'Lead responsibility',         'a1000000-0000-0000-0000-000000000002'),
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000009', 'ACTIVE', 'Receptionist',            '2022-05-02', '2024-11-30', 'TERMINATION', 'Resigned, relocating abroad',          'a1000000-0000-0000-0000-000000000002'),
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000009', 'TERMINATED', 'Receptionist',          '2024-11-30', null,          'TERMINATION', 'Resigned, relocating abroad',          'a1000000-0000-0000-0000-000000000002');

-- =============================================================================
-- Attendance settings
-- =============================================================================
-- Work hours, grace periods and thresholds are tenant data, never hardcoded, so
-- they live here. Two profiles: a standard clinic day and a half-day Friday.
insert into public.attendance_settings
  (organization_id, branch_id, department_id, work_start_time, work_end_time, working_days,
   grace_period_minutes, late_threshold_minutes, half_day_threshold_minutes, minimum_work_minutes,
   allow_multiple_sessions) values
  ('b2000000-0000-0000-0000-000000000001', 'd4000000-0000-0000-0000-000000000001', null, '09:00', '17:00', '{1,2,3,4,5}', 10, 30, 240, 420, true),
  ('b2000000-0000-0000-0000-000000000001', 'd4000000-0000-0000-0000-000000000001', 'e5000000-0000-0000-0000-000000000001', '10:00', '18:00', '{1,2,3,4,5}', 15, 45, 240, 420, false),
  ('b2000000-0000-0000-0000-000000000001', 'd4000000-0000-0000-0000-000000000001', 'e5000000-0000-0000-0000-000000000002', '10:00', '18:00', '{1,2,3,4,5}', 15, 45, 240, 420, false),
  ('b2000000-0000-0000-0000-000000000001', 'd4000000-0000-0000-0000-000000000001', 'e5000000-0000-0000-0000-000000000003', '09:30', '17:30', '{1,2,3,4,5}', 10, 30, 240, 420, true),
  ('b2000000-0000-0000-0000-000000000001', 'd4000000-0000-0000-0000-000000000001', 'e5000000-0000-0000-0000-000000000004', '09:00', '17:00', '{1,2,3,4,5,6}', 10, 60, 240, 420, true);

-- =============================================================================
-- Attendance: events, then the records derived from them
-- =============================================================================
-- Events are the raw device/API input and records are what the application
-- reads. Both are written by the server in a real deployment, which is why no
-- client-facing INSERT policy exists for either.
insert into public.attendance_events
  (organization_id, employee_id, event_type, event_timestamp, source, created_by, metadata)
select
  e.organization_id, e.id, ev.event_type, ev.ts, ev.source,
  'a1000000-0000-0000-0000-000000000002',
  jsonb_build_object('deviceId', 'front-desk-' || left(e.id::text, 4), 'seeded', true)
from public.employees e
cross join lateral (
  values
    ('CHECK_IN'::public.attendance_event_type,  '2024-03-04 09:05:00+05'::timestamptz, 'BIOMETRIC'::public.attendance_source),
    ('CHECK_OUT'::public.attendance_event_type, '2024-03-04 17:10:00+05'::timestamptz, 'BIOMETRIC'::public.attendance_source)
) as ev(event_type, ts, source)
where e.organization_id = 'b2000000-0000-0000-0000-000000000001'
  and e.deleted_at is null
  and e.employment_status = 'ACTIVE'
  -- NRQ-006 has no punches: the badge reader was offline that morning, which is
  -- exactly why the correction below exists to amend the derived ABSENT record.
  and e.employee_number <> 'NRQ-006';

insert into public.attendance_records
  (organization_id, employee_id, attendance_date, check_in_at, check_out_at,
   worked_minutes, late_minutes, status, created_at)
select
  e.organization_id, e.id, '2024-03-04'::date,
  -- An absent employee has no punches at all. The duration columns are NOT NULL,
  -- so they record 0 minutes worked, which the table's own check constraint
  -- requires for an ABSENT day.
  case when e.employee_number = 'NRQ-006' then null
       else timestamptz '2024-03-04 09:00:00+05' + (late.m * interval '1 minute') end,
  case when e.employee_number = 'NRQ-006' then null
       else timestamptz '2024-03-04 17:10:00+05' end,
  case when e.employee_number = 'NRQ-006' then 0 else 485 - late.m end,
  case when e.employee_number = 'NRQ-006' then 0 else late.m end,
  (case when e.employee_number = 'NRQ-006' then 'ABSENT' else 'PRESENT' end)::public.attendance_status,
  '2024-03-04T18:00:00+05'::timestamptz
from public.employees e
cross join lateral (select case when e.employee_number in ('NRQ-005', 'NRQ-007') then 35 else 5 end as m) late
where e.organization_id = 'b2000000-0000-0000-0000-000000000001'
  and e.deleted_at is null
  and e.employment_status = 'ACTIVE';
-- One correction, so the append-only correction ledger is exercised locally.
insert into public.attendance_corrections
  (organization_id, attendance_record_id, requested_by, original_data, corrected_data, reason, status, approved_by, approved_at)
select
  'b2000000-0000-0000-0000-000000000001', ar.id, 'a1000000-0000-0000-0000-000000000002',
  '{"status":"ABSENT","note":"badge reader offline"}'::jsonb,
  '{"status":"PRESENT","note":"badge reader offline"}'::jsonb,
  'Front desk badge reader was offline for the morning session.',
  'APPROVED', 'a1000000-0000-0000-0000-000000000001', now()
from public.attendance_records ar
join public.employees e on e.id = ar.employee_id
where e.employee_number = 'NRQ-006'
limit 1;

-- =============================================================================
-- Tasks
-- =============================================================================
insert into public.tasks
  (id, organization_id, branch_id, department_id, title, description, status, completed_at, priority,
   frequency, start_date, due_date, requires_approval, created_by, created_by_employee_id) values
  ('11000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000001', 'd4000000-0000-0000-0000-000000000001', 'e5000000-0000-0000-0000-000000000001', 'Sterilise surgery room 2', 'Full autoclave cycle, log batch numbers and confirm indicator strips.', 'IN_PROGRESS', null, 'HIGH', 'DAILY', '2024-03-01', '2024-03-31', true, 'a1000000-0000-0000-0000-000000000003', 'f6000000-0000-0000-0000-000000000003'),
  ('11000000-0000-0000-0000-000000000002', 'b2000000-0000-0000-0000-000000000001', 'd4000000-0000-0000-0000-000000000001', 'e5000000-0000-0000-0000-000000000003', 'Post-operative follow-up calls', 'Call every patient treated in the last 48 hours and record the outcome.', 'NOT_STARTED', null, 'MEDIUM', 'DAILY', '2024-03-01', '2024-03-31', false, 'a1000000-0000-0000-0000-000000000003', 'f6000000-0000-0000-0000-000000000003'),
  ('11000000-0000-0000-0000-000000000003', 'b2000000-0000-0000-0000-000000000001', 'd4000000-0000-0000-0000-000000000001', 'e5000000-0000-0000-0000-000000000002', 'Order orthodontic archwires', 'Reconcile the wire inventory against the current patient list.', 'COMPLETED', '2024-03-03T16:00:00+05', 'MEDIUM', 'WEEKLY', '2024-02-26', '2024-03-03', true, 'a1000000-0000-0000-0000-000000000003', 'f6000000-0000-0000-0000-000000000003'),
  ('11000000-0000-0000-0000-000000000004', 'b2000000-0000-0000-0000-000000000001', 'd4000000-0000-0000-0000-000000000001', 'e5000000-0000-0000-0000-000000000004', 'Reconcile monthly patient billing', 'Match consultation and procedure invoices against the payment register.', 'IN_PROGRESS', null, 'HIGH', 'MONTHLY', '2024-03-01', '2024-03-31', true, 'a1000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000001'),
  ('11000000-0000-0000-0000-000000000005', 'b2000000-0000-0000-0000-000000000001', 'd4000000-0000-0000-0000-000000000001', 'e5000000-0000-0000-0000-000000000001', 'Update patient aftercare leaflets', 'Refresh the post-extraction and post-scaling leaflets with current guidance.', 'NOT_STARTED', null, 'LOW', 'MONTHLY', '2024-03-05', '2024-03-31', false, 'a1000000-0000-0000-0000-000000000003', 'f6000000-0000-0000-0000-000000000003');

insert into public.task_assignments (organization_id, task_id, employee_id, assigned_by, assigned_at) values
  ('b2000000-0000-0000-0000-000000000001', '11000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000007', 'a1000000-0000-0000-0000-000000000003', '2024-03-01T08:00:00+05'),
  ('b2000000-0000-0000-0000-000000000001', '11000000-0000-0000-0000-000000000002', 'f6000000-0000-0000-0000-000000000005', 'a1000000-0000-0000-0000-000000000003', '2024-03-01T08:05:00+05'),
  ('b2000000-0000-0000-0000-000000000001', '11000000-0000-0000-0000-000000000003', 'f6000000-0000-0000-0000-000000000004', 'a1000000-0000-0000-0000-000000000003', '2024-02-26T08:00:00+05'),
  ('b2000000-0000-0000-0000-000000000001', '11000000-0000-0000-0000-000000000004', 'f6000000-0000-0000-0000-000000000002', 'a1000000-0000-0000-0000-000000000001', '2024-03-01T09:00:00+05'),
  ('b2000000-0000-0000-0000-000000000001', '11000000-0000-0000-0000-000000000005', 'f6000000-0000-0000-0000-000000000007', 'a1000000-0000-0000-0000-000000000003', '2024-03-05T08:00:00+05');

insert into public.task_submissions
  (organization_id, task_id, employee_id, submission_note, status, reviewed_by, reviewed_at, review_comment) values
  ('b2000000-0000-0000-0000-000000000001', '11000000-0000-0000-0000-000000000003', 'f6000000-0000-0000-0000-000000000004', 'Ordered 12 sets of archwires; supplier invoice attached.', 'APPROVED', 'a1000000-0000-0000-0000-000000000003', '2024-03-03T15:30:00+05', 'Received and stock levels updated.'),
  ('b2000000-0000-0000-0000-000000000001', '11000000-0000-0000-0000-000000000002', 'f6000000-0000-0000-0000-000000000005', 'Follow-up calls for 11 patients completed, 2 rescheduled.', 'PENDING', null, null, null);

insert into public.task_comments (organization_id, task_id, author_employee_id, author_user_id, content) values
  ('b2000000-0000-0000-0000-000000000001', '11000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000007', 'a1000000-0000-0000-0000-000000000007', 'Autoclave cycle 2 finished. Indicator strips changed and logged.'),
  ('b2000000-0000-0000-0000-000000000001', '11000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000003', 'a1000000-0000-0000-0000-000000000003', 'Please record the batch number on the log sheet as well.'),
  ('b2000000-0000-0000-0000-000000000001', '11000000-0000-0000-0000-000000000003', 'f6000000-0000-0000-0000-000000000004', 'a1000000-0000-0000-0000-000000000004', 'Invoice number NRQ-SUP-4471 for the wire order.');

insert into public.task_activity (organization_id, task_id, activity_type, actor_user_id, metadata) values
  ('b2000000-0000-0000-0000-000000000001', '11000000-0000-0000-0000-000000000001', 'TASK_CREATED', 'a1000000-0000-0000-0000-000000000003', '{"seeded":true}'),
  ('b2000000-0000-0000-0000-000000000001', '11000000-0000-0000-0000-000000000001', 'TASK_ASSIGNED', 'a1000000-0000-0000-0000-000000000003', '{"assigneeCount":1}'),
  ('b2000000-0000-0000-0000-000000000001', '11000000-0000-0000-0000-000000000002', 'TASK_CREATED', 'a1000000-0000-0000-0000-000000000003', '{"seeded":true}'),
  ('b2000000-0000-0000-0000-000000000001', '11000000-0000-0000-0000-000000000003', 'TASK_APPROVED', 'a1000000-0000-0000-0000-000000000003', '{"from":"SUBMITTED","to":"APPROVED"}');

-- =============================================================================
-- Leave
-- =============================================================================
insert into public.leave_types (id, organization_id, code, name, description, is_paid, annual_quota_days, requires_approval, is_active) values
  ('22000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000001', 'AL',  'Annual Leave',      'Paid time off accrued per year.', true, 21, true, true),
  ('22000000-0000-0000-0000-000000000002', 'b2000000-0000-0000-0000-000000000001', 'SL',  'Sick Leave',       'Paid sick leave, medical note after three days.', true, 12, true, true),
  ('22000000-0000-0000-0000-000000000003', 'b2000000-0000-0000-0000-000000000001', 'UPL', 'Unpaid Leave',     'Leave without pay, approved case by case.', false, null, true, true),
  ('22000000-0000-0000-0000-000000000004', 'b2000000-0000-0000-0000-000000000001', 'ML',  'Maternity Leave',  'Statutory maternity leave.', true, 180, true, true);

insert into public.leave_requests
  (organization_id, employee_id, leave_type_id, start_date, end_date, reason, status, requested_at, reviewed_by, reviewed_at, review_comment) values
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000005', '22000000-0000-0000-0000-000000000001', '2024-04-01', '2024-04-05', 'Family visit out of town.', 'APPROVED', '2024-02-20T10:00:00+05', 'a1000000-0000-0000-0000-000000000003', '2024-02-21T09:00:00+05', 'Cover arranged with Areeba.'),
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000007', '22000000-0000-0000-0000-000000000001', '2024-04-08', '2024-04-09', 'Personal commitment.', 'PENDING', '2024-03-01T14:20:00+05', null, null, null),
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000006', '22000000-0000-0000-0000-000000000003', '2024-03-18', '2024-03-19', 'Errand that could not be rescheduled.', 'REJECTED', '2024-03-10T11:00:00+05', 'a1000000-0000-0000-0000-000000000003', '2024-03-11T09:00:00+05', 'Clinic cover is already below the safe ratio on those days.');

-- =============================================================================
-- Compensation and progression
-- =============================================================================
insert into public.salary_records
  (organization_id, employee_id, salary_amount, currency, effective_from, effective_to, reason, created_by) values
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000001', 350000, 'PKR', '2024-01-01', null, 'Annual review', 'a1000000-0000-0000-0000-000000000002'),
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000002', 195000, 'PKR', '2024-01-01', null, 'Annual review', 'a1000000-0000-0000-0000-000000000002'),
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000003', 275000, 'PKR', '2024-01-01', null, 'Annual review', 'a1000000-0000-0000-0000-000000000002'),
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000004', 240000, 'PKR', '2024-01-01', null, 'Promotion adjustment', 'a1000000-0000-0000-0000-000000000002'),
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000005', 165000, 'PKR', '2024-01-01', null, 'Annual review', 'a1000000-0000-0000-0000-000000000002'),
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000006', 95000, 'PKR', '2024-01-01', null, 'Annual review', 'a1000000-0000-0000-0000-000000000002'),
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000007', 85000, 'PKR', '2024-01-01', null, 'Annual review', 'a1000000-0000-0000-0000-000000000002'),
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000008', 130000, 'PKR', '2024-01-15', null, 'Joining salary', 'a1000000-0000-0000-0000-000000000002');

insert into public.promotions
  (organization_id, employee_id, previous_title, new_title, previous_department_id, new_department_id, effective_date, reason, created_by) values
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000004', 'Orthodontist', 'Lead Orthodontist', 'e5000000-0000-0000-0000-000000000001', 'e5000000-0000-0000-0000-000000000002', '2024-01-01', 'Recognised for clinical leadership.', 'a1000000-0000-0000-0000-000000000002'),
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000003', 'Dentist', 'Clinical Manager', 'e5000000-0000-0000-0000-000000000001', 'e5000000-0000-0000-0000-000000000004', '2023-04-01', 'Accepted team leadership.', 'a1000000-0000-0000-0000-000000000002');

-- =============================================================================
-- Performance
-- =============================================================================
insert into public.kpis (id, organization_id, name, description, unit, measurement_type, target_value, is_active, created_by) values
  ('33000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000001', 'Patient satisfaction score', 'Mean post-visit satisfaction from the quarterly survey.', 'score out of 5', 'NUMERIC', 4.5, true, 'a1000000-0000-0000-0000-000000000002'),
  ('33000000-0000-0000-0000-000000000002', 'b2000000-0000-0000-0000-000000000001', 'Attendance rate',        'Present working days over scheduled working days.', '%', 'PERCENTAGE', 95, true, 'a1000000-0000-0000-0000-000000000002'),
  ('33000000-0000-0000-0000-000000000003', 'b2000000-0000-0000-0000-000000000001', 'Sterilisation compliance','Audited sterilisation cycles completed as logged.', '%', 'PERCENTAGE', 100, true, 'a1000000-0000-0000-0000-000000000002'),
  ('33000000-0000-0000-0000-000000000004', 'b2000000-0000-0000-0000-000000000001', 'Training hours completed', 'Verified continuing development hours per quarter.', 'hours', 'NUMERIC', 20, true, 'a1000000-0000-0000-0000-000000000002');

insert into public.goals (organization_id, employee_id, title, description, start_date, end_date, status, progress_percentage, created_by) values
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000004', 'Reduce orthodontic chair idle time', 'Bring average idle time per chair below 20 minutes by the end of Q1.', '2024-01-01', '2024-03-31', 'ON_TRACK', 65, 'a1000000-0000-0000-0000-000000000003'),
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000004', 'Complete aligner case audit', 'Review every active aligner case and document the retention plan.', '2024-01-01', '2024-02-29', 'COMPLETED', 100, 'a1000000-0000-0000-0000-000000000003'),
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000005', 'Lift hygiene follow-up completion', 'Contact 90% of scale-and-polish patients within the recommended window.', '2024-01-01', '2024-03-31', 'ON_TRACK', 80, 'a1000000-0000-0000-0000-000000000003');

insert into public.employee_kpis
  (organization_id, employee_id, kpi_id, period_start, period_end, actual_value, progress_percentage) values
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000004', '33000000-0000-0000-0000-000000000003', '2024-01-01', '2024-03-31', 98, 98),
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000005', '33000000-0000-0000-0000-000000000002', '2024-01-01', '2024-03-31', 97, 97),
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000007', '33000000-0000-0000-0000-000000000003', '2024-01-01', '2024-03-31', 92, 92);

insert into public.feedback
  (organization_id, employee_id, author_employee_id, feedback_type, content, visibility) values
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000004', 'f6000000-0000-0000-0000-000000000003', 'MANAGER', 'Consistently the calmest person in a full clinic. Patients mention it.', 'MANAGERS'),
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000005', 'f6000000-0000-0000-0000-000000000003', 'MANAGER', 'Follow-up call lists are completed reliably, including the difficult conversations.', 'MANAGERS'),
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000002', 'PRAISE', 'Payroll reconciliation improved noticeably this quarter.', 'HR_ONLY');

insert into public.performance_reviews
  (organization_id, employee_id, reviewer_employee_id, period_start, period_end, status, summary, strengths, areas_for_improvement, submitted_at, finalized_at) values
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000004', 'f6000000-0000-0000-0000-000000000003', '2024-01-01', '2024-03-31', 'FINALIZED', 'Strong quarter clinically, with clear growth in team leadership.', 'Patient rapport, clinical judgement under pressure, thorough documentation.', 'Delegating chair scheduling more often.', '2024-03-25T12:00:00+05', '2024-03-28T10:00:00+05'),
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000005', 'f6000000-0000-0000-0000-000000000003', '2024-01-01', '2024-03-31', 'DRAFT', 'Dependable and patient, with room to own scheduling decisions.', 'Reliability, patient communication.', 'Assertiveness in declining double bookings.', null, null);

-- =============================================================================
-- Development records
-- =============================================================================
insert into public.training_records
  (organization_id, employee_id, title, provider, start_date, end_date, completion_status, score) values
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000004', 'Clear Aligner Therapy — Advanced', 'Pakistan Orthodontic Society', '2024-01-15', '2024-01-17', 'COMPLETED', 92),
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000005', 'Infection Control Refresher', 'NRQ Dental Clinic', '2024-02-05', '2024-02-05', 'COMPLETED', 88);

insert into public.certifications
  (organization_id, employee_id, name, issuing_body, credential_id, issued_on, expires_on) values
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000004', 'Registered Orthodontist', 'Pakistan Dental Council', 'PDC-OR-2019-4471', '2019-06-12', '2026-06-11'),
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000004', 'Clear Aligner Certification', 'Straumann', 'ST-AL-2231', '2023-11-02', null),
  ('b2000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000002', 'First Aid at Work', 'Pakistan Red Crescent', 'FRC-FA-8842', '2023-04-18', '2026-04-17');

-- =============================================================================
-- Notifications and preferences
-- =============================================================================
insert into public.notifications
  (organization_id, recipient_user_id, notification_type, title, body, status, action_url, created_at) values
  ('b2000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000005', 'LEAVE_APPROVED', 'Your leave request was approved', 'Annual leave, 1 to 5 April.', 'DELIVERED', '/leave', now() - interval '2 days'),
  ('b2000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000005', 'LEAVE_REQUESTED', 'New leave request to review', 'Areeba Nadeem requested 8 to 9 April.', 'DELIVERED', '/leave/review', now() - interval '1 day'),
  ('b2000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000007', 'TASK_DUE', 'Sterilise surgery room 2 is due today', 'Daily task, due 5:00 PM.', 'DELIVERED', '/tasks/11000000-0000-0000-0000-000000000001', now() - interval '6 hours'),
  ('b2000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000007', 'ATTENDANCE_REMINDER', 'Remember to check in', 'You have not checked in yet.', 'DELIVERED', '/attendance', now() - interval '2 hours'),
  ('b2000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000006', 'LEAVE_REJECTED', 'Your leave request was not approved', 'Clinic cover is already below the safe ratio.', 'DELIVERED', '/leave', now() - interval '3 days');

insert into public.notification_preferences
  (organization_id, user_id, notification_type, in_app_enabled, email_enabled) values
  ('b2000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000007', 'ATTENDANCE_REMINDER', true, false),
  ('b2000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000005', 'LEAVE_REQUESTED', true, true),
  ('b2000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000005', 'LEAVE_APPROVED', true, true);

-- =============================================================================
-- Audit trail
-- =============================================================================
-- Written the way the application writes it: actor, role, action, entity and
-- metadata, with no UPDATE or DELETE available to anyone.
insert into public.audit_logs
  (organization_id, actor_user_id, actor_role, action, entity_type, entity_id, metadata, created_at) values
  ('b2000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000002', 'HR_ADMIN', 'EMPLOYEE_CREATED', 'employees', 'f6000000-0000-0000-0000-000000000008', '{"employeeNumber":"NRQ-008"}'::jsonb, '2024-01-15T09:00:00+05'),
  ('b2000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000002', 'HR_ADMIN', 'SALARY_UPDATED', 'salary_records', null, '{"employeeId":"f6000000-0000-0000-0000-000000000004","reason":"Promotion adjustment"}'::jsonb, '2024-01-02T10:15:00+05'),
  ('b2000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000002', 'HR_ADMIN', 'ROLE_CHANGED', 'organization_members', 'c3000000-0000-0000-0000-000000000004', '{"from":"EMPLOYEE","to":"MANAGER"}'::jsonb, '2023-11-20T11:30:00+05'),
  ('b2000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000002', 'HR_ADMIN', 'EMPLOYEE_ARCHIVED', 'employees', 'f6000000-0000-0000-0000-000000000009', '{"reason":"Resignation","effective":"2024-11-30"}'::jsonb, '2024-11-30T12:00:00+05');

commit;
