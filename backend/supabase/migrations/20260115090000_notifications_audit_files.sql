-- =============================================================================
-- Muster — 009: notifications, audit logs, files
-- =============================================================================

-- =============================================================================
-- notifications
-- =============================================================================
-- Keyed to recipient_user_id (an auth identity) rather than employee_id, because
-- a notification may need to reach a user who has no employee record, such as an
-- organization admin. Delivery state is tracked per notification for idempotency:
-- a retried job must not send twice.
-- =============================================================================
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  recipient_user_id uuid not null references auth.users (id) on delete cascade,
  notification_type public.notification_type not null,
  title text not null,
  body text,
  status public.notification_status not null default 'PENDING',
  -- Optional deep link into the application.
  action_url text,
  -- Stable key derived from the triggering event, so a retried job that produces
  -- the same notification twice is deduplicated by the database.
  idempotency_key text,
  read_at timestamptz,
  created_at timestamptz not null default now(),

  constraint notifications_title_not_blank check (char_length(btrim(title)) > 0),
  -- READ is only a valid terminal state once the notification was delivered.
  constraint notifications_read_requires_delivery
    check (status <> 'READ' or read_at is not null)
);

comment on table public.notifications is
  'In-app notifications. idempotency_key makes notification delivery safe to retry.';

create unique index notifications_idempotency_key
  on public.notifications (organization_id, recipient_user_id, idempotency_key)
  where idempotency_key is not null;
create index notifications_recipient_idx
  on public.notifications (recipient_user_id, created_at desc);
-- Unread badge query.
create index notifications_recipient_unread_idx
  on public.notifications (recipient_user_id, created_at desc)
  where status <> 'READ';
-- Delivery worker queue.
create index notifications_delivery_queue_idx
  on public.notifications (organization_id, created_at)
  where status = 'PENDING';

-- =============================================================================
-- notification_preferences
-- =============================================================================
-- Per user, per notification type, per channel. A missing row means "use the
-- default", so a new notification type does not require backfilling rows.
-- =============================================================================
create table public.notification_preferences (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  notification_type public.notification_type not null,
  in_app_enabled boolean not null default true,
  email_enabled boolean not null default true,
  updated_at timestamptz not null default now(),

  constraint notification_preferences_unique
    unique (organization_id, user_id, notification_type)
);

create index notification_preferences_user_idx
  on public.notification_preferences (organization_id, user_id);

create trigger notification_preferences_set_updated_at
  before update on public.notification_preferences
  for each row execute function private.set_updated_at();

-- =============================================================================
-- audit_logs — append-only, security critical
-- =============================================================================
-- No updated_at. No status column. Rows are never mutated or deleted: RLS grants
-- INSERT and SELECT only, so there is deliberately no UPDATE or DELETE policy.
-- Retention is handled by archive/partition strategy, not by row deletion.
--
-- `action` is text rather than an enum because the set of auditable actions is
-- expected to keep growing; a new action must never require a migration.
-- =============================================================================
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations (id) on delete cascade,
  -- NULL for platform-level events that are not tenant-scoped.
  actor_user_id uuid references auth.users (id) on delete set null,
  -- Role the actor held when the action occurred, so the log stays meaningful
  -- after a role change.
  actor_role public.membership_role,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,

  -- Set when the action originated from an AI run, for traceability.
  ai_analysis_run_id uuid,
  created_at timestamptz not null default now(),

  constraint audit_logs_action_not_blank check (char_length(btrim(action)) > 0),
  constraint audit_logs_entity_type_not_blank check (char_length(btrim(entity_type)) > 0),
  constraint audit_logs_metadata_is_object check (jsonb_typeof(metadata) = 'object')
);

comment on table public.audit_logs is
  'Append-only audit trail. RLS intentionally provides no UPDATE or DELETE policy, so the log cannot be rewritten by any ordinary user.';

create index audit_logs_org_created_idx
  on public.audit_logs (organization_id, created_at desc);
create index audit_logs_entity_idx
  on public.audit_logs (organization_id, entity_type, entity_id, created_at desc);
create index audit_logs_actor_idx
  on public.audit_logs (organization_id, actor_user_id, created_at desc);
create index audit_logs_action_idx
  on public.audit_logs (organization_id, action, created_at desc);
create index audit_logs_ai_run_idx
  on public.audit_logs (ai_analysis_run_id)
  where ai_analysis_run_id is not null;

-- =============================================================================
-- files — metadata only; bytes live in Supabase Storage
-- =============================================================================
create table public.files (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  uploaded_by uuid references auth.users (id) on delete set null,
  uploaded_by_employee_id uuid,
  -- Free-form so a new owning entity type needs no migration.
  entity_type text not null,
  entity_id uuid,
  storage_bucket text not null,
  storage_path text not null,
  file_name text not null,
  mime_type text,
  file_size bigint,
  created_at timestamptz not null default now(),

  -- Target for composite tenant-safe foreign keys, e.g. task_submissions.
  constraint files_org_id_key unique (organization_id, id),

  constraint files_entity_type_not_blank check (char_length(btrim(entity_type)) > 0),
  constraint files_file_name_not_blank check (char_length(btrim(file_name)) > 0),
  constraint files_storage_path_not_blank check (char_length(btrim(storage_path)) > 0),
  constraint files_size_non_negative check (file_size is null or file_size >= 0),
  -- One object per bucket path.
  constraint files_bucket_path_key unique (storage_bucket, storage_path),
  constraint files_employee_fkey
    foreign key (organization_id, uploaded_by_employee_id)
    references public.employees (organization_id, id) on delete set null (uploaded_by_employee_id)
);

comment on table public.files is
  'Metadata for objects in Supabase Storage. File bytes are never stored in PostgreSQL.';
comment on column public.files.entity_type is
  'Owning entity, e.g. TASK_SUBMISSION, EMPLOYEE_DOCUMENT, CERTIFICATION. Text because new owning types are expected.';

create index files_entity_idx
  on public.files (organization_id, entity_type, entity_id);
create index files_uploader_idx
  on public.files (organization_id, uploaded_by, created_at desc);

-- task_submissions needs the composite unique key targeted by the join table
-- below, so it is added before that table is created.
alter table public.task_submissions
  add constraint task_submissions_org_id_key unique (organization_id, id);

-- =============================================================================
-- task_submission_files — attachments for a submission
-- =============================================================================
-- A join table rather than an array column on task_submissions: PostgreSQL
-- cannot enforce a foreign key over array elements, so an array would leave
-- attachment references unvalidated. This keeps every attachment tenant-checked.
-- =============================================================================
create table public.task_submission_files (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  task_submission_id uuid not null,
  file_id uuid not null,
  created_at timestamptz not null default now(),

  constraint task_submission_files_pair_key unique (task_submission_id, file_id),
  constraint task_submission_files_submission_fkey
    foreign key (organization_id, task_submission_id)
    references public.task_submissions (organization_id, id) on delete cascade,
  constraint task_submission_files_file_fkey
    foreign key (organization_id, file_id)
    references public.files (organization_id, id) on delete cascade
);

create index task_submission_files_submission_idx
  on public.task_submission_files (organization_id, task_submission_id);

-- Resolve the file references stored on certification and training records.
alter table public.training_records
  add constraint training_records_certificate_fkey
  foreign key (organization_id, certificate_file_id)
  references public.files (organization_id, id) on delete set null (certificate_file_id);

alter table public.certifications
  add constraint certifications_document_fkey
  foreign key (organization_id, document_file_id)
  references public.files (organization_id, id) on delete set null (document_file_id);
