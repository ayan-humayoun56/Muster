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
select is_empty (
  format(
    $q$
      select c.relname
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public'
        and c.relkind = 'r'
        and not c.relrowsecurity
    $q$
  ),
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
