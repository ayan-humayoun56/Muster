# **MUSTER**

## **Technical Requirements Document**

**Product:** Muster  
**Tagline:** *Call the roll. Run the day.*  
**Document Type:** Technical Requirements Document  
**Version:** 1.0  
**Status:** Draft for Implementation  
**Product Category:** Workforce Management & Performance Intelligence SaaS  
**Architecture:** Multi-tenant SaaS  
**Development Approach:** AI-assisted / vibe-coded  
**Primary Development Environment:** Modern TypeScript ecosystem  
**Initial Deployment:** Single organization pilot  
**Long-term Deployment:** Multi-tenant SaaS

---

# **1\. Technical Vision**

Muster is a multi-tenant workforce operations platform that centralizes:

* Employee management  
* Attendance  
* Check-in / check-out  
* Task assignment  
* Task execution  
* Task evidence  
* Daily operational reporting  
* Notifications  
* Employee history  
* Performance analytics  
* AI-assisted performance reporting  
* Leave management  
* Goals and KPIs  
* Feedback  
* HR records  
* Audit trails

The technical architecture must support the product evolving from:

**Single clinic → Multi-branch organization → Multiple organizations → SaaS platform**

without requiring a fundamental rewrite.

The system should also be designed specifically for **AI-assisted development**.

This means the architecture should favor:

* TypeScript  
* clear folder structures  
* small modules  
* predictable naming  
* explicit interfaces  
* schema validation  
* generated database types  
* automated tests  
* conventional patterns  
* minimal unnecessary abstraction  
* well-documented business rules

The objective is not to build the most technologically complicated architecture.

The objective is:

> **Build the simplest architecture that can safely support Muster's product requirements and scale with the product.**

---

# **2\. Architecture Principles**

## **2.1 TypeScript-first**

TypeScript should be used across the application wherever practical.

Primary languages:

* TypeScript  
* SQL  
* CSS  
* minimal Bash for tooling

Avoid introducing multiple backend languages unless a future requirement genuinely requires them.

---

## **2.2 Monorepo simplicity**

The initial product should use a single application repository rather than multiple independently deployed services.

Recommended structure:

muster/  
├── app/  
├── components/  
├── features/  
├── lib/  
├── hooks/  
├── types/  
├── tests/  
├── public/  
├── supabase/  
│   ├── migrations/  
│   ├── functions/  
│   ├── seed/  
│   └── tests/  
├── docs/  
├── scripts/  
├── package.json  
├── tsconfig.json  
└── README.md

Do **not** start with microservices.

---

# **3\. Recommended Technology Stack**

## **3.1 Frontend**

### **Framework**

**Next.js \+ React \+ TypeScript**

Use the Next.js App Router.

Next.js provides the full-stack React application foundation and supports server and client components through the App Router.

### **UI**

Recommended:

* Tailwind CSS  
* shadcn/ui  
* Radix UI primitives  
* Lucide icons

Reason:

These tools are widely understood by modern coding agents and allow the application to maintain a consistent design system without creating a huge custom component framework.

---

# **4\. Backend Architecture**

Muster should initially use:

**Next.js application \+ Supabase backend**

rather than creating a separate Express/NestJS backend.

### **Backend responsibilities**

Next.js:

* UI  
* server components  
* server actions where appropriate  
* route handlers  
* application orchestration

Supabase:

* PostgreSQL  
* Authentication  
* Row Level Security  
* Storage  
* Realtime  
* Edge Functions

Supabase provides PostgreSQL as the underlying database and integrates Auth, Storage, Realtime and Edge Functions around it.

---

# **5\. Database**

## **Technology**

**PostgreSQL through Supabase**

PostgreSQL is the source of truth for all core Muster business data.

Do not use:

* MongoDB  
* Firebase Firestore  
* local JSON databases  
* client-side state as the source of truth

for core business records.

---

# **6\. Multi-Tenant Architecture**

This is one of the most important requirements.

Every organization using Muster is a **tenant**.

Example:

Organization A  
 ├── Branch Karachi  
 │    ├── Employee 1  
 │    └── Employee 2  
 │  
 └── Branch Lahore  
      ├── Employee 3  
      └── Employee 4

Organization B  
 └── Branch Islamabad  
      └── Employee 5

Organization A must never be able to retrieve Organization B's data.

---

# **7\. Tenant Isolation**

Every tenant-owned table should contain:

organization\_id UUID

Example:

employees  
\---------  
id  
organization\_id  
user\_id  
employee\_code  
first\_name  
last\_name  
...

The `organization_id` must not be trusted from arbitrary client input.

The authenticated user's organization membership must determine the permitted organization scope.

---

# **8\. Row Level Security**

Supabase PostgreSQL Row Level Security must be a core security boundary.

RLS policies should be enabled on every exposed tenant-owned table.

Supabase explicitly recommends enabling RLS on exposed tables and testing the policies for SELECT, INSERT, UPDATE and DELETE behavior.

Example conceptual policy:

