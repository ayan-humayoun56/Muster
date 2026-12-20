-- =============================================================================
-- Muster — 006: tasks
-- =============================================================================
-- tasks                the unit of work
-- task_assignments     many-to-many, so a task can have several assignees
-- task_submissions     evidence submitted for approval
-- task_comments        discussion
-- task_dependencies   "A blocks B"
-- task_activity        append-only history / evidence layer for analytics
-- =============================================================================

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,

  title text not null,
  description text,
  priority public.task_priority not null default 'MEDIUM',
  status public.task_status not null default 'NOT_STARTED',
  frequency public.task_frequency not null default 'ONE_TIME',

  start_date date,
  due_date date,

  created_by uuid references auth.users (id) on delete set null,
  -- NULL when the author has no linked account (e.g. HR-entered work).
  created_by_employee_id uuid,
  department_id uuid,
  branch_id uuid,
  requires_approval boolean not null default false,
  -- NULL for a template-level recurring task; set on generated occurrences.
  parent_task_id uuid,

  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Target for composite tenant-safe foreign keys from child tables.
  constraint tasks_org_id_key unique (organization_id, id),

  constraint tasks_title_not_blank check (char_length(btrim(title)) > 0),
  constraint tasks_dates_ordered check (due_date is null or start_date is null or due_date >= start_date),
  -- A completed task must record when it completed.
  constraint tasks_completion_consistent check (
    (status = 'COMPLETED' and completed_at is not null) or (status <> 'COMPLETED' and completed_at is null)),
  constraint tasks_submission_requires_approval check (
    status <> 'SUBMITTED' or requires_approval),
  constraint tasks_employee_fkey
    foreign key (organization_id, created_by_employee_id)
    references public.employees (organization_id, id) on delete set null (created_by_employee_id),
  constraint tasks_department_fkey
    foreign key (organization_id, department_id)
    references public.departments (organization_id, id) on delete set null (department_id),
  constraint tasks_branch_fkey
    foreign key (organization_id, branch_id)
    references public.branches (organization_id, id) on delete set null (branch_id),
  constraint tasks_parent_fkey
    foreign key (organization_id, parent_task_id)
    references public.tasks (organization_id, id) on delete set null (parent_task_id),
  constraint tasks_no_self_parent check (parent_task_id is null or parent_task_id <> id)
);

comment on column public.tasks.parent_task_id is
  'Set on occurrences generated from a recurring template task.';
comment on table public.tasks is
  'Unit of work. Recurring occurrences are generated server-side by a scheduled job, never in the browser.';

-- Board and list queries always filter by tenant and often by status.
create index tasks_org_status_idx
  on public.tasks (organization_id, status);
create index tasks_org_due_idx
  on public.tasks (organization_id, due_date)
  where due_date is not null;
create index tasks_org_department_idx
  on public.tasks (organization_id, department_id)
  where department_id is not null;
create index tasks_org_branch_idx
  on public.tasks (organization_id, branch_id)
  where branch_id is not null;
-- Overdue-task queries.
create index tasks_org_open_overdue_idx
  on public.tasks (organization_id, due_date)
  where status in ('NOT_STARTED', 'IN_PROGRESS', 'BLOCKED', 'REJECTED');
create index tasks_parent_idx
  on public.tasks (parent_task_id)
  where parent_task_id is not null;

create trigger tasks_set_updated_at
  before update on public.tasks
  for each row execute function private.set_updated_at();

-- =============================================================================
-- task_assignments — supports multiple assignees per task
-- =============================================================================
create table public.task_assignments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  task_id uuid not null,
  employee_id uuid not null,
  assigned_by uuid references auth.users (id) on delete set null,
  assigned_at timestamptz not null default now(),
  created_at timestamptz not null default now(),

  constraint task_assignments_task_employee_key unique (task_id, employee_id),
  constraint task_assignments_task_fkey
    foreign key (organization_id, task_id)
    references public.tasks (organization_id, id) on delete cascade,
  constraint task_assignments_employee_fkey
    foreign key (organization_id, employee_id)
    references public.employees (organization_id, id) on delete cascade
);

create index task_assignments_employee_idx
  on public.task_assignments (organization_id, employee_id, assigned_at desc);
create index task_assignments_task_idx
  on public.task_assignments (organization_id, task_id);

