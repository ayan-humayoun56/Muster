-- =============================================================================
-- Muster — 001: extensions, shared helpers and enumerated types
-- =============================================================================
-- Enums are used only where a value has a genuinely closed lifecycle that the
-- application must branch on. Anything expected to become tenant-configurable
-- (audit actions, file entity types, AI report types) is stored as text instead,
-- so new values never require a schema migration.
--
-- Note on `platform_super_admin`: it exists as a membership_role value because
-- the documented RBAC model lists it, but holding the role grants NO access by
-- itself. Platform-level access additionally requires an explicit row in
-- `platform_admins` (see migration 002). This prevents the role string from
-- becoming a global bypass by accident.
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- Organization and membership
-- -----------------------------------------------------------------------------
create type public.organization_status as enum (
  'ACTIVE',
  'SUSPENDED',
  'ARCHIVED'
);

create type public.membership_status as enum (
  'ACTIVE',
  'INVITED',
  'SUSPENDED',
  'REMOVED'
);

create type public.membership_role as enum (
  'PLATFORM_SUPER_ADMIN',
  'ORGANIZATION_ADMIN',
  'HR_ADMIN',
  'MANAGER',
  'EMPLOYEE'
);

-- -----------------------------------------------------------------------------
-- Employees and employment history
-- -----------------------------------------------------------------------------
create type public.employee_status as enum (
  'ACTIVE',
  'ON_LEAVE',
  'SUSPENDED',
  'INACTIVE',
  'TERMINATED'
);

-- Vocabulary follows the Technical Requirements Document section 19 so that the
-- period-based history rows below can also be labelled with a change reason.
create type public.employment_history_event_type as enum (
  'JOINED',
  'DEPARTMENT_CHANGE',
  'BRANCH_CHANGE',
  'ROLE_CHANGE',
  'PROMOTION',
  'SALARY_CHANGE',
  'STATUS_CHANGE',
  'LEAVE',
  'TERMINATION',
  'CORRECTION'
);

-- -----------------------------------------------------------------------------
-- Attendance
-- -----------------------------------------------------------------------------
create type public.attendance_event_type as enum (
  'CHECK_IN',
  'CHECK_OUT'
);

create type public.attendance_source as enum (
  'WEB',
  'MOBILE',
  'QR',
  'BIOMETRIC',
  'ADMIN_CORRECTION',
  'API'
);

create type public.attendance_status as enum (
  'PRESENT',
  'LATE',
  'ABSENT',
  'HALF_DAY',
  'LEAVE',
  'EARLY_DEPARTURE',
  'MISSING_CHECKOUT'
);

create type public.attendance_correction_status as enum (
  'NONE',
  'PENDING',
  'APPROVED',
  'REJECTED'
);

-- -----------------------------------------------------------------------------
-- Tasks
-- -----------------------------------------------------------------------------
create type public.task_status as enum (
  'NOT_STARTED',
  'IN_PROGRESS',
  'SUBMITTED',
  'COMPLETED',
  'BLOCKED',
  'REJECTED',
  'CANCELLED'
);

create type public.task_priority as enum (
  'LOW',
  'MEDIUM',
  'HIGH',
  'URGENT'
);

create type public.task_frequency as enum (
  'ONE_TIME',
  'DAILY',
  'WEEKLY',
  'MONTHLY'
);

create type public.task_submission_status as enum (
  'PENDING',
  'APPROVED',
  'REJECTED',
  'CHANGES_REQUESTED'
);

create type public.task_activity_type as enum (
  'TASK_CREATED',
  'TASK_ASSIGNED',
  'TASK_UNASSIGNED',
  'TASK_STARTED',
  'TASK_UPDATED',
  'TASK_SUBMITTED',
  'TASK_APPROVED',
  'TASK_REJECTED',
  'TASK_COMPLETED',
  'TASK_CANCELLED',
  'DEADLINE_CHANGED',
  'PRIORITY_CHANGED',
  'COMMENT_ADDED',
  'DEPENDENCY_ADDED'
);

-- -----------------------------------------------------------------------------
-- Goals, KPIs, performance
-- -----------------------------------------------------------------------------
create type public.goal_status as enum (
  'NOT_STARTED',
  'IN_PROGRESS',
  'ON_TRACK',
  'AT_RISK',
  'COMPLETED',
  'CANCELLED'
);

create type public.kpi_measurement_type as enum (
  'NUMERIC',
  'PERCENTAGE',
  'BOOLEAN',
  'TEXT'
);

create type public.performance_review_status as enum (
  'DRAFT',
  'SUBMITTED',
  'ACKNOWLEDGED',
  'FINALIZED'
);

create type public.feedback_type as enum (
  'PRAISE',
  'CONSTRUCTIVE',
  'PEER',
  'MANAGER',
  'SELF'
);

-- Visibility is the primary access control for feedback. RESTRICTED feedback is
-- visible to HR/admin and the named author only; it must never reach peers.
create type public.feedback_visibility as enum (
  'MANAGERS',
  'HR_ONLY',
  'RESTRICTED'
);

-- -----------------------------------------------------------------------------
-- Leave
-- -----------------------------------------------------------------------------
create type public.leave_request_status as enum (
  'PENDING',
  'APPROVED',
  'REJECTED',
  'CANCELLED'
);

-- -----------------------------------------------------------------------------
-- Notifications
-- -----------------------------------------------------------------------------
create type public.notification_status as enum (
  'PENDING',
  'SENT',
  'DELIVERED',
  'FAILED',
  'READ'
);

create type public.notification_type as enum (
  'TASK_ASSIGNED',
  'TASK_DUE',
  'TASK_OVERDUE',
  'TASK_APPROVED',
  'TASK_REJECTED',
  'ATTENDANCE_REMINDER',
  'MISSING_CHECKOUT',
  'LEAVE_REQUESTED',
  'LEAVE_APPROVED',
  'LEAVE_REJECTED',
  'PERFORMANCE_REPORT_READY',
  'DAILY_MUSTER_READY'
);

-- -----------------------------------------------------------------------------
-- AI
-- -----------------------------------------------------------------------------
create type public.ai_run_status as enum (
  'QUEUED',
  'RUNNING',
  'COMPLETED',
  'FAILED',
  'CANCELLED'
);