create policy "Users can view employees in their organization"  
on employees  
for select  
to authenticated  
using (  
  organization\_id \= get\_user\_organization\_id(auth.uid())  
);

The exact implementation should be finalized during database implementation.

---

# **9\. Authorization Model**

Muster requires **RBAC \+ organizational scope**.

Basic roles:

platform\_super\_admin  
organization\_admin  
hr\_admin  
manager  
employee

Future:

branch\_manager  
department\_manager  
auditor  
custom\_role

Roles determine capabilities.

Scope determines which records the user can access.

For example:

Manager  
   ↓  
Organization  
   ↓  
Branch  
   ↓  
Department  
   ↓  
Assigned employees

A manager should not automatically receive organization-wide access simply because they have the `manager` role.

---

# **10\. Authorization Layers**

Authorization should exist at multiple layers.

## **Layer 1 — UI**

Hide functionality the user cannot use.

Example:

Employee should not see:

Admin Settings  
Salary Records  
Organization Settings

But UI hiding is **not security**.

---

## **Layer 2 — Server**

Server actions / route handlers must validate permissions.

---

## **Layer 3 — Database**

PostgreSQL RLS must enforce data access.

This creates defense in depth.

---

# **11\. Authentication**

Use:

**Supabase Auth**

Initial authentication:

* Email/password  
* Password reset  
* Email verification where appropriate  
* Session management  
* Logout

Supabase Auth supports password, magic link, OTP, social login and SSO, providing room for future authentication expansion.

Future:

* Google  
* Microsoft  
* SSO  
* MFA

---

# **12\. User / Employee Separation**

Do not treat authentication users and employee records as the same database concept.

Recommended:

auth.users  
     ↓  
user\_profiles  
     ↓  
employees

A user represents an authenticated account.

An employee represents an organizational workforce record.

This allows an employee to leave the organization while preserving historical records and audit information.

---

# **13\. Core Database Schema**

Initial schema:

organizations  
organization\_members  
branches  
departments

users/profile mapping  
employees  
employee\_employment\_history

attendance\_records  
attendance\_events  
attendance\_corrections

tasks  
task\_assignments  
task\_submissions  
task\_comments  
task\_dependencies

goals  
kpis  
employee\_kpis

leave\_types  
leave\_requests

feedback  
performance\_reviews  
performance\_reports

salary\_records  
promotions  
training\_records  
certifications

notifications  
notification\_preferences

audit\_logs

files  
ai\_analysis\_runs

---

# **14\. Organizations**

organizations

Fields:

id  
name  
slug  
logo\_url  
timezone  
currency  
status  
created\_at  
updated\_at

Possible status:

active  
suspended  
trial  
archived

---

# **15\. Organization Members**

organization\_members

Fields:

id  
organization\_id  
user\_id  
role  
status  
created\_at  
updated\_at

This table connects authenticated users to organizations.

A user may eventually belong to multiple organizations if the SaaS model requires it.

---

# **16\. Branches**

branches

Fields:

id  
organization\_id  
name  
code  
address  
timezone  
status  
created\_at  
updated\_at

---

# **17\. Departments**

departments

Fields:

id  
organization\_id  
branch\_id  
name  
description  
manager\_id  
status  
created\_at  
updated\_at

---

# **18\. Employees**

employees

Core fields:

id  
organization\_id  
user\_id  
employee\_code

first\_name  
last\_name  
email  
phone

job\_title  
department\_id  
branch\_id  
manager\_id

joining\_date  
employment\_status

avatar\_url

created\_at  
updated\_at  
deleted\_at

Do not hard-delete employees by default.

Use soft deletion / archival where appropriate.

---

# **19\. Employment History**

employee\_employment\_history

Records:

employee\_id  
event\_type  
old\_value  
new\_value  
effective\_date  
reason  
created\_by  
created\_at

Possible event types:

joined  
department\_change  
branch\_change  
role\_change  
promotion  
salary\_change  
status\_change  
leave  
termination

---

# **20\. Attendance Architecture**

Attendance should consist of two concepts:

### **Attendance Event**

Immutable-ish event:

CHECK\_IN  
CHECK\_OUT

### **Attendance Record**

Daily interpreted record:

present  
late  
absent  
half\_day  
leave  
early\_departure  
missing\_checkout

This separation makes corrections and auditing easier.

---

# **21\. Attendance Events**

attendance\_events

Fields:

id  
organization\_id  
employee\_id  
event\_type  
timestamp  
source  
metadata  
created\_at

Possible sources:

web  
mobile  
qr  
biometric  
admin\_correction  
api

Future sources should not require redesigning the table.

---

# **22\. Attendance Records**

attendance\_records

Fields:

id  
organization\_id  
employee\_id  
date

check\_in\_at  
check\_out\_at

status

late\_minutes  
worked\_minutes

correction\_status

created\_at  
updated\_at

---

# **23\. Attendance Rules Engine**

Attendance calculations should not be hardcoded throughout the application.

Organization settings should define:

work\_start\_time  
work\_end\_time

grace\_period\_minutes

