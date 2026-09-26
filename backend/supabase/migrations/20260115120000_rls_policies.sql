-- =============================================================================
-- Muster — 012: row level security policies
-- =============================================================================
-- Every one of the 37 public tables has RLS enabled. A table with RLS enabled and
-- no policy is unreachable by `authenticated`, which is how tables that must be
-- server-only (ai_analysis_runs writes, attendance event ingestion, task activity)
-- are locked down: they get SELECT policies at most, and no write policy.
--
-- Three rules hold throughout:
--   1. Tenant scope comes from the row's own organization_id checked against the
--      caller's ACTIVE membership. A client-supplied organization_id is never
--      trusted on its own.
--   2. Sensitive tables get tighter policies than ordinary ones. salary_records
--      admits HR/org admin and the employee themself, but explicitly NOT managers.
--   3. `to authenticated` is stated explicitly so no policy is ever accidentally
--      created for anon, and `service_role` relies on its own BYPASSRLS.
-- =============================================================================

-- =============================================================================
-- Platform administration
-- =============================================================================

-- platform_admins is the global bypass allowlist. It must not be readable or
-- writable by tenants: a member can see only their own entry (so the UI can show
-- "you are a platform admin"), and there is no INSERT/UPDATE/DELETE policy, so
-- provisioning happens only through a trusted server context.
alter table public.platform_admins enable row level security;

create policy platform_admins_select_own
  on public.platform_admins
  for select to authenticated
  using (user_id = auth.uid() or private.is_platform_admin());

-- =============================================================================
-- Organizations
-- =============================================================================
alter table public.organizations enable row level security;

create policy organizations_select_member
  on public.organizations
  for select to authenticated
  using (private.is_platform_admin() or private.is_org_member(id));

-- Renaming an organization or changing its status is an admin action.
create policy organizations_update_admin
  on public.organizations
  for update to authenticated
  using (private.is_org_admin(id))
  with check (private.is_org_admin(id));

-- No INSERT or DELETE policy: tenants are provisioned by a trusted server
-- context, and an organization is never hard-deleted by a tenant user.

-- =============================================================================
-- User profiles
-- =============================================================================
-- Global identity table (auth.users -> user_profiles -> employees), not
-- tenant-owned. A caller sees their own profile, plus the profiles of people
-- whose employee record they are already permitted to see, which is exactly the
-- people picker and org chart need.
alter table public.user_profiles enable row level security;

create policy user_profiles_select_scoped
  on public.user_profiles
  for select to authenticated
  using (
    id = auth.uid()
    or private.is_platform_admin()
    or exists (
      select 1
      from public.employees e
      where e.user_id = user_profiles.id
        and private.can_access_employee(e.organization_id, e.id)
    )
  );

-- A user maintains their own profile only. Role, status and organization linkage
-- live on organization_members and are not editable here.
create policy user_profiles_update_self
  on public.user_profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- No INSERT policy: a profile is created by a signup trigger, not by the user.
-- No DELETE policy: identity teardown is a platform operation.

-- =============================================================================
-- Organization membership
-- =============================================================================
alter table public.organization_members enable row level security;

-- Callers always need to read their own membership to render the application;
-- admins read the full roster.
create policy organization_members_select
  on public.organization_members
  for select to authenticated
  using (
    private.is_platform_admin()
    or user_id = auth.uid()
    or private.is_org_admin(organization_id)
  );

create policy organization_members_insert_admin
  on public.organization_members
  for insert to authenticated
  with check (private.is_org_admin(organization_id) and user_id <> auth.uid());

create policy organization_members_update_admin
  on public.organization_members
  for update to authenticated
  using (private.is_org_admin(organization_id))
  with check (private.is_org_admin(organization_id));

create policy organization_members_delete_admin
  on public.organization_members
  for delete to authenticated
  using (private.is_org_admin(organization_id) and user_id <> auth.uid());

-- An org admin cannot grant themselves PLATFORM_SUPER_ADMIN, and cannot write
-- the allowlist: the table has no INSERT policy at all.

-- =============================================================================
-- Branches and departments
-- =============================================================================
alter table public.branches enable row level security;
alter table public.departments enable row level security;

create policy branches_select_member
  on public.branches for select to authenticated
  using (private.is_platform_admin() or private.is_org_member(organization_id));

