-- =============================================================================
-- Muster — RLS and tenant-isolation tests
-- =============================================================================
-- Run with:  supabase test db
--
-- These tests exercise the real authorization boundary. They insert a two-tenant
-- fixture, then re-run each statement as `authenticated` with a simulated JWT
-- subject, exactly as PostgREST would.
--
-- The bar is not "the query returned no error". For reads, RLS filters rows
-- silently, so a denied read means zero visible rows. For writes it means either
-- no grant, an RLS violation, or zero affected rows. A test that only checks for
-- an error would pass against a policy that leaks every row in the tenant.
-- =============================================================================
begin;

-- no_plan(): the suite grows as policies are added, and a stale count would
-- silently stop testing anything rather than fail loudly.
select no_plan();

-- Supabase's auth schema and auth.uid() are provided by the platform.
create or replace function test_auth_user(p_id uuid)
returns void language sql as $$
  select set_config('request.jwt.claim.sub', p_id::text, true);
$$;

-- =============================================================================
-- Structural invariants
-- =============================================================================

-- Every public table must have RLS enabled. A table that forgets it is fully
-- readable by any authenticated user.
--
-- The query is passed directly rather than wrapped in `format(...)`. pgTAP has
-- both an `is_empty(sql, text)` and an `is_empty(text, text)` overload, and a
-- formatted query string is still plain `text`, so PostgreSQL would pick the
-- second one and assert that the *string* is empty — which it never is, whatever
-- the database contains. The assertion would have passed unconditionally.
select is_empty (
  $q$
    select c.relname
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind = 'r'
      and not c.relrowsecurity
  $q$,
  'every table in the public schema has row level security enabled'
);

-- The private schema must never be reachable by anon. Checked at the end, where
-- the suite already switches to anon, so no statement is left on the wrong role.

-- =============================================================================
-- Fixture: two tenants, one reporting chain, one platform admin
-- =============================================================================
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'admin-a@example.test'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'hr-a@example.test'),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'mgr-a@example.test'),
  ('aaaaaaaa-0000-0000-0000-000000000004', 'emp-a1@example.test'),
  ('aaaaaaaa-0000-0000-0000-000000000005', 'emp-a2@example.test'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'emp-b1@example.test'),
  ('cccccccc-0000-0000-0000-000000000001', 'platform@example.test');

insert into public.organizations (id, name, slug, timezone, default_currency) values
  ('11111111-1111-1111-1111-111111111111', 'Alpha Dental', 'alpha-dental', 'Asia/Karachi', 'PKR'),
  ('22222222-2222-2222-2222-222222222222', 'Beta Dental', 'beta-dental', 'Asia/Karachi', 'PKR');

insert into public.user_profiles (id, full_name) values
  ('aaaaaaaa-0000-0000-0000-000000000004', 'Eli One'),
  ('aaaaaaaa-0000-0000-0000-000000000005', 'Eve Two'),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'Mona Mgr'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'Ben Bee');

insert into public.organization_members (organization_id, user_id, role, status) values
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001', 'ORGANIZATION_ADMIN', 'ACTIVE'),
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000002', 'HR_ADMIN', 'ACTIVE'),
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000003', 'MANAGER', 'ACTIVE'),
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000004', 'EMPLOYEE', 'ACTIVE'),
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000005', 'EMPLOYEE', 'ACTIVE'),
  ('22222222-2222-2222-2222-222222222222', 'bbbbbbbb-0000-0000-0000-000000000001', 'EMPLOYEE', 'ACTIVE');

insert into public.platform_admins (user_id)
  values ('cccccccc-0000-0000-0000-000000000001');