late\_threshold

half\_day\_threshold

minimum\_work\_minutes

allow\_multiple\_sessions

This makes Muster usable by organizations with different policies.

---

# **24\. Check-In Flow**

Employee  
   ↓  
Authenticated session  
   ↓  
Check-In button  
   ↓  
Server validation  
   ↓  
Determine organization  
   ↓  
Determine employee  
   ↓  
Determine work schedule  
   ↓  
Create attendance event  
   ↓  
Update attendance record  
   ↓  
Return attendance state

The client must never be trusted to determine:

employee\_id  
organization\_id  
attendance status  
late status

The server should derive these values.

---

# **25\. Task System**

Tasks are one of the core product modules.

A task should support:

title  
description  
priority  
deadline  
start\_date

assignee  
assigner

department  
branch

status  
frequency

requires\_approval

---

# **26\. Task Status Machine**

Recommended:

NOT\_STARTED  
     ↓  
IN\_PROGRESS  
     ↓  
SUBMITTED  
     ↓  
COMPLETED

Alternative paths:

IN\_PROGRESS → BLOCKED

SUBMITTED → REJECTED  
REJECTED → IN\_PROGRESS

NOT\_STARTED → CANCELLED  
IN\_PROGRESS → CANCELLED

Task status transitions should be validated server-side.

---

# **27\. Task Frequency**

Support:

ONE\_TIME  
DAILY  
WEEKLY  
MONTHLY

Recurring task generation should eventually be handled by a scheduled job.

Do not create recurring task logic inside React components.

---

# **28\. Task Evidence**

Employees may submit:

text  
link  
file  
image  
document  
comment

Files should be stored using object storage rather than PostgreSQL binary fields.

Recommended:

**Supabase Storage**

Storage access must also respect organization and authorization boundaries.

---

# **29\. Task Approval**

For tasks requiring approval:

Employee  
    ↓  
Submit  
    ↓  
Manager Review  
    ↓  
Approve / Reject / Request Changes

Each action should create a task history event.

---

# **30\. Task History**

Create:

task\_activity

Example:

task\_created  
task\_assigned  
task\_started  
task\_updated  
task\_submitted  
task\_approved  
task\_rejected  
deadline\_changed  
priority\_changed  
comment\_added

This provides the evidence layer for analytics.

---

# **31\. Dashboard Architecture**

Dashboards should not independently calculate business metrics in React.

Recommended architecture:

Database  
   ↓  
SQL views / RPC / server queries  
   ↓  
Server-side aggregation  
   ↓  
Typed API response  
   ↓  
Dashboard UI

This ensures the same calculation is used by:

* Dashboard  
* Daily report  
* AI analysis  
* Analytics  
* Export

---

# **32\. Employee Dashboard**

Required widgets:

Today's attendance  
Check-in/out  
Today's tasks  
Upcoming deadlines  
Overdue tasks  
Task progress  
Goals  
Notifications  
Personal performance summary

---

# **33\. Manager Dashboard**

Required widgets:

Team attendance  
Present  
Late  
Absent  
On leave

Today's tasks  
Completed  
In progress  
Overdue  
Blocked

Pending approvals

Team workload

Recent alerts

---

# **34\. Admin Dashboard**

Organization-level:

Total employees  
Active employees  
Attendance  
Branches  
Departments  
Task performance  
Leave  
Performance trends  
System alerts

All dashboard queries must respect the authenticated user's data scope.

---

# **35\. Analytics Architecture**

Analytics should use reusable metric definitions.

Example:

attendance\_rate  
punctuality\_rate  
task\_completion\_rate  
task\_on\_time\_rate  
overdue\_task\_rate  
average\_lateness  
goal\_completion\_rate

Do not allow different pages to implement different formulas for the same metric.

Create centralized metric functions or SQL views.

---

# **36\. Performance Calculation**

Muster should **not** initially create one magical "employee score."

Instead:

Performance  
├── Attendance  
│   ├── Attendance rate  
│   ├── Punctuality  
│   └── Absence  
│  
├── Tasks  
│   ├── Completion  
│   ├── Timeliness  
│   └── Approval  
│  
├── Goals  
│   └── Progress  
│  
└── Manager Feedback

An overall composite score may be introduced later only if the organization defines a validated methodology.

This avoids turning arbitrary metrics into an apparently objective employee ranking.

---

# **37\. AI Architecture**

AI should be an **analysis layer**, not the source of truth.

Architecture:

Muster Database  
      ↓  
Authorized Metrics  
      ↓  
Context Builder  
      ↓  
AI Analysis Service  
      ↓  
Structured JSON  
      ↓  
Validation  
      ↓  
Human-readable Report  
      ↓  
Manager Review

---

# **38\. AI Provider Abstraction**

Do not hardcode the entire application around one LLM provider.

Use:

AIProvider

with implementations such as:

OpenAIProvider  
AnthropicProvider  
GeminiProvider

This allows changing providers without rewriting the performance system.

---

# **39\. AI Report Input**