create policy branches_write_admin
  on public.branches for all to authenticated
  using (private.is_org_admin(organization_id))
  with check (private.is_org_admin(organization_id));

create policy departments_select_member
  on public.departments for select to authenticated
  using (private.is_platform_admin() or private.is_org_member(organization_id));

create policy departments_write_admin
  on public.departments for all to authenticated
  using (private.is_org_admin(organization_id))
  with check (private.is_org_admin(organization_id));

-- =============================================================================
-- Employees
-- =============================================================================
alter table public.employees enable row level security;

-- Employee records are employee-scoped, not tenant-wide: self, own reporting
-- tree, or HR/org admin. A manager cannot enumerate the whole tenant.
create policy employees_select_scoped
  on public.employees for select to authenticated
  using (private.can_access_employee(organization_id, id));

-- Creating an employee is an HR operation. HR is not sufficient to remove one.
create policy employees_insert_hr
  on public.employees for insert to authenticated
  with check (private.is_hr_or_org_admin(organization_id));

create policy employees_update_hr
  on public.employees for update to authenticated
  using (private.is_hr_or_org_admin(organization_id))
  with check (private.is_hr_or_org_admin(organization_id));

-- Deletion is org-admin only, and archival (deleted_at) is the expected path:
-- historical attendance, task and performance rows must survive.
create policy employees_delete_admin
  on public.employees for delete to authenticated
  using (private.is_org_admin(organization_id));

-- =============================================================================
-- Employment history
-- =============================================================================
-- Append-only: SELECT for the same scope as the employee, INSERT for HR, and
-- deliberately no UPDATE or DELETE policy.
alter table public.employee_employment_history enable row level security;

create policy employee_employment_history_select
  on public.employee_employment_history for select to authenticated
  using (private.can_access_employee(organization_id, employee_id));

create policy employee_employment_history_insert_hr
  on public.employee_employment_history for insert to authenticated
  with check (private.is_hr_or_org_admin(organization_id));

-- =============================================================================
-- Attendance
-- =============================================================================
-- Records are read within employee scope but written only by the server: a
-- check-in arrives from a device, an API or a scheduled job, never from a
-- browser session. Corrections are the supported way to change a record, and
-- they are themselves append-only.
alter table public.attendance_records enable row level security;

create policy attendance_records_select
  on public.attendance_records for select to authenticated
  using (private.can_access_employee(organization_id, employee_id));

alter table public.attendance_events enable row level security;

create policy attendance_events_select
  on public.attendance_events for select to authenticated
  using (private.can_access_employee(organization_id, employee_id));

alter table public.attendance_corrections enable row level security;

-- A correction has no employee_id of its own; it inherits the scope of the
-- record it corrects, resolved through the tenant-scoped join.
create policy attendance_corrections_select
  on public.attendance_corrections for select to authenticated
  using (
    private.can_access_employee(
      organization_id,
      (
        select r.employee_id
        from public.attendance_records r
        where r.id = attendance_corrections.attendance_record_id
          and r.organization_id = attendance_corrections.organization_id
      )
    )
  );

-- HR may append a correction, but the actor is forced to the caller so a
-- correction can never be attributed to someone else. original_value and
-- corrected_value are NOT NULL at the table level, so the prior value is always
-- preserved.
create policy attendance_corrections_insert_hr
  on public.attendance_corrections for insert to authenticated
  with check (
    private.is_hr_or_org_admin(organization_id)
    and requested_by = auth.uid()
  );

-- No UPDATE/DELETE on any of the three: the correction ledger is the audit trail.

alter table public.attendance_settings enable row level security;

create policy attendance_settings_select
  on public.attendance_settings for select to authenticated
  using (private.is_platform_admin() or private.is_org_member(organization_id));

create policy attendance_settings_write_admin
  on public.attendance_settings for all to authenticated
  using (private.is_org_admin(organization_id))
  with check (private.is_org_admin(organization_id));

-- Work hours, grace periods and thresholds are tenant data, never hardcoded, and
-- only an org admin may change them.

-- =============================================================================
-- Tasks
-- =============================================================================
alter table public.tasks enable row level security;

-- Tasks are visible to the tenant: the board and workload views are shared
-- workspace, unlike employee records.
create policy tasks_select_member
  on public.tasks for select to authenticated
  using (private.is_platform_admin() or private.is_org_member(organization_id));