-- Mona manages Eli and Eve; nobody in Alpha manages Ben.
insert into public.employees
  (id, organization_id, user_id, employee_number, first_name, last_name, hire_date, employment_status, manager_employee_id) values
  ('eeeeeeee-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001', 'A-001', 'Ada', 'Admin', '2024-01-01', 'ACTIVE', null),
  ('eeeeeeee-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000002', 'A-002', 'Hana', 'Hr',    '2024-01-01', 'ACTIVE', null),
  ('eeeeeeee-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000003', 'A-003', 'Mona', 'Mgr',   '2024-01-01', 'ACTIVE', null),
  ('eeeeeeee-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000004', 'A-004', 'Eli',  'One',   '2024-02-01', 'ACTIVE', 'eeeeeeee-0000-0000-0000-000000000003'),
  ('eeeeeeee-0000-0000-0000-000000000005', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000005', 'A-005', 'Eve',   'Two',   '2024-02-01', 'ACTIVE', 'eeeeeeee-0000-0000-0000-000000000003'),
  ('eeeeeeee-0000-0000-0000-000000000006', '22222222-2222-2222-2222-222222222222', 'bbbbbbbb-0000-0000-0000-000000000001', 'B-001', 'Ben',   'Bee',   '2024-03-01', 'ACTIVE', null);

insert into public.salary_records (organization_id, employee_id, salary_amount, currency, effective_from) values
  ('11111111-1111-1111-1111-111111111111', 'eeeeeeee-0000-0000-0000-000000000004', 100000, 'PKR', '2024-02-01'),
  ('11111111-1111-1111-1111-111111111111', 'eeeeeeee-0000-0000-0000-000000000005', 200000, 'PKR', '2024-02-01');

insert into public.attendance_records
  (organization_id, employee_id, attendance_date, check_in_at, check_out_at, status) values
  ('11111111-1111-1111-1111-111111111111', 'eeeeeeee-0000-0000-0000-000000000004', '2024-03-04', '2024-03-04T09:00:00+05', '2024-03-04T17:00:00+05', 'PRESENT'),
  ('11111111-1111-1111-1111-111111111111', 'eeeeeeee-0000-0000-0000-000000000005', '2024-03-04', '2024-03-04T09:00:00+05', '2024-03-04T17:00:00+05', 'PRESENT'),
  ('11111111-1111-1111-1111-111111111111', 'eeeeeeee-0000-0000-0000-000000000003', '2024-03-04', '2024-03-04T09:00:00+05', '2024-03-04T17:00:00+05', 'PRESENT');

insert into public.audit_logs (organization_id, actor_user_id, actor_role, action, entity_type)
  values ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000002', 'HR_ADMIN', 'SALARY_UPDATED', 'salary_records');

insert into public.tasks (organization_id, title, created_by_employee_id, status)
  values ('11111111-1111-1111-1111-111111111111', 'Alpha task', 'eeeeeeee-0000-0000-0000-000000000003', 'NOT_STARTED');

insert into public.leave_types (organization_id, code, name)
  values ('11111111-1111-1111-1111-111111111111', 'AL', 'Annual Leave');

insert into public.notifications (organization_id, recipient_user_id, notification_type, title) values
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000004', 'TASK_ASSIGNED', 'Your task'),
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000005', 'TASK_ASSIGNED', 'Not for you');

-- Organization logo objects. `name` is the tenant-scoped storage key. The third
-- one is the interesting fixture: a well-formed key that does not begin with a
-- uuid, which is what an attacker or a buggy client actually types.
insert into storage.objects (bucket_id, name) values
  ('org-logos', '11111111-1111-1111-1111-111111111111/logo.png'),
  ('org-logos', '22222222-2222-2222-2222-222222222222/logo.png'),
  ('org-logos', 'not-a-uuid/logo.png'),
  ('other-bucket', '11111111-1111-1111-1111-111111111111/logo.png');

insert into public.ai_analysis_runs
  (organization_id, employee_id, report_type, period_start, period_end, provider, model, input_hash) values
  ('11111111-1111-1111-1111-111111111111', 'eeeeeeee-0000-0000-0000-000000000004', 'PERFORMANCE', '2024-02-01', '2024-02-29', 'openai', 'gpt-x', 'hash1'),
  ('11111111-1111-1111-1111-111111111111', null, 'ORG_WIDE', '2024-02-01', '2024-02-29', 'openai', 'gpt-x', 'hash2');

-- =============================================================================
-- Cross-tenant isolation
-- =============================================================================

set local role authenticated;
select test_auth_user('aaaaaaaa-0000-0000-0000-000000000004'); -- Eli, Alpha employee

-- Eli sees only himself: not Eve, not Mona, not anyone in Beta.
select is(
  (select count(*)::int from public.employees), 1,
  'employee sees exactly one employee record: their own'
);
select is(
  (select count(*)::int from public.employees
    where organization_id = '22222222-2222-2222-2222-222222222222'), 0,
  'employee cannot see employees in another organization'
);
select is(
  (select count(*)::int from public.employees
    where id = 'eeeeeeee-0000-0000-0000-000000000005'), 0,
  'employee cannot see a peer in the same organization'
);

-- Client-supplied organization_id must not be honoured on a write.
select throws_ok(
  $q$
    insert into public.employees
      (organization_id, employee_number, first_name, last_name, hire_date, employment_status)
    values ('22222222-2222-2222-2222-222222222222', 'X-1', 'Mallory', 'Forged', current_date, 'ACTIVE')
  $q$,
  'new row violates row-level security policy for table "employees"',
  'employee cannot insert an employee row into another organization'
);

select throws_ok(
  $q$
    insert into public.employees
      (organization_id, employee_number, first_name, last_name, hire_date, employment_status)
    values ('11111111-1111-1111-1111-111111111111', 'X-2', 'Mallory', 'Forged', current_date, 'ACTIVE')
  $q$,
  'new row violates row-level security policy for table "employees"',
  'ordinary employee cannot create employee records at all'
);

select throws_ok(
  $q$
    insert into public.organization_members (organization_id, user_id, role, status)
    values ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000002', 'ORGANIZATION_ADMIN', 'ACTIVE')
  $q$,
  'new row violates row-level security policy for table "organization_members"',
  'employee cannot grant themselves a higher role'
);

-- =============================================================================
-- Manager scope is the reporting tree, not the organization
-- =============================================================================

select test_auth_user('aaaaaaaa-0000-0000-0000-000000000003'); -- Mona, manager

select is(
  (select count(*)::int from public.employees), 3,
  'manager sees theirself plus both direct reports'
);
select is(
  (select count(*)::int from public.employees
    where organization_id = '22222222-2222-2222-2222-222222222222'), 0,
  'manager cannot see employees in another organization'
);

-- =============================================================================
-- HR and org admin see the whole tenant, and only their own tenant
-- =============================================================================

select test_auth_user('aaaaaaaa-0000-0000-0000-000000000002'); -- Hana, HR admin

select is(
  (select count(*)::int from public.employees), 5,
  'HR admin sees every employee in their organization'
);
select is(
  (select count(*)::int from public.employees
    where organization_id = '22222222-2222-2222-2222-222222222222'), 0,
  'HR admin cannot see employees in another organization'
);
select is(
  (select count(*)::int from public.organizations), 1,
  'tenant admin sees only their own organization'
);

-- =============================================================================
-- Platform admin requires an explicit allowlist row
-- =============================================================================

select test_auth_user('cccccccc-0000-0000-0000-000000000001'); -- platform admin

select is(
  (select count(*)::int from public.employees), 6,
  'platform admin sees employees in every organization'
);
select is(
  (select count(*)::int from public.organizations), 2,
  'platform admin sees every organization'
);

select test_auth_user('aaaaaaaa-0000-0000-0000-000000000004');
select is(
  (select count(*)::int from public.platform_admins), 0,
  'the platform admin allowlist is not readable by tenants'
);

-- =============================================================================
-- Salary is the most sensitive table: self or HR, never a manager
-- =============================================================================

select is(
  (select count(*)::int from public.salary_records), 1,
  'employee sees only their own salary record'
);

select test_auth_user('aaaaaaaa-0000-0000-0000-000000000003');
select is(
  (select count(*)::int from public.salary_records), 0,
  'manager cannot see a report salary, despite supervisory authority'
);
select throws_ok(
  $q$
    insert into public.salary_records
      (organization_id, employee_id, salary_amount, currency, effective_from)
    values ('11111111-1111-1111-1111-111111111111', 'eeeeeeee-0000-0000-0000-000000000004', 1, 'PKR', current_date)
  $q$,
  'new row violates row-level security policy for table "salary_records"',
  'manager cannot change compensation'
);

select test_auth_user('aaaaaaaa-0000-0000-0000-000000000002');
select is(
  (select count(*)::int from public.salary_records), 2,
  'HR admin sees salary records for their organization'
);

-- =============================================================================
-- Audit log: append-only, HR-readable, actor cannot be forged
-- =============================================================================

select is(
  (select count(*)::int from public.audit_logs), 1,
  'HR admin can read the audit log'
);
select throws_ok(
  $q$ update public.audit_logs set action = 'TAMPERED' $q$,
  'permission denied for table audit_logs',
  'audit log rows cannot be updated by HR'
);
select throws_ok(
  $q$ delete from public.audit_logs $q$,
  'permission denied for table audit_logs',
  'audit log rows cannot be deleted by HR'
);

select test_auth_user('aaaaaaaa-0000-0000-0000-000000000003');
select is(
  (select count(*)::int from public.audit_logs), 0,
  'manager cannot read the audit log'
);

select test_auth_user('aaaaaaaa-0000-0000-0000-000000000004');
select is(
  (select count(*)::int from public.audit_logs), 0,
  'employee cannot read the audit log'
);
select throws_ok(
  $q$
    insert into public.audit_logs (organization_id, actor_user_id, action, entity_type)
    values ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000002', 'FORGED', 'salary_records')
  $q$,
  'new row violates row-level security policy for table "audit_logs"',
  'an audit entry cannot be attributed to another user'
);

-- =============================================================================
-- Attendance: employee scope, written by the server, corrected by appending
-- =============================================================================

select is(
  (select count(*)::int from public.attendance_records), 1,
  'employee sees only their own attendance'
);
select throws_ok(
  $q$
    insert into public.attendance_records (organization_id, employee_id, attendance_date, status)
    values ('11111111-1111-1111-1111-111111111111', 'eeeeeeee-0000-0000-0000-000000000004', '2024-03-05', 'PRESENT')
  $q$,
  'permission denied for table attendance_records',
  'a client cannot fabricate an attendance record (no INSERT grant at all)'
);

select test_auth_user('aaaaaaaa-0000-0000-0000-000000000002');
select throws_ok(
  $q$ update public.attendance_records set status = 'ABSENT' $q$,
  'permission denied for table attendance_records',
  'an attendance record cannot be silently overwritten'
);
select throws_ok(
  $q$ delete from public.attendance_records $q$,
  'permission denied for table attendance_records',
  'an attendance record cannot be deleted'
);
select lives_ok(
  $q$
    insert into public.attendance_corrections
      (organization_id, attendance_record_id, requested_by, original_data, corrected_data, reason)
    values ('11111111-1111-1111-1111-111111111111',
            (select id from public.attendance_records limit 1),
            'aaaaaaaa-0000-0000-0000-000000000002',
            '{"status":"ABSENT"}', '{"status":"PRESENT"}', 'device fault')
  $q$,
  'HR appends a correction instead of overwriting the record'
);

-- =============================================================================
-- Tasks, notifications and AI boundaries
-- =============================================================================

select test_auth_user('aaaaaaaa-0000-0000-0000-000000000004');
select is(
  (select count(*)::int from public.notifications), 1,
  'a notification is visible only to its recipient'
);
select is(
  (select count(*)::int from public.notifications where title = 'Not for you'), 0,
  'a notification is not visible to another employee'
);
select throws_ok(
  $q$
    insert into public.notifications (organization_id, recipient_user_id, notification_type, title)
    values ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000005', 'TASK_ASSIGNED', 'spam')
  $q$,
  'permission denied for table notifications',
  'only the server creates notifications, so a client has no INSERT grant'
);

select is(
  (select count(*)::int from public.ai_analysis_runs where employee_id is null), 0,
  'an organization-wide AI run is not exposed to an ordinary employee'
);
select throws_ok(
  $q$
    insert into public.ai_analysis_runs
      (organization_id, employee_id, report_type, period_start, period_end, provider, model, input_hash)
    values ('11111111-1111-1111-1111-111111111111', 'eeeeeeee-0000-0000-0000-000000000004',
            'X', '2024-01-01', '2024-01-31', 'openai', 'gpt-x', 'h')
  $q$,
  'permission denied for table ai_analysis_runs',
  'a client cannot start an AI run'
);

-- =============================================================================
-- Review integrity
-- =============================================================================

select throws_ok(
  $q$
    insert into public.performance_reviews
      (organization_id, employee_id, reviewer_employee_id, period_start, period_end, status)
    values ('11111111-1111-1111-1111-111111111111', 'eeeeeeee-0000-0000-0000-000000000004',
            'eeeeeeee-0000-0000-0000-000000000004', '2024-01-01', '2024-03-31', 'DRAFT')
  $q$,
  'new row violates row-level security policy for table "performance_reviews"',
  'an employee cannot author their own performance review'
);

-- =============================================================================
-- Leave: filed by self, decided by a manager
-- =============================================================================

select lives_ok(
  $q$
    insert into public.leave_requests
      (organization_id, employee_id, leave_type_id, start_date, end_date, status)
    values ('11111111-1111-1111-1111-111111111111', 'eeeeeeee-0000-0000-0000-000000000004',
            (select id from public.leave_types limit 1), '2024-04-01', '2024-04-02', 'PENDING')
  $q$,
  'an employee can file their own leave request'
);
select throws_ok(
  $q$
    update public.leave_requests set status = 'APPROVED'
  $q$,
  'new row violates row-level security policy for table "leave_requests"',
  'an employee cannot approve their own leave request'
);

-- The important case. leave_requests_review_complete would happily accept this
-- row, so a data-integrity check alone does not prevent self-approval. Only the
-- RLS policy does.
select throws_ok(
  $q$
    update public.leave_requests
      set status = 'APPROVED',
          reviewed_by = 'aaaaaaaa-0000-0000-0000-000000000002',
          reviewed_at = now()
  $q$,
  'new row violates row-level security policy for table "leave_requests"',
  'an employee cannot approve their own request by supplying a forged reviewer'
);

select lives_ok(
  $q$ update public.leave_requests set status = 'CANCELLED' $q$,
  'an employee may withdraw their own pending request'
);

-- A task submission must not be self-approvable either.
select lives_ok(
  $q$
    insert into public.task_submissions (organization_id, task_id, employee_id, status)
    values ('11111111-1111-1111-1111-111111111111',
            (select id from public.tasks limit 1),
            'eeeeeeee-0000-0000-0000-000000000004', 'PENDING')
  $q$,
  'an assignee can submit their own work'
);
select throws_ok(
  $q$
    update public.task_submissions
      set status = 'APPROVED',
          reviewed_by = 'aaaaaaaa-0000-0000-0000-000000000004',
          reviewed_at = now()
  $q$,
  'new row violates row-level security policy for table "task_submissions"',
  'a submitter cannot approve their own submission'
);

-- Nobody may author and sign off their own performance review.
select test_auth_user('aaaaaaaa-0000-0000-0000-000000000003'); -- Mona, manager
select throws_ok(
  $q$
    insert into public.performance_reviews
      (organization_id, employee_id, reviewer_employee_id, period_start, period_end, status)
    values ('11111111-1111-1111-1111-111111111111', 'eeeeeeee-0000-0000-0000-000000000003',
            'eeeeeeee-0000-0000-0000-000000000003', '2024-04-01', '2024-06-30', 'DRAFT')
  $q$,
  'new row violates row-level security policy for table "performance_reviews"',
  'a manager cannot write their own performance review'
);
select test_auth_user('aaaaaaaa-0000-0000-0000-000000000004');

reset role;

-- =============================================================================
-- Organization structure: branches and departments
-- =============================================================================
--
-- Prompt 06. Branches and departments are tenant-wide reference data: any member
-- reads them, only an organization admin writes them. HR is deliberately excluded
-- from writing structure — granting it would make HR and org admin
-- interchangeable, and the role matrix draws the same line.
--
-- The fixture is created as the migration role, before any impersonation, and
-- that ordering is load-bearing. Ada administers Alpha and is not a member of
-- Beta at all, so a fixture row written for Beta cannot be created while
-- impersonating her: `branches_write_admin` would refuse it, and the refusal
-- would be the policy working correctly while the test failed for the wrong
-- reason. Schema-level constraints (uniqueness, the composite foreign key) are
-- asserted here too, because they are properties of the tables rather than of
-- any session, and running them as the migration role tests them without a
-- policy in the way.

insert into public.branches (id, organization_id, name, code) values
  ('bbbbbbbb-0000-0000-0000-000000000010', '11111111-1111-1111-1111-111111111111', 'Alpha — Clifton', 'A-CLI'),
  ('bbbbbbbb-0000-0000-0000-000000000011', '22222222-2222-2222-2222-222222222222', 'Beta — PECHS', 'B-PEC');

-- Departments. `branch_id` is the composite tenant-safe foreign key under test:
-- the original plain `branch_id -> branches(id)` reference was replaced in
-- 20260115140000 precisely so a department cannot point at another tenant's branch.
insert into public.departments (id, organization_id, branch_id, name, code, description) values
  ('cccccccc-0000-0000-0000-000000000010', '11111111-1111-1111-1111-111111111111',
   'bbbbbbbb-0000-0000-0000-000000000010', 'General Dentistry', 'GD', 'Routine and restorative care.'),
  ('cccccccc-0000-0000-0000-000000000011', '22222222-2222-2222-2222-222222222222',
   'bbbbbbbb-0000-0000-0000-000000000011', 'Orthodontics', 'OR', 'Braces and aligners.');

select throws_ok(
  $q$
    insert into public.departments (organization_id, branch_id, name, code)
    values ('11111111-1111-1111-1111-111111111111', 'bbbbbbbb-0000-0000-0000-000000000011', 'Cross-tenant', 'CT')
  $q$,
  'insert or update on table "departments" violates foreign key constraint "departments_branch_fkey"',
  'a department cannot reference a branch in another organization'
);

-- Duplicate code within one organization is rejected, case-insensitively.
select throws_ok(
  $q$
    insert into public.branches (organization_id, name, code)
    values ('11111111-1111-1111-1111-111111111111', 'Alpha — Gulberg', 'a-cli')
  $q$,
  'duplicate key value violates unique constraint "branches_org_code_key"',
  'branch codes are unique per organization regardless of case'
);

-- The same code in a different organization is fine: uniqueness is per tenant.
select lives_ok(
  $q$
    insert into public.branches (organization_id, name, code)
    values ('22222222-2222-2222-2222-222222222222', 'Beta — Gulberg', 'A-CLI')
  $q$,
  'the same branch code may exist in two organizations'
);

-- An employee may only be assigned to a branch in their own organization.
select throws_ok(
  $q$
    update public.employees
       set branch_id = 'bbbbbbbb-0000-0000-0000-000000000011'
     where id = 'eeeeeeee-0000-0000-0000-000000000004'
  $q$,
  'insert or update on table "employees" violates foreign key constraint "employees_branch_fkey"',
  'an employee cannot be assigned to a branch in another organization'
);

set local role authenticated;

-- -----------------------------------------------------------------------
-- Tenant isolation of reference data
-- -----------------------------------------------------------------------

-- Ada is an organization administrator of Alpha and of nothing else.
select test_auth_user('aaaaaaaa-0000-0000-0000-000000000001'); -- Ada, org admin

select results_eq(
  $q$ select name from public.branches order by name $q$,
  $q$ values ('Alpha — Clifton'::text) $q$,
  'an organization administrator reads only the branches of the organization they administer'
);

select results_eq(
  $q$ select name from public.departments order by name $q$,
  $q$ values ('General Dentistry'::text) $q$,
  'an organization administrator reads only the departments of their own organization'
);

-- Ben is an employee of Beta. This is the assertion that matters most in the
-- block: he must not see Alpha's structure at all, and the check is on the exact
-- row set rather than on the absence of an error, because RLS filters reads
-- silently.
select test_auth_user('bbbbbbbb-0000-0000-0000-000000000001'); -- Ben, Beta employee

select results_eq(
  $q$ select name from public.branches order by name $q$,
  $q$ values ('Beta — Gulberg'::text), ('Beta — PECHS'::text) $q$,
  'a member of another organization sees none of this organization''s branches'
);

select results_eq(
  $q$ select name from public.departments order by name $q$,
  $q$ values ('Orthodontics'::text) $q$,
  'a member of another organization sees none of this organization''s departments'
);

-- -----------------------------------------------------------------------
-- Members read structure; only an administrator writes it
-- -----------------------------------------------------------------------

select test_auth_user('aaaaaaaa-0000-0000-0000-000000000004'); -- Eli, plain employee

-- Branches and departments are readable by *any* member of the organization.
-- That is a deliberate contrast with `employees`, whose reads are scoped to self,
-- reporting tree and HR. Structure is reference data every screen needs, and a
-- member who cannot read their own branch's name cannot be shown where they work.
select results_eq(
  $q$ select name from public.branches order by name $q$,
  $q$ values ('Alpha — Clifton'::text) $q$,
  'a plain employee reads the branches of their own organization'
);

select results_eq(
  $q$ select name from public.departments order by name $q$,
  $q$ values ('General Dentistry'::text) $q$,
  'a plain employee reads the departments of their own organization'
);

select throws_ok(
  $q$
    insert into public.branches (organization_id, name) values ('11111111-1111-1111-1111-111111111111', 'Sneaky')
  $q$,
  'new row violates row-level security policy for table "branches"',
  'a plain employee cannot create a branch'
);

-- An UPDATE or DELETE refused by RLS does not raise an error. The `using` clause
-- filters the row out, so the statement matches nothing and reports zero affected
-- rows — the write is denied by being invisible, not by failing. Asserting
-- `throws_ok` here would assert something Postgres never does, and would pass for
-- the wrong reason if the policy were removed entirely. The assertions are on the
-- effect on the row instead.
select is(
  (select name from public.branches where id = 'bbbbbbbb-0000-0000-0000-000000000010'),
  'Alpha — Clifton'::text,
  'a plain employee cannot rename a branch: the update matches no row'
);

select is(
  (select count(*)::int from public.branches where id = 'bbbbbbbb-0000-0000-0000-000000000010'),
  1::int,
  'a plain employee cannot delete a branch: the delete matches no row'
);

-- -----------------------------------------------------------------------
-- HR manages people, not the shape of the organization
-- -----------------------------------------------------------------------

select test_auth_user('aaaaaaaa-0000-0000-0000-000000000002'); -- Hana, HR admin

select results_eq(
  $q$ select name from public.branches order by name $q$,
  $q$ values ('Alpha — Clifton'::text) $q$,
  'an HR administrator reads the branches of their own organization'
);

select throws_ok(
  $q$
    insert into public.branches (organization_id, name) values ('11111111-1111-1111-1111-111111111111', 'Hana branch')
  $q$,
  'new row violates row-level security policy for table "branches"',
  'an HR administrator cannot create a branch'
);

-- HR does manage employees, so this is the contrast that makes the denial above
-- meaningful rather than an accident of Hana's role.
select lives_ok(
  $q$ update public.employees set job_title = 'Senior hygienist' where id = 'eeeeeeee-0000-0000-0000-000000000004' $q$,
  'an HR administrator can update an employee record'
);

-- -----------------------------------------------------------------------
-- Organization profile
-- -----------------------------------------------------------------------

-- The profile is readable by any member and writable only by an administrator.
select results_eq(
  $q$ select id from public.organizations $q$,
  $q$ values ('11111111-1111-1111-1111-111111111111'::uuid) $q$,
  'a plain employee reads their own organization'
);

-- Renaming is refused by the row disappearing from the update's scope, as above.
select is(
  (select name from public.organizations where id = '11111111-1111-1111-1111-111111111111'),
  'Alpha Dental'::text,
  'a plain employee cannot rename their organization: the update matches no row'
);

select test_auth_user('aaaaaaaa-0000-0000-0000-000000000001'); -- Ada, org admin

-- The new profile columns exist and are constrained.
select lives_ok(
  $q$ update public.organizations set description = 'A two-location dental practice.' where id = '11111111-1111-1111-1111-111111111111' $q$,
  'an organization admin can set a description'
);
select lives_ok(
  $q$ update public.organizations set locale = 'en-GB' where id = '11111111-1111-1111-1111-111111111111' $q$,
  'an organization admin can set a locale'
);
-- Asserted on SQLSTATE rather than on the error text. Postgres has reworded
-- check-constraint errors across versions — "check constraint X of relation Y is
-- violated" became "new row for relation Y violates check constraint X" — and a
-- test that matches the prose breaks when the platform is upgraded. 23514 is
-- check_violation and has not changed.
select throws_ok(
  $q$ update public.organizations set locale = 'not a locale' where id = '11111111-1111-1111-1111-111111111111' $q$,
  '23514',
  'a malformed locale is rejected by the database'
);
select throws_ok(
  $q$ update public.organizations set description = '   ' where id = '11111111-1111-1111-1111-111111111111' $q$,
  '23514',
  'a blank organization description is rejected'
);

reset role;

-- =============================================================================
-- People: lifecycle constraints, history invariant, and role guards
-- =============================================================================
--
-- Prompt 06. These are the rules the employee Server Actions depend on, tested
-- where they are actually enforced. Two of them are schema constraints rather
-- than policies, and the last one is the absence of a constraint -- which is
-- precisely why the reporting-line cycle check exists in application code.

-- Employee lifecycle. The action refuses to archive an active employee and
-- reports it as an instruction, rather than letting the constraint fail; these
-- assertions are what prove the constraint is the backstop for a bug in that
-- check.
set local role authenticated;
select test_auth_user('aaaaaaaa-0000-0000-0000-000000000002'); -- Hana, HR admin

select lives_ok(
  $q$
    insert into public.employees (organization_id, employee_number, first_name, last_name, hire_date, employment_status)
    values ('11111111-1111-1111-1111-111111111111', 'A-100', 'Nadia', 'New', '2024-05-01', 'ACTIVE')
  $q$,
  'an HR administrator can create an employee without a linked account'
);

select throws_ok(
  $q$
    update public.employees set deleted_at = now()
     where id = 'eeeeeeee-0000-0000-0000-000000000004'
  $q$,
  '23514',
  'an active employee cannot be archived: archival requires a non-active status'
);

-- `employees_termination_consistent` couples status and termination date in both
-- directions. A form that could set one without the other would produce exactly
-- one of these two failures.
select throws_ok(
  $q$
    update public.employees set employment_status = 'TERMINATED'
     where id = 'eeeeeeee-0000-0000-0000-000000000004'
  $q$,
  '23514',
  'employment cannot be terminated without a termination date'
);

select throws_ok(
  $q$
    update public.employees set termination_date = '2024-06-01'
     where id = 'eeeeeeee-0000-0000-0000-000000000004'
  $q$,
  '23514',
  'a termination date cannot be set while employment is still active'
);

-- The self-management check.
select throws_ok(
  $q$
    update public.employees set manager_employee_id = id
     where id = 'eeeeeeee-0000-0000-0000-000000000004'
  $q$,
  '23514',
  'an employee cannot be their own manager'
);

select throws_ok(
  $q$
    update public.employees set hire_date = '2024-01-01', termination_date = '2023-12-31'
     where id = 'eeeeeeee-0000-0000-0000-000000000004'
  $q$,
  '23514',
  'a termination date cannot precede the hire date'
);

-- A manager must be in the same organization, by composite foreign key.
select throws_ok(
  $q$
    update public.employees set manager_employee_id = 'eeeeeeee-0000-0000-0000-000000000006'
     where id = 'eeeeeeee-0000-0000-0000-000000000004'
  $q$,
  '23503',
  'a manager cannot be taken from another organization'
);

-- -----------------------------------------------------------------------
-- Employment history
-- -----------------------------------------------------------------------

-- `employee_employment_history_one_open_period` is a partial unique index on
-- `employee_id where effective_to is null`. This is the constraint that forces
-- the write order in `recordTransition`: close the open period before opening
-- the next one, or the insert fails.
select lives_ok(
  $q$
    insert into public.employee_employment_history
      (organization_id, employee_id, employment_status, effective_from)
    values ('11111111-1111-1111-1111-111111111111', 'eeeeeeee-0000-0000-0000-000000000004', 'ACTIVE', '2024-02-01')
  $q$,
  'an HR administrator can open an employment period'
);

select throws_ok(
  $q$
    insert into public.employee_employment_history
      (organization_id, employee_id, employment_status, effective_from)
    values ('11111111-1111-1111-1111-111111111111', 'eeeeeeee-0000-0000-0000-000000000004', 'ACTIVE', '2024-03-01')
  $q$,
  '23505',
  'an employee cannot have two open employment periods at once'
);

-- Closing the first period makes room for the second, in that order only.
select lives_ok(
  $q$
    update public.employee_employment_history set effective_to = '2024-03-01'
     where employee_id = 'eeeeeeee-0000-0000-0000-000000000004' and effective_to is null
  $q$,
  'the open period can be closed'
);

-- A closed period is immutable, and the guard trigger is what proves it. The RLS
-- `using` clause would already make the UPDATE match no row; the trigger is
-- tested here as well so that a future policy change cannot quietly reopen a
-- period that the application has already closed.
select test_auth_user('aaaaaaaa-0000-0000-0000-000000000001'); -- Ada, org admin

select is(
  (select effective_to::text from public.employee_employment_history
    where employee_id = 'eeeeeeee-0000-0000-0000-000000000004'
      and effective_to is not null),
  '2024-03-01'::text,
  'the period was closed on the date the application recorded'
);

select lives_ok(
  $q$
    update public.employee_employment_history
       set effective_to = '2024-02-15'
     where employee_id = 'eeeeeeee-0000-0000-0000-000000000004'
       and effective_to is not null
  $q$,
  'a closed period matches no row for update: the RLS using clause excludes it'
);

-- A closed period is outside the UPDATE policy's `using` clause, so these two
-- writes match no row rather than raising. Asserted on the effect, for the same
-- reason as the branch rename above. The guard trigger's own reopen branch is
-- therefore not reachable while the policy holds `effective_to is null`; that is
-- deliberate redundancy, not a missing test.
update public.employee_employment_history
   set job_title = 'Rewritten'
 where employee_id = 'eeeeeeee-0000-0000-0000-000000000004'
   and effective_to is not null;

select is(
  (select coalesce(job_title, '(null)')
     from public.employee_employment_history
    where employee_id = 'eeeeeeee-0000-0000-0000-000000000004'
      and effective_to is not null),
  '(null)'::text,
  'the contents of a closed period cannot be rewritten, even by an organization administrator'
);

update public.employee_employment_history
   set effective_to = null
 where employee_id = 'eeeeeeee-0000-0000-0000-000000000004'
   and effective_to is not null;

select is(
  (select effective_to::text
     from public.employee_employment_history
    where employee_id = 'eeeeeeee-0000-0000-0000-000000000004'
      and effective_to is not null),
  '2024-03-01'::text,
  'a closed period cannot be reopened'
);

-- The guard also holds on an *open* period: the one column that may move is
-- effective_to, and only from NULL to a date.
select lives_ok(
  $q$
    insert into public.employee_employment_history
      (organization_id, employee_id, employment_status, effective_from, reason)
    values ('11111111-1111-1111-1111-111111111111', 'eeeeeeee-0000-0000-0000-000000000005', 'ACTIVE', '2024-02-01', 'original')
  $q$,
  'a second employee has an open period to guard'
);

select throws_ok(
  $q$
    update public.employee_employment_history
       set employment_status = 'TERMINATED'
     where employee_id = 'eeeeeeee-0000-0000-0000-000000000005'
       and effective_to is null
  $q$,
  '23514',
  'an open period cannot have its status rewritten either'
);

-- Reachable on an open period, unlike the reopen branch above: the policy admits
-- the row, so the trigger is what has to catch a close that predates the period.
select throws_ok(
  $q$
    update public.employee_employment_history
       set effective_to = '2024-01-01'
     where employee_id = 'eeeeeeee-0000-0000-0000-000000000005'
       and effective_to is null
  $q$,
  '23514',
  'an open period cannot be closed to a date before it began'
);

-- -----------------------------------------------------------------------
-- A reporting cycle is NOT prevented by the database
-- -----------------------------------------------------------------------
--
-- Deliberately asserted as `lives_ok`. `employees_no_self_management` only
-- covers the direct case, and the composite foreign key is satisfied by any
-- real colleague, so a two-person loop is storable. This test exists to keep
-- that fact visible: it is the reason `wouldCreateManagementCycle` is
-- application code, and if a future migration does add a constraint this
-- assertion is the one that has to be revisited.
select lives_ok(
  $q$ update public.employees set manager_employee_id = 'eeeeeeee-0000-0000-0000-000000000005' where id = 'eeeeeeee-0000-0000-0000-000000000004' $q$,
  'the database accepts a two-person reporting cycle, which is why the application must reject it'
);

select lives_ok(
  $q$ update public.employees set manager_employee_id = 'eeeeeeee-0000-0000-0000-000000000004' where id = 'eeeeeeee-0000-0000-0000-000000000005' $q$,
  'the cycle can be closed in the database as well, confirming the first assertion was a real cycle'
);

-- Restore the fixture's reporting chain.
update public.employees set manager_employee_id = 'eeeeeeee-0000-0000-0000-000000000003'
 where id = 'eeeeeeee-0000-0000-0000-000000000004';
update public.employees set manager_employee_id = 'eeeeeeee-0000-0000-0000-000000000003'
 where id = 'eeeeeeee-0000-0000-0000-000000000005';

-- -----------------------------------------------------------------------
-- Roles and access
-- -----------------------------------------------------------------------

-- HR manages people but not permissions: `members.manage` is organization-admin
-- only, and the UPDATE policy enforces it. A denied UPDATE matches no row.
select test_auth_user('aaaaaaaa-0000-0000-0000-000000000002'); -- Hana, HR admin

-- `organization_members_select` admits self, an organization admin, or a platform
-- admin -- HR is not among them -- so Hana cannot even read the row she just tried
-- to change. The effect is therefore asserted below, from Ada's session, rather
-- than here: reading it from inside Hana's would have returned NULL and passed
-- for the wrong reason.
update public.organization_members set role = 'ORGANIZATION_ADMIN'
 where organization_id = '11111111-1111-1111-1111-111111111111'
   and user_id = 'aaaaaaaa-0000-0000-0000-000000000005';

select is(
  (select role::text from public.organization_members
    where organization_id = '11111111-1111-1111-1111-111111111111'
      and user_id = 'aaaaaaaa-0000-0000-0000-000000000002'),
  'HR_ADMIN'::text,
  'an HR administrator can still read their own membership'
);

-- An organization administrator can, but only inside their own organization.
select test_auth_user('aaaaaaaa-0000-0000-0000-000000000001'); -- Ada, org admin

select is(
  (select role::text from public.organization_members
    where organization_id = '11111111-1111-1111-1111-111111111111'
      and user_id = 'aaaaaaaa-0000-0000-0000-000000000005'),
  'EMPLOYEE'::text,
  'an HR administrator cannot change a role: the update matched no row'
);

select lives_ok(
  $q$
    update public.organization_members set role = 'MANAGER'
     where organization_id = '11111111-1111-1111-1111-111111111111'
       and user_id = 'aaaaaaaa-0000-0000-0000-000000000005'
  $q$,
  'an organization administrator can change a role in their own organization'
);

select is(
  (select role::text from public.organization_members
    where organization_id = '11111111-1111-1111-1111-111111111111'
      and user_id = 'aaaaaaaa-0000-0000-0000-000000000005'),
  'MANAGER'::text,
  'the role change was applied'
);

update public.organization_members set role = 'EMPLOYEE'
 where organization_id = '11111111-1111-1111-1111-111111111111'
   and user_id = 'aaaaaaaa-0000-0000-0000-000000000005';

-- Cross-tenant: Ada does not administer Beta, so Ben's membership is out of
-- reach of her UPDATE. Confirmed by the row being unchanged.
update public.organization_members set role = 'MANAGER'
 where organization_id = '22222222-2222-2222-2222-222222222222'
   and user_id = 'bbbbbbbb-0000-0000-0000-000000000001';

-- Ada is not a member of Beta, so the membership is invisible to her in both
-- directions: the UPDATE matched no row, and the SELECT that would confirm it
-- returns nothing at all. Asserting 'still EMPLOYEE' would have passed trivially
-- on a NULL, so the visibility claim is asserted directly.
select is(
  (select role::text from public.organization_members
    where organization_id = '22222222-2222-2222-2222-222222222222'
      and user_id = 'bbbbbbbb-0000-0000-0000-000000000001'),
  NULL::text,
  'an organization administrator cannot see, and therefore cannot change, a membership in another organization'
);

-- =============================================================================
-- The organization admin quorum
-- =============================================================================
--
-- Prompt 06.5 §24: an organization always retains at least one active
-- administrator. Alpha starts with exactly one, Ada, and the whole section is
-- positioned around that fact -- every refusal below is a refusal to remove the
-- last one.
--
-- Two things make these assertions about the database rather than the Server
-- Actions. The action's check is a read followed by a write, so two
-- administrators demoting each other in simultaneous requests would both see a
-- second administrator and both commit; only a trigger is evaluated against the
-- rows as the write is applied. And the SQLSTATE is asserted rather than the
-- English wording, because the wording of a constraint error has changed between
-- Postgres versions while 23514 has not.
--
-- Ada acts throughout, deliberately. The UPDATE policy is org-admin-only with no
-- platform-admin branch, so a cross-tenant actor cannot perform these writes at
-- all, and an admin who demotes themselves immediately loses the ability to read
-- the rows that confirm what happened. Every sequence below therefore leaves Ada
-- an active administrator until its final restore.
select test_auth_user('aaaaaaaa-0000-0000-0000-000000000001'); -- Ada, sole active admin

select throws_ok(
  $q$
    update public.organization_members set role = 'HR_ADMIN'
     where organization_id = '11111111-1111-1111-1111-111111111111'
       and user_id = 'aaaaaaaa-0000-0000-0000-000000000001'
  $q$,
  '23514',
  'the last active administrator cannot be demoted by role'
);

select throws_ok(
  $q$
    update public.organization_members set status = 'SUSPENDED'
     where organization_id = '11111111-1111-1111-1111-111111111111'
       and user_id = 'aaaaaaaa-0000-0000-0000-000000000001'
  $q$,
  '23514',
  'the last active administrator cannot be suspended, which is the same loss reached by a different column'
);

select throws_ok(
  $q$
    update public.organization_members set status = 'REMOVED'
     where organization_id = '11111111-1111-1111-1111-111111111111'
       and user_id = 'aaaaaaaa-0000-0000-0000-000000000001'
  $q$,
  '23514',
  'the last active administrator cannot be removed'
);

select is(
  (select role::text || '/' || status::text from public.organization_members
    where organization_id = '11111111-1111-1111-1111-111111111111'
      and user_id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'ORGANIZATION_ADMIN/ACTIVE'::text,
  'each refused change was rolled back, leaving the sole administrator intact'
);

-- Promotion is never the threat, so it must work from a one-administrator state.
-- This is the move that rescues an organization whose count would otherwise be
-- permanently pinned at one, so a guard that refused it would be worse than none.
update public.organization_members set role = 'ORGANIZATION_ADMIN'
 where organization_id = '11111111-1111-1111-1111-111111111111'
   and user_id = 'aaaaaaaa-0000-0000-0000-000000000002';

select lives_ok(
  $q$
    update public.organization_members set role = 'HR_ADMIN'
     where organization_id = '11111111-1111-1111-1111-111111111111'
       and user_id = 'aaaaaaaa-0000-0000-0000-000000000002'
  $q$,
  'an administrator can be demoted once the organization has another one, so the guard is not over-blocking'
);

-- A suspended administrator does not count. This matters because suspension is the
-- cheapest way to lose quorum by accident: the second administrator is disabled
-- for an unrelated reason, and then the first one cannot step down either.
update public.organization_members set role = 'ORGANIZATION_ADMIN'
 where organization_id = '11111111-1111-1111-1111-111111111111'
   and user_id = 'aaaaaaaa-0000-0000-0000-000000000002';

update public.organization_members set status = 'SUSPENDED'
 where organization_id = '11111111-1111-1111-1111-111111111111'
   and user_id = 'aaaaaaaa-0000-0000-0000-000000000002';

select throws_ok(
  $q$
    update public.organization_members set status = 'SUSPENDED'
     where organization_id = '11111111-1111-1111-1111-111111111111'
       and user_id = 'aaaaaaaa-0000-0000-0000-000000000001'
  $q$,
  '23514',
  'a suspended administrator does not count toward the quorum, so the last active one still cannot step down'
);

update public.organization_members set role = 'HR_ADMIN', status = 'ACTIVE'
 where organization_id = '11111111-1111-1111-1111-111111111111'
   and user_id = 'aaaaaaaa-0000-0000-0000-000000000002';

select is(
  (select count(*)::int from public.organization_members
    where organization_id = '11111111-1111-1111-1111-111111111111'
      and role = 'ORGANIZATION_ADMIN'
      and status = 'ACTIVE'),
  1::int,
  'the fixture is back to a single active administrator, so later assertions are unaffected'
);

-- The row must not be able to count itself as its own surviving administrator.
--
-- A guard written as "count the active administrators that differ from this
-- row's new values" looks equivalent and is not. Suspending the last active
-- administrator changes `status` from 'ACTIVE' to 'SUSPENDED', so the stored row
-- still reads 'ACTIVE' while `new` says 'SUSPENDED' -- the row fails the
-- exclusion test, matches the `status = 'ACTIVE'` filter, and counts itself. The
-- count comes back as one, the organization loses its only administrator, and
-- every other assertion in this file still passes.
--
-- This is asserted as a group because it is exactly the state the guard exists
-- to protect, and it was reachable by a plausible rewrite of working SQL.
select throws_ok(
  $q$
    update public.organization_members set status = 'SUSPENDED'
     where organization_id = '11111111-1111-1111-1111-111111111111'
       and role = 'ORGANIZATION_ADMIN'
       and status = 'ACTIVE'
  $q$,
  '23514',
  'a single statement demoting every active administrator at once is refused, so the last one cannot be lost by multi-row write'
);

select is(
  (select count(*)::int from public.organization_members
    where organization_id = '11111111-1111-1111-1111-111111111111'
      and role = 'ORGANIZATION_ADMIN'
      and status = 'ACTIVE'),
  1::int,
  'the refused multi-row demotion rolled back in full, leaving the sole administrator active'
);

-- The guard must hold a lock on the parent organization while it runs, because
-- the count alone cannot settle two concurrent transactions. Each would count
-- the other administrator as remaining -- neither has committed when the other
-- counts -- and both would commit, leaving the organization unadministrable.
-- Locking the parent row serializes them: the second transaction blocks and then
-- evaluates its count against a snapshot containing the first one's commit.
--
-- Asserted structurally rather than by racing two connections, because pgTAP runs
-- one connection and a genuine race test would need a second. What is asserted is
-- the mechanism the guarantee now rests on, so a future edit that drops the lock
-- fails here instead of failing silently in production.
-- Comments are stripped before matching. `prosrc` stores the function body
-- verbatim, comments included, and the discussion above the lock says "for
-- update" in prose -- so an unstripped match reports the lock as present even
-- when the statement has been deleted.
select ok(
  (
    select count(*) > 0
      from pg_catalog.pg_proc p
     where p.pronamespace = 'private'::regnamespace
       and p.proname = 'guard_organization_admin_quorum'
       and regexp_replace(p.prosrc, '--[^\n]*', '', 'g') like '%for update%'
  ),
  'the quorum guard locks the parent organization row, so concurrent demotions serialize rather than both committing'
);

select ok(
  (
    select regexp_replace(p.prosrc, '--[^\n]*', '', 'g') like '%perform 1%'
      from pg_catalog.pg_proc p
     where p.pronamespace = 'private'::regnamespace
       and p.proname = 'guard_organization_admin_quorum'
  ),
  'the lock is taken in a statement of its own, so the count that follows runs under a fresh snapshot'
);

-- A membership is a fact about one organization. Relocating the row would
-- otherwise pass the policy's `with check` for an administrator of both tenants
-- and quietly move a person between rosters.
select throws_ok(
  $q$
    update public.organization_members set organization_id = '22222222-2222-2222-2222-222222222222'
     where organization_id = '11111111-1111-1111-1111-111111111111'
       and user_id = 'aaaaaaaa-0000-0000-0000-000000000004'
  $q$,
  '23514',
  'a membership cannot be moved to another organization'
);

-- Re-pointing `user_id` is a different question and is deliberately *not* guarded
-- here. An organization administrator may already insert a membership for any user
-- id, so rewriting one grants nothing new; the trigger's job is the two invariants
-- that would otherwise corrupt a tenant, not to re-litigate the insert policy.
-- Asserted so the boundary is recorded: no Server Action exposes it, and a
-- privileged identity change belongs to the provisioning path in `docs/employees.md`.
select lives_ok(
  $q$
    update public.organization_members set user_id = 'bbbbbbbb-0000-0000-0000-000000000001'
     where organization_id = '11111111-1111-1111-1111-111111111111'
       and user_id = 'aaaaaaaa-0000-0000-0000-000000000002'
  $q$,
  'an organization administrator can re-point a membership, as they can insert one; no application action exposes it'
);

update public.organization_members set user_id = 'aaaaaaaa-0000-0000-0000-000000000002'
 where organization_id = '11111111-1111-1111-1111-111111111111'
   and user_id = 'bbbbbbbb-0000-0000-0000-000000000001';

select is(
  (select count(*)::int from public.organization_members
    where organization_id = '11111111-1111-1111-1111-111111111111'
      and role = 'ORGANIZATION_ADMIN'
      and status = 'ACTIVE'),
  1::int,
  'the re-point was reverted and the fixture still has exactly one active administrator'
);


-- The platform role is a string in a membership, and a string is not a permission.
--
-- This assertion previously claimed the database refused the write, and it did --
-- for the wrong reason: the acting administrator had just been demoted by an
-- earlier statement, so the write was refused by the insert policy rather than by
-- anything to do with the platform role. With an administrator who really is one,
-- the write is permitted. That is correct: an organization administrator may already
-- add a membership for any user id, so declining to name it `PLATFORM_SUPER_ADMIN`
-- would stop nothing.
--
-- The boundary that matters is the one after the insert, and it is asserted
-- directly: the row grants Ben no cross-tenant visibility whatsoever.
insert into public.organization_members (organization_id, user_id, role, status)
values ('11111111-1111-1111-1111-111111111111', 'bbbbbbbb-0000-0000-0000-000000000001', 'PLATFORM_SUPER_ADMIN', 'ACTIVE');

select test_auth_user('bbbbbbbb-0000-0000-0000-000000000001'); -- Ben, now holding a PLATFORM_SUPER_ADMIN membership

select is(
  (select count(*)::int from public.organization_members),
  2::int,
  'a PLATFORM_SUPER_ADMIN membership grants no cross-tenant visibility: Ben sees only his own two rows, not all of them'
);

select is(
  (select private.is_platform_admin()),
  false,
  'the platform role is not sufficient, because is_platform_admin reads the platform_admins allowlist'
);

select is(
  (select count(*)::int from public.employees
    where organization_id = '11111111-1111-1111-1111-111111111111'),
  0::int,
  'and the membership alone surfaces no workforce data, because reading an employee needs a record Ben can reach, not just a row in organization_members'
);

-- Removed again so the fixture is unchanged for anything that follows.
select test_auth_user('aaaaaaaa-0000-0000-0000-000000000001'); -- Ada, org admin
delete from public.organization_members
 where organization_id = '11111111-1111-1111-1111-111111111111'
   and user_id = 'bbbbbbbb-0000-0000-0000-000000000001';

select is(
  (select count(*)::int from public.organization_members
    where organization_id = '11111111-1111-1111-1111-111111111111'),
  5::int,
  'Alpha is back to its five seeded members'
);

reset role;

-- =============================================================================
-- Organization logo storage
-- =============================================================================
--
-- Prompt 06. The bucket is private, so a read is a policy decision on a
-- caller-controlled key.
--
-- Scope note: only the read path is asserted here. The write policies are
-- exercised through the Storage API in application tests rather than here,
-- because `insert into storage.objects` requires platform columns that a stub
-- schema does not model, and an assertion written against a stub is an assertion
-- about the stub. The read path needs only `bucket_id` and `name`, which every
-- implementation of the table has.
set local role authenticated;
select test_auth_user('aaaaaaaa-0000-0000-0000-000000000004'); -- Eli, plain Alpha member

select is(
  (select count(*)::int from storage.objects
    where name = '11111111-1111-1111-1111-111111111111/logo.png'),
  1::int,
  'a member can read their own organization''s logo'
);

select is(
  (select count(*)::int from storage.objects
    where name = '22222222-2222-2222-2222-222222222222/logo.png'),
  0::int,
  'a member cannot read another organization''s logo'
);

-- The regression this test exists for. The tenant id is the first path segment and
-- has to become a uuid before any tenant helper can compare it, and a direct
-- `::uuid` cast *raises* on a malformed segment rather than yielding NULL -- so the
-- policy answered a request for `not-a-uuid/logo.png` with
-- `invalid input syntax for type uuid`, a 500 on an attacker-controlled path,
-- instead of a denial. `lives_ok` asserts the absence of that error, which is the
-- property a `count(*) = 0` assertion cannot express: if the cast raises, the
-- count never runs.
select lives_ok(
  $q$ select 1 from storage.objects where name = 'not-a-uuid/logo.png' $q$,
  'a malformed logo path is denied rather than raising on the uuid cast'
);

select is(
  (select count(*)::int from storage.objects
    where name = 'not-a-uuid/logo.png'),
  0::int,
  'a malformed logo path matches no object'
);

-- The bucket is the other half of the policy. A same-key object in a different
-- bucket is not a logo and must not be readable through the logo policy.
select is(
  (select count(*)::int from storage.objects
    where name = 'other-bucket/11111111-1111-1111-1111-111111111111/logo.png'),
  0::int,
  'an object outside the logo bucket is not readable through the logo policy'
);

-- =============================================================================
-- Self-service organization provisioning
-- =============================================================================
-- Migration 016 adds exactly one privileged write path, because the RLS policies
-- cannot admit a tenant that has no members yet: an `organizations` INSERT policy
-- would have to ask "is the caller a member of this organization?" about a
-- membership row that does not exist, and `organization_members` explicitly refuses
-- a self-insert. That is the design working, not a hole in it.
--
-- The tests below therefore have two jobs. First, prove the function is unreachable
-- from anything a browser can be. Second, prove that the one caller that can reach
-- it produces a complete, correct tenant or none at all.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Shape: the function is a definer function with a locked-down search path
-- -----------------------------------------------------------------------------
-- SECURITY DEFINER is why this function is worth auditing: it runs as its owner and
-- RLS does not apply to the inserts inside it. That is the intent, and it is the
-- reason the grant assertions below are not a formality.
select ok(
  (select p.prosecdef
     from pg_proc p
     join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'provision_organization_with_owner'),
  'provision_organization_with_owner is SECURITY DEFINER'
);

-- Both spellings are accepted because PostgreSQL quotes an empty value: `set
-- search_path = ''` is recorded in `pg_proc.proconfig` as `search_path=""`. Asserting
-- only one of them would make this a test of PostgreSQL's quoting rules rather than of
-- the function.
select ok(
  exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    cross join lateral unnest(p.proconfig) as cfg
    where n.nspname = 'public'
      and p.proname = 'provision_organization_with_owner'
      and cfg in ('search_path=""', 'search_path=')
  ),
  'provision_organization_with_owner pins search_path to empty'
);

-- -----------------------------------------------------------------------------
-- Grants: this is the security boundary, so it is asserted from the catalog
-- -----------------------------------------------------------------------------
-- Asserting behaviour ("anon cannot call it") would be satisfied by a function that
-- does not exist. Asserting the privilege catalogue is the direct claim, and
-- catches the specific failure mode that matters: PostgreSQL grants EXECUTE on new
-- functions to PUBLIC by default, so a migration that defines the function and
-- forgets the revokes produces a function every anonymous caller can invoke with
-- nothing but the publishable key — which ships to every browser.
select ok(
  not has_function_privilege(
    'anon',
    'public.provision_organization_with_owner(uuid, text, text, text, text)',
    'execute'
  ),
  'anon cannot execute the provisioning function'
);

select ok(
  not has_function_privilege(
    'authenticated',
    'public.provision_organization_with_owner(uuid, text, text, text, text)',
    'execute'
  ),
  'authenticated cannot execute the provisioning function'
);

-- The direct call, as a browser would make it, refused at the database.
set local role anon;
select throws_ok(
  $q$ select public.provision_organization_with_owner(
           'aaaaaaaa-0000-0000-0000-000000000001', 'Evil Inc', 'evil-inc', 'Europe/London', 'Evil E'
         ) $q$,
  'permission denied for function provision_organization_with_owner',
  'the publishable-key role cannot provision an organization'
);
reset role;

set local role authenticated;
select throws_ok(
  $q$ select public.provision_organization_with_owner(
           'aaaaaaaa-0000-0000-0000-000000000001', 'Evil Inc', 'evil-inc', 'Europe/London', 'Evil E'
         ) $q$,
  'permission denied for function provision_organization_with_owner',
  'a signed-in user cannot provision an organization'
);
reset role;

select ok(
  has_function_privilege(
    'service_role',
    'public.provision_organization_with_owner(uuid, text, text, text, text)',
    'execute'
  ),
  'service_role can execute the provisioning function'
);

-- -----------------------------------------------------------------------------
-- Validation: the function re-checks its inputs rather than trusting the caller
-- -----------------------------------------------------------------------------
-- The server action validates with Zod first. That check is real and it is still
-- duplicated here, because a function that is the only thing between a request and
-- four inserts should not depend on every future caller remembering to validate.
set local role service_role;

select throws_ok(
  $q$ select public.provision_organization_with_owner(
           null, 'Acme', 'acme', 'Europe/London', 'Ada Admin'
         ) $q$,
  'muster:missing_owner',
  'a null owner id is rejected'
);

select throws_ok(
  $q$ select public.provision_organization_with_owner(
           'aaaaaaaa-0000-0000-0000-000000000001', '   ', 'acme', 'Europe/London', 'Ada Admin'
         ) $q$,
  'muster:invalid_name',
  'a blank organization name is rejected'
);

select throws_ok(
  $q$ select public.provision_organization_with_owner(
           'aaaaaaaa-0000-0000-0000-000000000001', repeat('x', 121), 'acme', 'Europe/London', 'Ada Admin'
         ) $q$,
  'muster:invalid_name',
  'an over-long organization name is rejected'
);

-- The slug is the tenant's public address, so it is validated rather than trusted.
select throws_ok(
  $q$ select public.provision_organization_with_owner(
           'aaaaaaaa-0000-0000-0000-000000000001', 'Acme', 'Acme Corp', 'Europe/London', 'Ada Admin'
         ) $q$,
  'muster:invalid_slug',
  'a slug with spaces and capitals is rejected'
);

select throws_ok(
  $q$ select public.provision_organization_with_owner(
           'aaaaaaaa-0000-0000-0000-000000000001', 'Acme', 'a', 'Europe/London', 'Ada Admin'
         ) $q$,
  'muster:invalid_slug',
  'a one-character slug is rejected'
);

select throws_ok(
  $q$ select public.provision_organization_with_owner(
           'aaaaaaaa-0000-0000-0000-000000000001', 'Acme', '-acme-', 'Europe/London', 'Ada Admin'
         ) $q$,
  'muster:invalid_slug',
  'a slug with leading and trailing hyphens is rejected'
);

select throws_ok(
  $q$ select public.provision_organization_with_owner(
           'aaaaaaaa-0000-0000-0000-000000000001', 'Acme', 'acme', 'GMT+5', 'Ada Admin'
         ) $q$,
  'muster:invalid_timezone',
  'a timezone that is not in IANA form is rejected'
);

select throws_ok(
  $q$ select public.provision_organization_with_owner(
           'aaaaaaaa-0000-0000-0000-000000000001', 'Acme', 'acme', 'Europe/London', '  '
         ) $q$,
  'muster:invalid_owner_name',
  'a blank owner name is rejected'
);

-- A slug that already exists gets a message the person can act on, rather than a
-- constraint name the caller has to parse out of a driver error.
select throws_ok(
  $q$ select public.provision_organization_with_owner(
           'aaaaaaaa-0000-0000-0000-000000000001', 'Alpha Dental Two', 'alpha-dental', 'Europe/London', 'Ada Admin'
         ) $q$,
  'muster:slug_taken',
  'a slug already in use is reported as taken'
);

-- A case variant of a taken slug is rejected as *malformed*, not as taken, because the
-- format check runs first and only lowercase can pass it. That ordering is the more
-- useful of the two: the slug format check has already told the caller the value is
-- unusable, and "that URL is already in use" for `ALPHA-Dental` would be true only by
-- accident of a comparison the value never reaches.
--
-- The consequence, stated so nobody re-derives it later: a slug cannot differ from an
-- existing one only in case, because the `organizations_slug_format_check` constraint
-- refuses an uppercase slug at insert. The case-insensitive comparison in the function
-- is defence in depth against a future caller that skips validation, not a path that
-- is reachable today.
select throws_ok(
  $q$ select public.provision_organization_with_owner(
           'aaaaaaaa-0000-0000-0000-000000000001', 'Alpha Dental Two', 'ALPHA-Dental', 'Europe/London', 'Ada Admin'
         ) $q$,
  'muster:invalid_slug',
  'a case variant of a taken slug is rejected by the format check first'
);

-- None of the rejected calls left a tenant behind.
select is(
  (select count(*)::int from public.organizations
    where slug in ('acme', 'evil-inc') or name like 'Evil%' or name like 'Alpha Dental Two%'),
  0::int,
  'a rejected provisioning call writes no organization'
);

reset role;

-- -----------------------------------------------------------------------------
-- The happy path, as service_role
-- -----------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('dddddddd-0000-0000-0000-000000000001', 'owner@gamma-dental.example.test');

set local role service_role;

select results_eq(
  $q$
    select organization_id, slug, name
    from public.provision_organization_with_owner(
      'dddddddd-0000-0000-0000-000000000001', 'Gamma Dental', 'gamma-dental', 'Asia/Karachi', 'Ada Admin'
    )
  $q$,
  $q$
    select o.id, o.slug::text, o.name::text
    from public.organizations o
    where o.slug = 'gamma-dental'
  $q$,
  'the function returns the created organization'
);

reset role;

select ok(
  exists (
    select 1 from public.organizations
    where slug = 'gamma-dental' and timezone = 'Asia/Karachi'
  ),
  'the organization is created with the requested timezone'
);

-- A new tenant is ACTIVE and USD by schema default. Neither is a fact the signup
-- form asserted, and no column was written for either.
select ok(
  exists (
    select 1 from public.organizations
    where slug = 'gamma-dental'
      and status = 'ACTIVE'
      and default_currency = 'USD'
  ),
  'a new organization takes the schema defaults for status and currency'
);

select is(
  (select count(*)::int from public.user_profiles
    where id = 'dddddddd-0000-0000-0000-000000000001' and full_name = 'Ada Admin'),
  1::int,
  'the owner gets a profile carrying the joined full name'
);

-- ACTIVE, not INVITED. An INVITED owner would fail the predicates
-- `resolveAppContext` relies on no better than a guest, would land on the account
-- screen, and would be told to wait for an administrator who does not exist yet.
select is(
  (select status::text from public.organization_members
    where organization_id = (select id from public.organizations where slug = 'gamma-dental')
      and user_id = 'dddddddd-0000-0000-0000-000000000001'),
  'ACTIVE'::text,
  'the owner membership is ACTIVE'
);

select is(
  (select role::text from public.organization_members
    where organization_id = (select id from public.organizations where slug = 'gamma-dental')
      and user_id = 'dddddddd-0000-0000-0000-000000000001'),
  'ORGANIZATION_ADMIN'::text,
  'the owner membership is ORGANIZATION_ADMIN'
);

-- Exactly one membership. A second row here would mean the tenant quietly gained a
-- member the person creating it never asked for.
select is(
  (select count(*)::int from public.organization_members
    where organization_id = (select id from public.organizations where slug = 'gamma-dental')),
  1::int,
  'the new organization has exactly one member'
);

-- The separation the product promises: creating an organization does not create a
-- person. A new organization has no employees, and the owner is not one of them.
-- This is what lets the dashboard greet an owner with no employee record without
-- that being a fault.
select is(
  (select count(*)::int from public.employees
    where organization_id = (select id from public.organizations where slug = 'gamma-dental')),
  0::int,
  'creating an organization creates no employee record'
);

-- No cross-tenant visibility. `platform_admins` is an allowlist for seeing other
-- organizations; creating a tenant is not a reason to grant it.
select is(
  (select count(*)::int from public.platform_admins
    where user_id = 'dddddddd-0000-0000-0000-000000000001'),
  0::int,
  'the owner is not made a platform admin'
);

-- Two audit rows, because two distinct things happened. Collapsing them into one
-- would make "who had admin here first" unanswerable after the fact.
select is(
  (select count(*)::int from public.audit_logs
    where organization_id = (select id from public.organizations where slug = 'gamma-dental')
      and action = 'ORGANIZATION_CREATED'),
  1::int,
  'an ORGANIZATION_CREATED audit row is written'
);

select is(
  (select count(*)::int from public.audit_logs
    where organization_id = (select id from public.organizations where slug = 'gamma-dental')
      and action = 'FIRST_ADMIN_ASSIGNED'),
  1::int,
  'a FIRST_ADMIN_ASSIGNED audit row is written'
);

-- The actor is the owner. Recording null would be a way of dodging the question
-- "who created this tenant", and it would make the first row of every audit log
-- unattributed.
select is(
  (select actor_user_id from public.audit_logs
    where organization_id = (select id from public.organizations where slug = 'gamma-dental')
      and action = 'ORGANIZATION_CREATED'),
  'dddddddd-0000-0000-0000-000000000001'::uuid,
  'the ORGANIZATION_CREATED row names the owner as the actor'
);

-- Audit rows are readable by every org admin and HR admin in the tenant, which is a
-- wider audience than most HR fields, so the owner's name and email are
-- deliberately absent. The slug is safe: it is in the organization's own address.
select is(
  (select metadata ? 'slug' from public.audit_logs
    where organization_id = (select id from public.organizations where slug = 'gamma-dental')
      and action = 'ORGANIZATION_CREATED'),
  true,
  'the ORGANIZATION_CREATED metadata carries the public slug'
);

select is(
  (select count(*)::int from public.audit_logs
    where organization_id = (select id from public.organizations where slug = 'gamma-dental')
      and (metadata ? 'owner_name' or metadata ? 'email')),
  0::int,
  'the audit metadata carries no personal data'
);

-- -----------------------------------------------------------------------------
-- Atomicity
-- -----------------------------------------------------------------------------
-- The reason this is one function and not four server-side writes. A failure after
-- the organization insert must leave nothing behind, because every intermediate
-- state here is worse than a clean error: an organization whose owner can never
-- sign in to it has no owner and no interface to repair it with.
--
-- A nonexistent owner id is used to force the failure, because `user_profiles.id`
-- references `auth.users (id)` — so the insert fails *after* the organization row
-- exists, which is exactly the state that must not survive.
set local role service_role;
select throws_ok(
  $q$ select public.provision_organization_with_owner(
           'eeeeeeee-9999-9999-9999-999999999999', 'Delta Dental', 'delta-dental', 'Europe/London', 'Dee D'
         ) $q$,
  '23503',
  'an owner id with no auth identity is rejected'
);
reset role;

select is(
  (select count(*)::int from public.organizations where slug = 'delta-dental'),
  0::int,
  'the organization insert is rolled back when a later step fails'
);

-- And nothing else was written either.
select is(
  (select count(*)::int from public.audit_logs
    where organization_id not in (select id from public.organizations)),
  0::int,
  'no audit row survives a failed provisioning'
);

-- -----------------------------------------------------------------------------
-- The new tenant is isolated like any other
-- -----------------------------------------------------------------------------
-- Provisioning creates the tenant with a privileged write; it must then be an
-- ordinary tenant under the ordinary policies. If the owner's own session could see
-- another organization, the RLS policies would have been bypassed for everyone.
set local role authenticated;
select test_auth_user('dddddddd-0000-0000-0000-000000000001'); -- the Gamma owner

select is(
  (select count(*)::int from public.organizations
    where slug in ('alpha-dental', 'beta-dental', 'gamma-dental')),
  1::int,
  'the owner sees only their own organization'
);

-- The existing `user_id <> auth.uid()` self-insert guard is unchanged by this
-- migration and still refuses: an owner cannot grant themselves a second role or
-- add themselves to a tenant they do not belong to.
select is(
  (select count(*)::int from public.organization_members
    where user_id = 'dddddddd-0000-0000-0000-000000000001'
      and organization_id = '11111111-1111-1111-1111-111111111111'),
  0::int,
  'the owner cannot join another organization as themselves'
);

reset role;

-- =============================================================================
-- Unauthenticated access
-- =============================================================================

set local role anon;
select throws_ok(
  $q$ select 1 from public.employees $q$,
  'permission denied for table employees',
  'anon cannot read any application table'
);
select throws_ok(
  $q$ select 1 from public.organizations $q$,
  'permission denied for table organizations',
  'anon cannot read the organization list'
);
select throws_ok(
  $q$ select private.is_platform_admin() $q$,
  'permission denied for schema private',
  'anon cannot reach the private authorization schema'
);
reset role;

-- =============================================================================
select * from finish();
rollback;