The AI should receive structured data such as:

{  
  "employee": {},  
  "attendance": {},  
  "tasks": {},  
  "goals": {},  
  "feedback": {},  
  "leave": {},  
  "workload": {},  
  "period": {}  
}

Avoid dumping the entire database into the model.

Only send the minimum authorized information necessary.

---

# **40\. Structured AI Output**

The model should return structured JSON rather than unrestricted prose.

Example:

{  
  "summary": "...",  
  "attendance\_observations": \[\],  
  "task\_observations": \[\],  
  "positive\_trends": \[\],  
  "areas\_for\_review": \[\],  
  "data\_limitations": \[\],  
  "recommendations": \[\]  
}

The application then renders this JSON into the report UI.

---

# **41\. AI Safety Requirements**

AI must not autonomously:

terminate employee  
reduce salary  
increase salary  
promote employee  
demote employee  
issue disciplinary action  
label employee as dishonest  
label employee as problematic

AI can:

summarize  
identify trends  
surface anomalies  
identify missing information  
suggest questions for manager review

---

# **42\. AI Prompt Security**

Because Muster may eventually provide AI agents with access to enterprise data, AI security must be treated as a first-class engineering concern.

Required protections:

* Server-side prompt construction  
* Structured inputs  
* Output schema validation  
* Prompt injection testing  
* Data access enforcement before AI calls  
* No direct arbitrary SQL from LLM  
* No unrestricted tool access  
* Logging of AI analysis runs  
* Model/provider metadata  
* Token/cost tracking  
* Sensitive-data controls

---

# **43\. AI Analysis Record**

ai\_analysis\_runs

Fields:

id  
organization\_id  
employee\_id  
report\_type  
period\_start  
period\_end

provider  
model

input\_hash  
status

output\_json

created\_by  
created\_at  
completed\_at

Do not necessarily store raw prompts containing sensitive employee information unless there is a defined business need and appropriate privacy controls.

---

# **44\. Notifications Architecture**

Notification types:

TASK\_ASSIGNED  
TASK\_DUE  
TASK\_OVERDUE  
TASK\_APPROVED  
TASK\_REJECTED

ATTENDANCE\_REMINDER  
MISSING\_CHECKOUT

LEAVE\_REQUESTED  
LEAVE\_APPROVED  
LEAVE\_REJECTED

PERFORMANCE\_REPORT\_READY

DAILY\_MUSTER\_READY

---

# **45\. Notification Pipeline**

Business Event  
      ↓  
Notification Service  
      ↓  
Determine recipients  
      ↓  
Check permissions/preferences  
      ↓  
Create notification  
      ↓  
Delivery provider  
      ↓  
Delivery status

---

# **46\. Morning Muster**

The flagship automated report should be called:

# **Morning Muster**

It provides the manager with the current operational picture.

Possible content:

MORNING MUSTER

Team: Dental Operations  
Date: 25 September

ATTENDANCE  
✓ Present: 17  
⚠ Late: 2  
✕ Absent: 1  
Leave: 2

TASKS  
✓ Completed: 34  
→ In Progress: 12  
⚠ Overdue: 4  
Blocked: 2

ATTENTION NEEDED  
• 2 late arrivals  
• 1 missing checkout from yesterday  
• 4 overdue tasks

PROGRESS  
Weekly completion: 82%

The exact terminology and layout should be configurable.

---

# **47\. Scheduled Jobs**

Muster requires scheduled backend jobs for:

* Morning Muster generation  
* Daily summaries  
* Recurring task creation  
* Task deadline reminders  
* Missing checkout detection  
* Monthly performance report generation  
* Notification processing

These should run server-side.

Never depend on a browser being open.

---

# **48\. Scheduling Architecture**

Initial approach:

Vercel Cron  
       ↓  
Secure API / Edge Function  
       ↓  
Muster job  
       ↓  
Postgres

Alternative future infrastructure:

Trigger.dev  
Inngest  
Supabase scheduled functions  
Dedicated worker

The scheduling mechanism should be abstracted enough that it can be replaced later.

---

# **49\. Email**

Initial email provider can be:

* Resend  
* Postmark  
* SendGrid

Recommended starting option:

**Resend**

Use email for:

* Password recovery where applicable  
* Task notifications  
* Daily reports  
* Performance reports  
* Leave decisions

Email delivery must be asynchronous.

---

# **50\. File Storage**

Use:

**Supabase Storage**

Buckets:

employee-documents  
task-evidence  
performance-documents  
organization-assets

Sensitive buckets must not be publicly accessible.

Use signed URLs / authorized access.

---

# **51\. Realtime**

Supabase Realtime can be used where live updates provide meaningful value.

Potential use cases:

Attendance status  
Task status  
Manager dashboard  
Notifications  
Task comments

Do not make the entire application realtime unnecessarily.

Most pages can use normal server queries.

---

# **52\. API Architecture**

Muster should avoid creating an unnecessary REST API layer for every database operation.

Use:

### **Direct Supabase client**

For safe RLS-protected CRUD operations.