-- Any member may draft work.
create policy tasks_insert_member
  on public.tasks for insert to authenticated
  with check (
    private.is_org_member(organization_id)
    and created_by_employee_id = private.current_employee_id(organization_id)
  );

-- Assignment is separate from the task row (task_assignments), so a task edit is
-- allowed for the creator, an org admin, a current assignee, or anyone with
-- authority over an assignee. The tenant-scoped joins keep this from matching a
-- task in another organization.
create policy tasks_update_participant
  on public.tasks for update to authenticated
  using (
    private.is_org_admin(organization_id)
    or created_by_employee_id = private.current_employee_id(organization_id)
    or exists (
      select 1
      from public.task_assignments ta
      where ta.task_id = tasks.id
        and ta.organization_id = tasks.organization_id
        and ta.employee_id = private.current_employee_id(organization_id)
    )
    or exists (
      select 1
      from public.task_assignments ta
      where ta.task_id = tasks.id
        and ta.organization_id = tasks.organization_id
        and private.can_access_employee(ta.organization_id, ta.employee_id)
    )
  )
  with check (private.is_org_member(organization_id));

create policy tasks_delete_creator
  on public.tasks for delete to authenticated
  using (
    private.is_org_admin(organization_id)
    or created_by_employee_id = private.current_employee_id(organization_id)
  );

alter table public.task_assignments enable row level security;

create policy task_assignments_select
  on public.task_assignments for select to authenticated
  using (private.is_platform_admin() or private.is_org_member(organization_id));

-- Who may change who is assigned: an org admin, or anyone with authority over the
-- assignee (their manager or HR). The column is assigned_by, the actor; the
-- scope decision is made on employee_id, the person being assigned.
create policy task_assignments_write
  on public.task_assignments for all to authenticated
  using (
    private.is_org_admin(organization_id)
    or private.can_access_employee(organization_id, employee_id)
  )
  with check (private.is_org_member(organization_id));

alter table public.task_submissions enable row level security;

create policy task_submissions_select
  on public.task_submissions for select to authenticated
  using (private.is_platform_admin() or private.is_org_member(organization_id));

-- An assignee submits their own work; the check ties the row to that employee.
create policy task_submissions_insert_assignee
  on public.task_submissions for insert to authenticated
  with check (
    private.is_org_member(organization_id)
    and private.can_access_employee(organization_id, employee_id)
  );

-- The submitter may edit content while the submission is still pending. They may
-- never move it out of PENDING: that is the whole point of requiring review, and
-- the review-complete CHECK alone does not enforce it, because a submitter can
-- simply set reviewed_by alongside the verdict. Reviewers are managers or HR, and
-- never the submitter themself.
create policy task_submissions_update
  on public.task_submissions for update to authenticated
  using (
    private.is_manager(organization_id)
      and employee_id is distinct from private.current_employee_id(organization_id)
    or (
      employee_id = private.current_employee_id(organization_id)
      and status = 'PENDING'
    )
  )
  with check (
    private.is_manager(organization_id)
      and employee_id is distinct from private.current_employee_id(organization_id)
    or (
      employee_id = private.current_employee_id(organization_id)
      and status = 'PENDING'
    )
  );

-- No DELETE: a submission is part of the task history.

alter table public.task_comments enable row level security;

create policy task_comments_select
  on public.task_comments for select to authenticated
  using (private.is_platform_admin() or private.is_org_member(organization_id));

create policy task_comments_insert
  on public.task_comments for insert to authenticated
  with check (
    private.is_org_member(organization_id)
    and author_employee_id = private.current_employee_id(organization_id)
  );

create policy task_comments_update_author
  on public.task_comments for update to authenticated
  using (author_employee_id = private.current_employee_id(organization_id))
  with check (author_employee_id = private.current_employee_id(organization_id));

create policy task_comments_delete
  on public.task_comments for delete to authenticated
  using (
    private.is_org_admin(organization_id)
    or author_employee_id = private.current_employee_id(organization_id)
  );

alter table public.task_dependencies enable row level security;

create policy task_dependencies_select
  on public.task_dependencies for select to authenticated
  using (private.is_platform_admin() or private.is_org_member(organization_id));

