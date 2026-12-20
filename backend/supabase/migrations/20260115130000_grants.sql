-- =============================================================================
-- Muster — 013: table and default privileges
-- =============================================================================
-- Supabase's stock configuration grants broad privileges on everything in the
-- public schema to anon and authenticated. That is the wrong default for this
-- application, so this migration revokes first and then re-grants the minimum.
--
-- Two properties are deliberate:
--
--   1. Revoke-then-grant, not grant-on-top. Anything not named below ends up
--      with no privilege at all, so a newly added table is unreachable until
--      someone decides it should not be.
--
--   2. Default privileges are also revoked, so a future migration that creates a
--      table does not silently re-inherit the over-broad Supabase default. New
--      tables fail closed.
--
-- Table privileges are only the outer gate. Row visibility is decided by the RLS
-- policies in migration 012, and it is those policies that carry the security
-- meaning. Grants decide "may this role attempt the operation at all".
-- =============================================================================

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

-- Future tables and sequences get nothing by default.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;

-- =============================================================================
-- Read access
-- =============================================================================
-- Granted only where migration 012 defines a SELECT policy. `anon` is granted
-- nothing at all, so an unauthenticated request cannot read any application data.
grant select on
  public.organizations,
  public.user_profiles,
  public.platform_admins,
  public.organization_members,
  public.branches,
  public.departments,
  public.employees,
  public.employee_employment_history,
  public.audit_logs,
  public.attendance_settings,
  public.attendance_events,
  public.attendance_records,
  public.attendance_corrections,
  public.tasks,
  public.task_assignments,
  public.task_submissions,
  public.task_comments,
  public.task_dependencies,
  public.task_activity,
  public.goals,
  public.kpis,
  public.employee_kpis,
  public.feedback,
  public.performance_reviews,
  public.performance_reports,
  public.leave_types,
  public.leave_requests,
  public.salary_records,
  public.promotions,
  public.training_records,
  public.certifications,
  public.notifications,
  public.notification_preferences,
  public.files,
  public.task_submission_files,
  public.ai_analysis_runs,
  public.ai_usage
to authenticated;

-- =============================================================================
-- INSERT
-- =============================================================================
grant insert on
  public.user_profiles,
  public.organization_members,
  public.branches,
  public.departments,
  public.employees,
  public.employee_employment_history,
  public.attendance_corrections,
  public.tasks,
  public.task_assignments,
  public.task_submissions,
  public.task_comments,
  public.task_dependencies,
  public.goals,
  public.kpis,
  public.employee_kpis,
  public.feedback,
  public.performance_reviews,
  public.leave_types,
  public.leave_requests,
  public.salary_records,
  public.promotions,
  public.training_records,
  public.certifications,
  public.notification_preferences,
  public.files,
  public.task_submission_files,
  public.audit_logs
to authenticated;

-- =============================================================================
-- UPDATE
-- =============================================================================
grant update on
  public.organizations,
  public.user_profiles,
  public.organization_members,
  public.branches,
  public.departments,
  public.employees,
  public.tasks,
  public.task_assignments,
  public.task_submissions,
  public.task_comments,
  public.task_dependencies,
  public.goals,
  public.kpis,
  public.employee_kpis,
  public.performance_reviews,
  public.leave_requests,
  public.salary_records,
  public.promotions,
  public.training_records,
  public.certifications,
  public.notifications,
  public.notification_preferences,
  public.files
to authenticated;

-- =============================================================================
-- DELETE
-- =============================================================================
-- Note what is absent. There is no DELETE grant on attendance_records,
-- attendance_corrections, attendance_events, employee_employment_history,
-- task_activity, task_submissions, feedback, or audit_logs: those are history,
-- and history is corrected by appending, never by deleting.
grant delete on
  public.organization_members,
  public.branches,
  public.departments,
  public.employees,
  public.tasks,
  public.task_assignments,
  public.task_comments,
  public.task_dependencies,
  public.goals,
  public.kpis,
  public.employee_kpis,
  public.leave_types,
  public.leave_requests,
  public.salary_records,
  public.promotions,
  public.training_records,
  public.certifications,
  public.notifications,
  public.notification_preferences,
  public.files,
  public.task_submission_files
to authenticated;

-- =============================================================================
-- Server-side role
-- =============================================================================
-- service_role bypasses RLS, so it needs every table. It is used only by trusted
-- server code: scheduled jobs, device webhooks, AI runs and attendance ingestion.
-- It must never be used to answer a user request, because doing so would bypass
-- the entire authorization model.
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant all on all tables in schema private to service_role;

-- =============================================================================
-- Private schema is not client-facing
-- =============================================================================
-- The helpers in `private` are executable by the two application roles only, and
-- are not part of any exposed API surface. anon is excluded outright.
revoke all on schema private from anon;
revoke all on all functions in schema private from anon;