### **Server Actions / Route Handlers**

For application workflows requiring server logic.

### **Supabase Edge Functions**

For:

* Webhooks  
* scheduled jobs  
* AI operations  
* third-party integrations  
* privileged backend operations

Supabase Edge Functions are TypeScript-first server-side functions and support authenticated requests and service-to-service patterns.

---

# **53\. Business Logic Rule**

Never place critical business rules exclusively inside React components.

Bad:

if (employee.isLate) ...

only in the browser.

Better:

Server  
 ↓  
Attendance service  
 ↓  
Database  
 ↓  
Typed result  
 ↓  
UI

The frontend is a presentation layer.

---

# **54\. Validation**

Use:

**Zod**

for runtime validation of:

* Forms  
* API inputs  
* Server action inputs  
* AI outputs  
* Webhook payloads  
* Configuration

Example:

Client form  
    ↓  
Zod validation  
    ↓  
Server validation  
    ↓  
Authorization  
    ↓  
Database operation

Never rely solely on client validation.

---

# **55\. Type Safety**

Use generated Supabase database types.

Conceptually:

PostgreSQL schema  
       ↓  
Supabase generated types  
       ↓  
TypeScript  
       ↓  
Application

Avoid manually duplicating database interfaces whenever possible.

---

# **56\. State Management**

Do not introduce Redux unless the product genuinely requires it.

Preferred:

* React Server Components  
* Server Actions  
* URL state  
* React state  
* TanStack Query where client-side server-state management is actually needed

Keep state architecture simple.

---

# **57\. Forms**

Use:

React Hook Form  
\+  
Zod  
\+  
shadcn/ui

for complex forms.

Examples:

* Employee creation  
* Task creation  
* Leave request  
* Performance review  
* Organization settings

---

# **58\. Data Tables**

Use a reusable table system supporting:

* Sorting  
* Filtering  
* Pagination  
* Column visibility  
* Search  
* Export where permitted

Potential library:

**TanStack Table**

---

# **59\. Charts**

Use a lightweight React-compatible charting library such as:

**Recharts**

for:

* Attendance trends  
* Task completion  
* Department comparisons  
* Monthly performance trends

Charts must not expose data outside the user's authorized scope.

---

# **60\. Testing Stack**

Recommended:

### **Unit testing**

**Vitest**

### **Component testing**

**React Testing Library**

### **End-to-end**

**Playwright**

### **Database/RLS**

Supabase database tests.

Supabase specifically documents testing RLS policies and recommends maintaining tests that verify allowed and denied operations.

---

# **61\. Minimum Automated Test Suite**

Before pilot:

Authentication tests  
Authorization tests  
RLS tests

Employee CRUD tests

Check-in tests  
Check-out tests  
Late calculation tests  
Missing checkout tests

Task creation tests  
Task assignment tests  
Task status tests  
Task approval tests

Notification tests

Daily Muster generation tests

AI structured-output tests  
AI permission tests

---

# **62\. Critical Security Tests**

The following must explicitly be tested:

Employee A cannot read Employee B's private information.

Manager A cannot read Manager B's organization.

Organization A cannot read Organization B.

Employee cannot modify attendance records directly.

Employee cannot modify salary.

Manager cannot access restricted salary records.

Unauthenticated user cannot access protected data.

Deactivated user cannot access organization data.

AI request cannot retrieve unauthorized employee data.

These tests are more important than visual polish.

---

# **63\. Database Migration Strategy**

All schema changes must be represented as migrations.

Example:

supabase/migrations/

001\_initial\_schema.sql  
002\_auth\_profiles.sql  
003\_organizations.sql  
004\_employees.sql  
005\_attendance.sql  
006\_tasks.sql  
007\_notifications.sql  
008\_ai\_reports.sql

Never make production database changes manually without recording them in migrations.

This is especially important when using AI coding agents.

---

# **64\. Seed Data**

Create development seed data.

Example:

Organization:  
NRQ Demo Clinic

Branches:  
Karachi  
Lahore

Departments:  
Administration  
Dental  
Reception  
Accounts

Users:  
Super Admin  
HR Admin  
Manager  
Employees

The seed system should allow the entire application to be demonstrated without manually entering everything.

---

# **65\. Environment Variables**

Example:

NEXT\_PUBLIC\_SUPABASE\_URL  
NEXT\_PUBLIC\_SUPABASE\_PUBLISHABLE\_KEY

SUPABASE\_SECRET\_KEY

OPENAI\_API\_KEY  
ANTHROPIC\_API\_KEY  
GOOGLE\_AI\_API\_KEY

RESEND\_API\_KEY

CRON\_SECRET

Secrets must never be committed to Git.

Never expose:

SUPABASE\_SECRET\_KEY  
OPENAI\_API\_KEY  
ANTHROPIC\_API\_KEY

to the browser.

Supabase explicitly warns that secret/service-role credentials bypass RLS and must remain server-side.

---

# **66\. Deployment**

## **Frontend / application**

Recommended:

**Vercel**