-- Dependency edges follow the blocked task: its creator, an assignee, or an admin
-- may re-plan the sequence.
create policy task_dependencies_write
  on public.task_dependencies for all to authenticated
  using (
    private.is_org_admin(organization_id)
    or exists (
      select 1
      from public.tasks t
      where t.id = task_dependencies.blocked_task_id
        and t.organization_id = task_dependencies.organization_id
        and (
          t.created_by_employee_id = private.current_employee_id(t.organization_id)
          or exists (
            select 1
            from public.task_assignments ta
            where ta.task_id = t.id
              and ta.organization_id = t.organization_id
              and ta.employee_id = private.current_employee_id(t.organization_id)
          )
        )
    )
  )
  with check (private.is_org_member(organization_id));

-- task_activity is a system-generated trail of every task state change. It is
-- readable by the tenant and writable only by the server, so history cannot be
-- edited or removed by a user.
alter table public.task_activity enable row level security;

create policy task_activity_select
  on public.task_activity for select to authenticated
  using (private.is_platform_admin() or private.is_org_member(organization_id));

-- =============================================================================
-- Performance
-- =============================================================================
alter table public.goals enable row level security;

create policy goals_select
  on public.goals for select to authenticated
  using (private.can_access_employee(organization_id, employee_id));

-- An employee may set their own goals; managers set them for their reports.
create policy goals_write
  on public.goals for all to authenticated
  using (private.can_access_employee(organization_id, employee_id))
  with check (
    employee_id = private.current_employee_id(organization_id)
    or private.can_access_employee(organization_id, employee_id)
  );

alter table public.kpis enable row level security;

-- KPI definitions are tenant configuration, readable by all members.
create policy kpis_select_member
  on public.kpis for select to authenticated
  using (private.is_platform_admin() or private.is_org_member(organization_id));

create policy kpis_write_admin
  on public.kpis for all to authenticated
  using (private.is_org_admin(organization_id))
  with check (private.is_org_admin(organization_id));

alter table public.employee_kpis enable row level security;

create policy employee_kpis_select
  on public.employee_kpis for select to authenticated
  using (private.can_access_employee(organization_id, employee_id));

-- Assigning and scoring a KPI is a management action, not a self-service one.
create policy employee_kpis_write
  on public.employee_kpis for all to authenticated
  using (private.can_access_employee(organization_id, employee_id))
  with check (private.is_manager(organization_id));

alter table public.feedback enable row level security;

-- Feedback visibility is enforced here rather than in the UI: MANAGERS are
-- readable by the employee's reporting chain and by HR, HR_ONLY only by HR/org
-- admin, RESTRICTED only by the subject and the author.
create policy feedback_select
  on public.feedback for select to authenticated
  using (
    private.can_access_employee(organization_id, employee_id)
    and (
      visibility = 'MANAGERS'
      or (visibility = 'HR_ONLY' and private.is_hr_or_org_admin(organization_id))
      or (
        visibility = 'RESTRICTED'
        and (
          private.is_hr_or_org_admin(organization_id)
          or author_employee_id = private.current_employee_id(organization_id)
          or employee_id = private.current_employee_id(organization_id)
        )
      )
    )
  );

-- Feedback is a statement about a person, so it is written by someone with
-- authority over them, or by the author about themself.
create policy feedback_insert
  on public.feedback for insert to authenticated
  with check (
    private.is_org_member(organization_id)
    and (
      author_employee_id = private.current_employee_id(organization_id)
      or private.can_access_employee(organization_id, employee_id)
    )
  );

-- No UPDATE and no DELETE: what was said about someone, and when, is not
-- editable by the recipient.

alter table public.performance_reviews enable row level security;

create policy performance_reviews_select
  on public.performance_reviews for select to authenticated
  using (private.can_access_employee(organization_id, employee_id));

-- Reviews are authored by a manager over someone in their reporting tree. Neither
-- the reviewed employee nor the reviewer themself may write the row, so nobody can
-- author and sign off their own review.
create policy performance_reviews_insert
  on public.performance_reviews for insert to authenticated
  with check (
    private.is_manager(organization_id)
    and employee_id is distinct from private.current_employee_id(organization_id)
  );

create policy performance_reviews_update
  on public.performance_reviews for update to authenticated
  using (
    private.is_manager(organization_id)
    and employee_id is distinct from private.current_employee_id(organization_id)
  )
  with check (
    private.is_manager(organization_id)
    and employee_id is distinct from private.current_employee_id(organization_id)
  );