-- =============================================================================
-- task_submissions — evidence for approval
-- =============================================================================
create table public.task_submissions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  task_id uuid not null,
  employee_id uuid not null,
  submitted_at timestamptz not null default now(),
  submission_note text,
  status public.task_submission_status not null default 'PENDING',
  -- Submission content is a file reference set, not inline binary data. The
  -- link lives in task_submission_files (migration 009) so every attachment is
  -- a real, tenant-checked foreign key rather than an unconstrained array.
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  review_comment text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint task_submissions_task_fkey
    foreign key (organization_id, task_id)
    references public.tasks (organization_id, id) on delete cascade,
  constraint task_submissions_employee_fkey
    foreign key (organization_id, employee_id)
    references public.employees (organization_id, id) on delete cascade,
  constraint task_submissions_review_complete check (
    status = 'PENDING' or (reviewed_by is not null and reviewed_at is not null)),
  -- A reviewed submission must carry a reviewer comment when changes are asked for.
  constraint task_submissions_changes_requested_has_comment check (
    status <> 'CHANGES_REQUESTED' or (review_comment is not null and char_length(btrim(review_comment)) > 0))
);

comment on table public.task_submissions is
  'Work submitted for verification. A submitter may not review their own submission: employee_id and reviewed_by are different id spaces, so this is enforced by the review RLS policy rather than a CHECK constraint (CHECK cannot contain subqueries).';

-- One pending submission per employee per task keeps the review queue unambiguous.
create unique index task_submissions_one_pending_per_employee
  on public.task_submissions (task_id, employee_id)
  where status = 'PENDING';
create index task_submissions_task_idx
  on public.task_submissions (organization_id, task_id, submitted_at desc);
create index task_submissions_employee_idx
  on public.task_submissions (organization_id, employee_id, submitted_at desc);
-- Manager review queue.
create index task_submissions_review_queue_idx
  on public.task_submissions (organization_id, submitted_at)
  where status = 'PENDING';

create trigger task_submissions_set_updated_at
  before update on public.task_submissions
  for each row execute function private.set_updated_at();

-- =============================================================================
-- task_comments
-- =============================================================================
create table public.task_comments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  task_id uuid not null,
  author_employee_id uuid,
  -- Set when the author has a linked auth identity; drives comment visibility.
  author_user_id uuid references auth.users (id) on delete set null,
  content text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint task_comments_content_not_blank check (char_length(btrim(content)) > 0),
  constraint task_comments_task_fkey
    foreign key (organization_id, task_id)
    references public.tasks (organization_id, id) on delete cascade,
  constraint task_comments_author_fkey
    foreign key (organization_id, author_employee_id)
    references public.employees (organization_id, id) on delete set null (author_employee_id)
);

create index task_comments_task_idx
  on public.task_comments (organization_id, task_id, created_at);

create trigger task_comments_set_updated_at
  before update on public.task_comments
  for each row execute function private.set_updated_at();

-- =============================================================================
-- task_dependencies — "A blocks B"
-- =============================================================================
create table public.task_dependencies (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  -- The task that must finish first.
  blocking_task_id uuid not null,
  -- The task that is blocked.
  blocked_task_id uuid not null,
  created_at timestamptz not null default now(),

  -- Duplicate pairs are rejected.
  constraint task_dependencies_pair_key unique (blocking_task_id, blocked_task_id),
  constraint task_dependencies_no_self check (blocking_task_id <> blocked_task_id),
  constraint task_dependencies_blocking_fkey
    foreign key (organization_id, blocking_task_id)
    references public.tasks (organization_id, id) on delete cascade,
  constraint task_dependencies_blocked_fkey
    foreign key (organization_id, blocked_task_id)
    references public.tasks (organization_id, id) on delete cascade
);

comment on table public.task_dependencies is
  'Directed blocking relationships. Self-dependencies and duplicate pairs are rejected. Cycle detection across longer chains belongs to the service layer.';

create index task_dependencies_blocked_idx
  on public.task_dependencies (organization_id, blocked_task_id);

-- =============================================================================
-- task_activity — append-only history
-- =============================================================================
-- No updated_at and no status column: rows are never mutated. This is the
-- evidence layer analytics reads, so it must be complete even when the task
-- itself is later edited or cancelled.
-- =============================================================================
create table public.task_activity (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  task_id uuid not null,
  actor_user_id uuid references auth.users (id) on delete set null,
  activity_type public.task_activity_type not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),

  constraint task_activity_task_fkey
    foreign key (organization_id, task_id)
    references public.tasks (organization_id, id) on delete cascade,
  constraint task_activity_metadata_is_object check (jsonb_typeof(metadata) = 'object')
);

comment on table public.task_activity is
  'Append-only task history. No UPDATE or DELETE policy is granted, so the trail cannot be rewritten by ordinary users.';

create index task_activity_task_idx
  on public.task_activity (organization_id, task_id, created_at);
create index task_activity_org_type_idx
  on public.task_activity (organization_id, activity_type, created_at desc);