GitHub  
   ↓  
Vercel  
   ↓  
Next.js

## **Database**

**Supabase**

Supabase  
 ├── PostgreSQL  
 ├── Auth  
 ├── Storage  
 ├── Realtime  
 └── Edge Functions

This gives a very small operational footprint.

---

# **67\. Development Workflow for AI Coding Agents**

Because Muster will be vibe-coded, development workflow is a technical requirement.

The repository must contain:

README.md

docs/  
  architecture.md  
  database.md  
  auth.md  
  permissions.md  
  ai.md  
  testing.md

AGENTS.md

`AGENTS.md` should explain:

* project architecture  
* commands  
* coding conventions  
* database rules  
* security rules  
* testing requirements  
* forbidden shortcuts  
* migration requirements

---

# **68\. AI Coding Agent Rules**

The coding agent must follow these rules:

### **Rule 1**

Do not modify database schema without creating a migration.

### **Rule 2**

Do not disable RLS to make a feature work.

### **Rule 3**

Do not expose server secrets.

### **Rule 4**

Do not bypass authorization because the UI hides a feature.

### **Rule 5**

Every new feature requires appropriate tests.

### **Rule 6**

Reuse existing components before creating duplicates.

### **Rule 7**

Do not introduce a new dependency without justification.

### **Rule 8**

Do not create microservices for convenience.

### **Rule 9**

Do not rewrite unrelated parts of the application.

### **Rule 10**

Run lint/typecheck/tests after meaningful changes.

---

# **69\. Recommended Agent Development Loop**

The coding agent should work in this sequence:

Understand requirement  
        ↓  
Inspect repository  
        ↓  
Inspect existing architecture  
        ↓  
Plan change  
        ↓  
Implement  
        ↓  
Run typecheck  
        ↓  
Run lint  
        ↓  
Run unit tests  
        ↓  
Run relevant E2E tests  
        ↓  
Review security implications  
        ↓  
Summarize changes

This is much safer than telling an agent:

> "Build the entire application."

---

# **70\. Feature Development Contract**

Every feature should have:

Feature requirement  
↓  
Acceptance criteria  
↓  
Database changes  
↓  
Authorization rules  
↓  
UI  
↓  
Business logic  
↓  
Tests  
↓  
Verification

Example:

Attendance  
├── Requirement  
├── Schema  
├── RLS  
├── Server logic  
├── UI  
├── Tests  
└── Verification

---

# **71\. Git Strategy**

Recommended:

main  
development  
feature/\*  
fix/\*

Feature example:

feature/attendance-checkin  
feature/task-management  
feature/morning-muster  
feature/ai-performance-report

Every significant feature should be independently reviewable.

---

# **72\. CI/CD**

GitHub Actions should eventually run:

npm install  
npm run lint  
npm run typecheck  
npm run test  
npm run test:e2e

Database migration checks should also be included.

Deployment should occur only after the required checks pass.

---

# **73\. Observability**

Muster should eventually include:

* Application error monitoring  
* Server logs  
* Database monitoring  
* AI request monitoring  
* Notification delivery monitoring  
* Scheduled job monitoring

Potential tools:

**Sentry**

for application errors.

Future:

* OpenTelemetry  
* structured logging  
* analytics platform

---

# **74\. Audit Logging**

Audit logs should capture sensitive actions.

Example:

{  
  "actor\_id": "...",  
  "organization\_id": "...",  
  "action": "SALARY\_UPDATED",  
  "entity\_type": "employee",  
  "entity\_id": "...",  
  "metadata": {},  
  "created\_at": "..."  
}

Audit logs should be append-oriented.

Regular users should not be able to modify or delete them.

---

# **75\. API / Integration Security**

Every webhook should have:

* Signature verification  
* Timestamp validation  
* Replay protection where applicable  
* Idempotency  
* Logging  
* Authorization

External integrations must not directly manipulate sensitive tables.

They should go through controlled integration functions.

---

# **76\. Idempotency**

Important operations must be designed to tolerate retries.

Examples:

Daily Muster generation  
Email sending  
Webhook processing  
Task recurring generation  
AI report generation  
Attendance events

A retry should not accidentally create:

two reports  
two notifications  
two task occurrences  
two attendance sessions

---

# **77\. Error Handling**

The system should distinguish:

Validation Error  
Authentication Error  
Authorization Error  
Not Found  
Conflict  
Rate Limit  
External Service Failure  
Internal Error

Do not expose raw database or provider errors to users.

Example user-facing message:

We couldn't generate the Morning Muster right now.  
Please try again in a few minutes.

The technical error should remain available to developers through logs.

---

# **78\. Rate Limiting**

Rate limiting should eventually protect:

* Login  
* Password reset  
* AI generation  
* API endpoints  
* Webhooks  
* File uploads  
* Public endpoints

AI endpoints should have particularly strict controls because they can generate variable external API costs.

---

# **79\. AI Cost Controls**

AI calls should track:

organization\_id  
user\_id  
model  
provider  
tokens  
estimated\_cost  
request\_type  
created\_at