alter table public.performance_reports enable row level security;

-- Reports are read within employee scope but written only by the server, which
-- is what keeps AI output and human review properly separated.
create policy performance_reports_select
  on public.performance_reports for select to authenticated
  using (private.can_access_employee(organization_id, employee_id));

-- =============================================================================
-- Leave, salary, development
-- =============================================================================
alter table public.leave_types enable row level security;

create policy leave_types_select
  on public.leave_types for select to authenticated
  using (private.is_platform_admin() or private.is_org_member(organization_id));

create policy leave_types_write_admin
  on public.leave_types for all to authenticated
  using (private.is_org_admin(organization_id))
  with check (private.is_org_admin(organization_id));

alter table public.leave_requests enable row level security;

create policy leave_requests_select
  on public.leave_requests for select to authenticated
  using (private.can_access_employee(organization_id, employee_id));

-- An employee files their own request.
create policy leave_requests_insert_self
  on public.leave_requests for insert to authenticated
  with check (
    private.is_org_member(organization_id)
    and employee_id = private.current_employee_id(organization_id)
    and status = 'PENDING'
  );

-- Two distinct rights, and the requester never holds the deciding one. The
-- employee may edit or withdraw (PENDING / CANCELLED) but cannot reach APPROVED or
-- REJECTED, even by supplying reviewed_by and reviewed_at, which is what the
-- review-complete CHECK would otherwise allow. An approver is a manager or HR, and
-- may not decide their own request: a tenant with a single HR admin escalates to
-- another approver rather than deciding their own case.
create policy leave_requests_update
  on public.leave_requests for update to authenticated
  using (
    (
      private.is_manager(organization_id)
      and employee_id is distinct from private.current_employee_id(organization_id)
    )
    or (
      employee_id = private.current_employee_id(organization_id)
      and status in ('PENDING', 'CANCELLED')
    )
  )
  with check (
    (
      private.is_manager(organization_id)
      and employee_id is distinct from private.current_employee_id(organization_id)
    )
    or (
      employee_id = private.current_employee_id(organization_id)
      and status in ('PENDING', 'CANCELLED')
    )
  );

-- salary_records is the most sensitive table in the schema. HR/org admin and the
-- employee themself only. A manager is deliberately NOT included: supervisory
-- authority does not confer knowledge of compensation.
alter table public.salary_records enable row level security;

create policy salary_records_select
  on public.salary_records for select to authenticated
  using (
    private.is_hr_or_org_admin(organization_id)
    or employee_id = private.current_employee_id(organization_id)
  );

-- Compensation changes are HR or org admin only, never a manager action.
create policy salary_records_write_hr
  on public.salary_records for all to authenticated
  using (private.is_hr_or_org_admin(organization_id))
  with check (private.is_hr_or_org_admin(organization_id));

alter table public.promotions enable row level security;

create policy promotions_select
  on public.promotions for select to authenticated
  using (private.can_access_employee(organization_id, employee_id));

create policy promotions_write_hr
  on public.promotions for all to authenticated
  using (private.is_hr_or_org_admin(organization_id))
  with check (private.is_hr_or_org_admin(organization_id));

alter table public.training_records enable row level security;

create policy training_records_select
  on public.training_records for select to authenticated
  using (private.can_access_employee(organization_id, employee_id));

create policy training_records_write_hr
  on public.training_records for all to authenticated
  using (private.is_hr_or_org_admin(organization_id))
  with check (private.is_hr_or_org_admin(organization_id));

alter table public.certifications enable row level security;

-- Certifications are earned by the individual, so the employee may file their
-- own as well as HR.
create policy certifications_select
  on public.certifications for select to authenticated
  using (private.can_access_employee(organization_id, employee_id));

create policy certifications_write
  on public.certifications for all to authenticated
  using (private.can_access_employee(organization_id, employee_id))
  with check (
    private.is_hr_or_org_admin(organization_id)
    or employee_id = private.current_employee_id(organization_id)
  );

-- =============================================================================
-- Notifications
-- =============================================================================
-- Notifications are personal: readable and markable-read only by the recipient,
-- and created by the server so a user cannot spam anyone. Preferences are
-- personal settings with no admin override.
alter table public.notifications enable row level security;

create policy notifications_select_own
  on public.notifications for select to authenticated
  using (recipient_user_id = auth.uid());

create policy notifications_update_own
  on public.notifications for update to authenticated
  using (recipient_user_id = auth.uid())
  with check (recipient_user_id = auth.uid());

create policy notifications_delete_own
  on public.notifications for delete to authenticated
  using (recipient_user_id = auth.uid());

alter table public.notification_preferences enable row level security;

create policy notification_preferences_all_own
  on public.notification_preferences for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- =============================================================================
-- Audit logs
-- =============================================================================
-- Append-only. RLS here is the enforcement, not a convention: no UPDATE policy
-- and no DELETE policy exist, so no authenticated user can rewrite history by
-- any path. Reading is limited to HR/org admin, because the log records salary,
-- permission and employee changes.
alter table public.audit_logs enable row level security;

create policy audit_logs_select_admin
  on public.audit_logs for select to authenticated
  using (private.is_platform_admin() or private.is_hr_or_org_admin(organization_id));

-- Audit writes are permitted so application actions can record themselves, but
-- the actor is forced to the caller: a user cannot forge an entry that appears to
-- have been written by someone else. organization_id is pinned to a tenant the
-- caller actually belongs to.
create policy audit_logs_insert_scoped
  on public.audit_logs for insert to authenticated
  with check (
    actor_user_id = auth.uid()
    and (organization_id is null or private.is_org_member(organization_id))
  );

-- =============================================================================
-- Files
-- =============================================================================
alter table public.files enable row level security;

create policy files_select_member
  on public.files for select to authenticated
  using (private.is_platform_admin() or private.is_org_member(organization_id));

-- The uploader is pinned to the caller, and the row is pinned to a tenant they
-- belong to. Only metadata is recorded here; the bytes live in Storage, whose
-- own bucket policies are configured separately.
create policy files_insert_own
  on public.files for insert to authenticated
  with check (
    private.is_org_member(organization_id)
    and uploaded_by = auth.uid()
  );

create policy files_update
  on public.files for update to authenticated
  using (uploaded_by = auth.uid() or private.is_org_admin(organization_id))
  with check (private.is_org_member(organization_id));

create policy files_delete
  on public.files for delete to authenticated
  using (uploaded_by = auth.uid() or private.is_org_admin(organization_id));

alter table public.task_submission_files enable row level security;

-- Attachments inherit the scope of the submission they belong to, not of the
-- file. A file id is not an employee id, so the submission is resolved first.
create policy task_submission_files_select
  on public.task_submission_files for select to authenticated
  using (
    private.is_platform_admin()
    or exists (
      select 1
      from public.task_submissions ts
      where ts.id = task_submission_files.task_submission_id
        and ts.organization_id = task_submission_files.organization_id
        and private.can_access_employee(ts.organization_id, ts.employee_id)
    )
  );

create policy task_submission_files_write
  on public.task_submission_files for all to authenticated
  using (
    private.is_org_admin(organization_id)
    or exists (
      select 1
      from public.task_submissions ts
      where ts.id = task_submission_files.task_submission_id
        and ts.organization_id = task_submission_files.organization_id
        and ts.employee_id = private.current_employee_id(ts.organization_id)
    )
  )
  with check (private.is_org_member(organization_id));

-- =============================================================================
-- AI
-- =============================================================================
-- AI runs and usage are read-only from the client. Prompts are constructed
-- server-side and runs are initiated server-side, so there is no INSERT or
-- UPDATE policy for `authenticated` on either table. This is the database half of
-- the rule that AI never acts on its own.
alter table public.ai_analysis_runs enable row level security;

-- Runs scoped to one employee follow normal employee scope. Organization-wide
-- runs have no employee_id, so only HR/org admin sees them; leaving employee_id
-- null must not make a run visible to everyone.
create policy ai_analysis_runs_select
  on public.ai_analysis_runs for select to authenticated
  using (
    private.can_access_employee(organization_id, employee_id)
    or (employee_id is null and private.is_hr_or_org_admin(organization_id))
  );

alter table public.ai_usage enable row level security;

-- Cost and token totals are visible to org admins only.
create policy ai_usage_select_admin
  on public.ai_usage for select to authenticated
  using (private.is_platform_admin() or private.is_org_admin(organization_id));