Implement:

per-organization limits  
per-user limits  
monthly AI usage

before exposing expensive AI capabilities broadly.

---

# **80\. Data Retention**

The product should eventually define retention policies for:

* Attendance  
* Tasks  
* Employee records  
* Salary records  
* Audit logs  
* AI reports  
* AI analysis metadata  
* Uploaded files

Retention should be configurable where legally and operationally appropriate.

---

# **81\. Backup and Recovery**

The production database must have backups.

Supabase provides managed PostgreSQL backups, with point-in-time recovery available on paid plans.

The project must additionally document:

Backup strategy  
Recovery procedure  
Migration recovery  
Data export  
Account recovery  
Incident response

Do not assume "Supabase has backups" is a complete disaster recovery plan.

---

# **82\. Privacy Requirements**

Muster will potentially store sensitive employee information.

Therefore:

* Collect only necessary data.  
* Restrict access.  
* Encrypt data in transit.  
* Protect credentials.  
* Avoid exposing private HR information in notifications.  
* Do not send unnecessary employee information to AI providers.  
* Document AI data processing.  
* Provide appropriate organization-level data controls.

---

# **83\. AI Data Boundary**

The AI layer should receive only:

Authorized data  
\+  
Required data  
\+  
Relevant period

Not:

Entire organization database

For example, when generating an employee monthly report:

Employee A  
↓  
Attendance for selected month  
↓  
Tasks for selected month  
↓  
Relevant goals  
↓  
Relevant approved feedback  
↓  
Relevant context  
↓  
AI

not:

Entire employee database → AI

---

# **84\. MVP Technical Scope**

The first production-capable MVP should contain:

## **Foundation**

* Next.js  
* TypeScript  
* Tailwind  
* shadcn/ui  
* Supabase  
* PostgreSQL  
* Supabase Auth  
* RLS  
* Storage

## **Users**

* Login  
* Logout  
* Password reset  
* Roles  
* Permissions

## **Organization**

* Organization  
* Branch  
* Department

## **Employees**

* Employee CRUD  
* Employee profile  
* Employee status

## **Attendance**

* Check-in  
* Check-out  
* Attendance history  
* Late calculation  
* Missing checkout  
* Attendance dashboard

## **Tasks**

* Create  
* Assign  
* View  
* Update  
* Complete  
* Deadline  
* Priority  
* Basic approval

## **Dashboards**

* Employee  
* Manager  
* Admin

## **Notifications**

* In-app  
* Basic email

## **Morning Muster**

* Daily generation  
* Attendance summary  
* Task summary  
* Attention items

## **AI**

* Basic monthly performance analysis  
* Structured output  
* Human review  
* AI audit metadata

## **Security**

* RLS  
* RBAC  
* Audit logs  
* Server-side authorization

---

# **85\. Phase 2 Technical Scope**

Add:

Leave  
Goals  
KPIs  
Feedback  
Performance Reviews  
Employment History  
Salary History  
Workload Analytics  
Advanced Reports  
Exports  
More notification channels

---

# **86\. Phase 3 Technical Scope**

Add:

Multi-organization onboarding  
Billing  
Subscription management  
Custom roles  
Custom workflows  
API  
Webhooks  
Google Workspace  
Microsoft 365  
Slack  
Teams  
Calendar integrations  
Payroll integrations

---

# **87\. Phase 4 Technical Scope**

Add:

AI Management Assistant  
Natural-language analytics  
AI workflow automation  
Advanced anomaly detection  
AI security testing  
Agentic workflows  
Enterprise SSO  
MFA  
Advanced audit controls

---

# **88\. Proposed Repository Architecture**

muster/  
│  
├── app/  
│   ├── (auth)/  
│   │   ├── login/  
│   │   ├── forgot-password/  
│   │   └── reset-password/  
│   │  
│   ├── (dashboard)/  
│   │   ├── dashboard/  
│   │   ├── attendance/  
│   │   ├── tasks/  
│   │   ├── employees/  
│   │   ├── analytics/  
│   │   ├── reports/  
│   │   ├── notifications/  
│   │   └── settings/  
│   │  
│   ├── api/  
│   └── layout.tsx  
│  
├── components/  
│   ├── ui/  
│   ├── charts/  
│   ├── tables/  
│   ├── forms/  
│   └── layouts/  
│  
├── features/  
│   ├── auth/  
│   ├── employees/  
│   ├── attendance/  
│   ├── tasks/  
│   ├── notifications/  
│   ├── analytics/  
│   ├── performance/  
│   ├── ai/  
│   └── organizations/  
│  
├── lib/  
│   ├── supabase/  
│   ├── auth/  
│   ├── permissions/  
│   ├── validation/  
│   ├── analytics/  
│   ├── notifications/  
│   └── utils/  
│  
├── hooks/  
│  
├── types/  
│  
├── tests/  
│   ├── unit/  
│   ├── integration/  
│   └── e2e/  
│  
├── supabase/  
│   ├── migrations/  
│   ├── functions/  
│   ├── tests/  
│   └── seed/  
│  
├── docs/  
│   ├── architecture.md  
│   ├── database.md  
│   ├── security.md  
│   ├── permissions.md  
│   └── ai.md  
│  
├── AGENTS.md  
├── README.md  
└── package.json

---

# **89\. Core Architecture Diagram**

                   ┌─────────────────────┐  
                    │       Users         │  
                    │ Employees / Managers│  
                    │ HR / Admins         │  
                    └──────────┬──────────┘  
                               │  
                               ▼  
                    ┌─────────────────────┐  
                    │      Next.js        │  
                    │ React \+ TypeScript  │  
                    │ App Router          │  
                    └──────────┬──────────┘  
                               │  
                 ┌─────────────┴─────────────┐  
                 │                           │  
                 ▼                           ▼  
        ┌─────────────────┐         ┌─────────────────┐  
        │ Supabase Auth   │         │ Application     │  
        │                 │         │ Logic           │  
        └────────┬────────┘         └────────┬────────┘  
                 │                           │  
                 └─────────────┬─────────────┘  
                               ▼  
                    ┌─────────────────────┐  
                    │ PostgreSQL          │  
                    │                     │  
                    │ RLS                 │  
                    │ Tenant Isolation    │  
                    └──────────┬──────────┘  
                               │  
          ┌────────────────────┼─────────────────────┐  
          │                    │                     │  
          ▼                    ▼                     ▼  
   ┌──────────────┐     ┌──────────────┐     ┌──────────────┐  
   │ Supabase     │     │ Supabase     │     │ Edge         │  
   │ Storage      │     │ Realtime     │     │ Functions    │  
   └──────────────┘     └──────────────┘     └──────┬───────┘  
                                                     │  
                         ┌───────────────────────────┼─────────────┐  
                         │                           │             │  
                         ▼                           ▼             ▼  
                  ┌─────────────┐             ┌──────────┐  ┌──────────┐  
                  │ AI Provider │             │ Email    │  │ External │  
                  │ OpenAI/etc. │             │ Resend   │  │ APIs     │  
                  └─────────────┘             └──────────┘  └──────────┘

---

# **90\. Final Technical Recommendation**

The recommended initial stack is:

| Layer | Technology |
| ----- | ----- |
| Framework | Next.js |
| Language | TypeScript |
| UI | React |
| Styling | Tailwind CSS |
| Components | shadcn/ui \+ Radix |
| Icons | Lucide |
| Database | PostgreSQL |
| Backend platform | Supabase |
| Authentication | Supabase Auth |
| Authorization | PostgreSQL RLS \+ application RBAC |
| Storage | Supabase Storage |
| Realtime | Supabase Realtime |
| Server functions | Next.js Server Actions / Route Handlers \+ Supabase Edge Functions |
| Validation | Zod |
| Forms | React Hook Form |
| Tables | TanStack Table |
| Charts | Recharts |
| Unit tests | Vitest |
| Component tests | React Testing Library |
| E2E | Playwright |
| Deployment | Vercel |
| Database migrations | Supabase CLI |
| Source control | GitHub |
| Email | Resend |
| Error monitoring | Sentry |
| AI | Provider abstraction supporting OpenAI / Anthropic / Gemini |
| Scheduled jobs | Vercel Cron initially |
| Package manager | pnpm |
| Node runtime | Current LTS |

---

# **91\. The Most Important Architectural Decision**

**Do not over-engineer Muster.**

The first architecture should be:

Next.js  
    \+  
Supabase  
    \+  
PostgreSQL/RLS  
    \+  
TypeScript  
    \+  
AI API  
    \+  
Vercel

rather than:

Next.js  
\+  
NestJS  
\+  
Python  
\+  
Redis  
\+  
Kafka  
\+  
Kubernetes  
\+  
microservices  
\+  
multiple databases

The latter can eventually be justified by scale.

It is not justified for the first Muster pilot.

The simpler architecture is easier for both humans and AI coding agents to understand, test, debug and extend.

---

# **92\. Definition of Technical Completion**

The Muster MVP is technically complete when:

* Authentication works.  
* Organization isolation works.  
* RBAC works.  
* RLS policies are tested.  
* Employee management works.  
* Attendance works.  
* Task management works.  
* Dashboards work.  
* Morning Muster works.  
* Notifications work.  
* AI reporting works with structured output.  
* Audit logging works.  
* Sensitive data is protected.  
* Database migrations are reproducible.  
* Automated tests pass.  
* E2E critical workflows pass.  
* Production deployment works.  
* Monitoring is configured.  
* Secrets are correctly managed.  
* No known critical authorization vulnerabilities remain.

---

# 

# 

# **93\. Guiding Technical Principle**

Muster should be built around this principle:

> **The database is the source of truth. The server enforces the rules. The UI makes the rules usable. AI interprets authorized data; it does not become the source of truth.**

This principle should remain true even as Muster evolves from a clinic workforce tool into a larger SaaS platform.

