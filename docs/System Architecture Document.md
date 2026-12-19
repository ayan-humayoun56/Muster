# **Muster — System Architecture Document**

**Product:** Muster  
**Tagline:** *Call the roll. Run the day.*  
**Document Type:** System Architecture Document  
**Version:** 1.0  
**Status:** Draft for Implementation  
**Architecture Style:** Modular Monolith / Full-Stack SaaS  
**Deployment Model:** Cloud SaaS  
**Primary Development Method:** AI-assisted / Vibe-coded  
**Primary Stack:** Next.js \+ TypeScript \+ Supabase \+ PostgreSQL

---

# **1\. Architecture Purpose**

This document defines the overall software architecture of Muster.

The architecture translates the:

* Functional Requirements Document  
* Technical Requirements Document  
* UI/UX Requirements Document

into a coherent implementation structure.

The architecture must allow Muster to begin as a focused workforce-management product for a single organization while providing a clean path toward a multi-tenant SaaS platform.

The architecture must prioritize:

* Simplicity  
* Security  
* Maintainability  
* AI-agent friendliness  
* Testability  
* Scalability  
* Clear module boundaries  
* Low infrastructure complexity

---

# **2\. Architectural Vision**

Muster shall use a **modular full-stack architecture**.

The initial architecture is:

                       ┌──────────────────────┐  
                        │       USERS          │  
                        │ Employee / Manager   │  
                        │ HR / Admin           │  
                        └──────────┬───────────┘  
                                   │  
                                   ▼  
                        ┌──────────────────────┐  
                        │     NEXT.JS APP      │  
                        │                      │  
                        │ UI / UX              │  
                        │ Server Components    │  
                        │ Server Actions       │  
                        │ Route Handlers       │  
                        │ Domain Modules       │  
                        └──────────┬───────────┘  
                                   │  
                    ┌──────────────┼──────────────┐  
                    │              │              │  
                    ▼              ▼              ▼  
              ┌──────────┐  ┌───────────┐  ┌────────────┐  
              │ Supabase │  │   AI      │  │ External   │  
              │ Auth     │  │ Providers │  │ Services   │  
              └────┬─────┘  └───────────┘  └────────────┘  
                   │  
                   ▼  
             ┌───────────────┐  
             │ PostgreSQL    │  
             │ \+ RLS         │  
             └──────┬────────┘  
                    │  
             ┌──────┼───────────┐  
             ▼      ▼           ▼  
          Storage Realtime   Edge Functions

---

# **3\. Core Architectural Principle**

Muster follows this rule:

> **The database is the source of truth. The server enforces business rules. The UI makes those rules usable. AI interprets authorized data; it does not become the source of truth.**

This principle must guide all implementation decisions.

---

# **4\. Architecture Style**

## **4.1 Modular Monolith**

Muster shall initially be implemented as a modular monolith.

This means:

* One primary application  
* One repository  
* One deployment  
* One primary database  
* Clearly separated domain modules

It does **not** mean that all code should be mixed together.

The codebase should behave like a collection of independent business modules inside one application.

---

# **5\. Why Not Microservices?**

Muster should **not** initially use:

* Kubernetes  
* Kafka  
* RabbitMQ  
* Multiple backend services  
* Multiple databases  
* Redis clusters  
* Separate Python AI service  
* Dedicated task service  
* Dedicated attendance service

These introduce operational complexity without providing meaningful benefits at the MVP stage.

If the product eventually reaches a scale where independent services are justified, individual modules can be extracted later.

---

# **6\. High-Level Architecture**

                        MUSTER  
                            │  
             ┌──────────────┴──────────────┐  
             │                             │  
        Presentation                   Backend  
             │                             │  
      ┌──────┴──────┐              ┌───────┴────────┐  
      │             │              │                │  
   Web UI       Mobile UI       Business Logic    APIs  
      │             │              │                │  
      └──────┬──────┘              └────────┬───────┘  
             │                              │  
             └──────────────┬───────────────┘  
                            │  
                      Authorization  
                            │  
                            ▼  
                    PostgreSQL / RLS  
                            │  
        ┌───────────────────┼────────────────────┐  
        │                   │                    │  
        ▼                   ▼                    ▼  
     Storage             Realtime          Edge Functions  
                                                │  
                             ┌──────────────────┼──────────────┐  
                             │                  │              │  
                             ▼                  ▼              ▼  
                           AI API             Email       Scheduled Jobs

---

# **7\. Technology Architecture**

## **Frontend**

* Next.js  
* React  
* TypeScript  
* Tailwind CSS  
* shadcn/ui  
* Radix UI  
* Lucide Icons

## **Backend**

* Next.js Server Components  
* Server Actions  
* Route Handlers  
* Supabase Edge Functions

## **Database**

* PostgreSQL  
* Supabase  
* Row Level Security

## **Authentication**

* Supabase Auth

## **File Storage**

* Supabase Storage

## **Realtime**

* Supabase Realtime

## **AI**

Provider abstraction supporting:

* OpenAI  
* Anthropic  
* Google Gemini

## **Email**

* Resend

## **Hosting**

* Vercel

## **Source Control**

* GitHub

## **Testing**

* Vitest  
* React Testing Library  
* Playwright

---

# **8\. Application Layers**

Muster shall be organized into the following conceptual layers.

┌───────────────────────────────┐  
│       Presentation Layer      │  
│ Next.js / React / UI          │  
├───────────────────────────────┤  
│       Application Layer       │  
│ Server Actions / Workflows    │  
├───────────────────────────────┤  
│         Domain Layer          │  
│ Business Rules / Services     │  
├───────────────────────────────┤  
│      Data Access Layer        │  
│ Supabase / PostgreSQL         │  
├───────────────────────────────┤  
│     Infrastructure Layer      │  
│ AI / Email / Storage / Jobs   │  
└───────────────────────────────┘

---

# **9\. Presentation Layer**

The presentation layer contains everything the user interacts with.

Responsibilities:

* Rendering pages  
* Forms  
* Tables  
* Dashboards  
* Charts  
* Navigation  
* Modals  
* Drawers  
* Notifications  
* Loading states  
* Error states  
* Accessibility

The presentation layer must not contain critical business rules.

For example:

Bad:

if user.role \=== "admin" {  
    allowSalaryEdit()  
}

as the only security mechanism.

The server/database must enforce authorization.

---

# **10\. Application Layer**

The application layer coordinates user actions.

Examples:

Create Employee  
Check In  
Check Out  
Assign Task  
Submit Task  
Approve Task  
Request Leave  
Generate Performance Report  
Generate Morning Muster

The application layer shall:

1. Receive request  
2. Validate input  
3. Authenticate user  
4. Authorize action  
5. Execute business workflow  
6. Persist changes  
7. Trigger required side effects  
8. Return result

---

# **11\. Domain Layer**

The domain layer contains Muster's core business logic.

Primary domains:

Authentication  
Organizations  
Branches  
Departments  
Employees  
Attendance  
Tasks  
Notifications  
Performance  
Leave  
Goals  
AI  
Reports  
Audit  
Files

Each domain should have a clear responsibility.

---

# **12\. Domain Module Architecture**

Recommended structure:

features/  
├── auth/  
├── organizations/  
├── branches/  
├── departments/  
├── employees/  
├── attendance/  
├── tasks/  
├── notifications/  
├── performance/  
├── leave/  
├── goals/  
├── reports/  
├── ai/  
├── audit/  
└── files/

Each module may contain:

feature/  
├── components/  
├── actions/  
├── queries/  
├── schemas/  
├── services/  
├── types/  
└── utils/

Not every module needs every folder.

Do not create empty abstractions simply to satisfy a folder structure.

---

# **13\. Data Architecture**

PostgreSQL shall be the primary system of record.

Major entities:

Organization  
   │  
   ├── Branch  
   │      └── Department  
   │  
   ├── Employee  
   │      ├── Attendance  
   │      ├── Tasks  
   │      ├── Goals  
   │      ├── Feedback  
   │      ├── Performance  
   │      └── Employment History  
   │  
   └── Users / Members

---

# **14\. Multi-Tenant Architecture**

Muster shall be multi-tenant by design.

The primary tenancy model is:

Platform  
   │  
   ├── Organization A  
   │      ├── Branches  
   │      ├── Employees  
   │      ├── Tasks  
   │      └── Data  
   │  
   └── Organization B  
          ├── Branches  
          ├── Employees  
          ├── Tasks  
          └── Data

Every tenant-owned record must contain:

organization\_id

where appropriate.

---

# **15\. Tenant Isolation**

Tenant isolation must be enforced at the database level.

Example:

Organization A  
       │  
       ▼  
PostgreSQL  
       │  
       ├── organization\_id \= A  
       │  
       └── RLS  
             │  
             ▼  
        User can access A

A user belonging to Organization A must never be able to retrieve Organization B's data.

The UI must not be relied upon for tenant isolation.

---

# **16\. Authentication Architecture**

Authentication shall use Supabase Auth.

Flow:

User  
 ↓  
Login  
 ↓  
Supabase Auth  
 ↓  
Authenticated Session  
 ↓  
User Identity  
 ↓  
Organization Membership  
 ↓  
Role  
 ↓  
Permissions  
 ↓  
Application

### Entry paths

There are two, and they converge on the same session and the same membership lookup above:

| Entry | Path | Who |
| --- | --- | --- |
| Existing or invited member | `/login` | Holds a password; activation is an emailed link |
| New customer | `/organization/create` | Creates their own organization and becomes its first `ORGANIZATION_ADMIN` |

The second path is the only public write in the application. It requires a
`SECURITY DEFINER` database function because the tenant it creates has no members yet, and no
Row Level Security predicate over a membership could ever be true for a caller who is not a
member. `EXECUTE` on that function is revoked from `PUBLIC`, `anon` and `authenticated`, and
granted only to `service_role`, so it is unreachable from the browser's publishable key.

The owner is created `ACTIVE`, not `INVITED`, and no `employees` row is written: an organization
and a person are separate records, and the identity model below still holds.

See [docs/auth.md](./auth.md) §2b.

---

# **17\. User Identity Model**

Authentication identity and employee identity should remain separate.

auth.users  
     │  
     ▼  
user\_profiles  
     │  
     ▼  
employees

This allows an employee to leave the organization while retaining historical records.

---

# **18\. Authorization Architecture**

Muster shall use multiple layers of authorization.

Authentication  
       ↓  
Organization membership  
       ↓  
Role  
       ↓  
Permission  
       ↓  
Resource ownership/scope  
       ↓  
Database RLS

Examples:

An employee may:

Read own attendance  
Read own tasks  
Update own task status

A manager may:

Read team attendance  
Assign team tasks  
Approve tasks

HR may:

Read employee HR information  
Manage attendance corrections

---

# **19\. RBAC Model**

Initial roles:

platform\_super\_admin  
organization\_admin  
hr\_admin  
manager  
employee

Future roles:

branch\_manager  
department\_manager  
auditor  
custom\_role

The architecture should allow custom permissions later.

---

# **20\. Attendance Architecture**

Attendance consists of two conceptual layers.

### **Event layer**

Immutable-ish events:

CHECK\_IN  
CHECK\_OUT

### **Interpretation layer**

Daily attendance record:

Present  
Late  
Absent  
Half Day  
Leave  
Early Departure  
Missing Checkout

Architecture:

Employee  
 ↓  
Check In  
 ↓  
Attendance Event  
 ↓  
Attendance Rules  
 ↓  
Daily Attendance Record  
 ↓  
Analytics

---

# **21\. Attendance Rules Engine**

Attendance rules should be configurable per organization.

Examples:

Work start: 09:00  
Work end: 17:00  
Grace period: 15 minutes  
Late threshold: 15 minutes  
Half-day threshold: configurable  
Minimum working time: configurable

The calculation logic must live server-side.

---

# **22\. Task Architecture**

Task lifecycle:

NOT\_STARTED  
      ↓  
IN\_PROGRESS  
      ↓  
SUBMITTED  
      ↓  
COMPLETED

Alternative paths:

IN\_PROGRESS → BLOCKED  
SUBMITTED → REJECTED → IN\_PROGRESS

Cancellation should be explicitly supported where authorized.

---

# **23\. Task Activity Architecture**

Task changes should produce activity events.

Examples:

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

This creates a complete task history.

---

# **24\. Recurring Task Architecture**

Recurring tasks should be generated server-side.

Example:

Recurring Task Definition  
          ↓  
Scheduled Job  
          ↓  
Check occurrence  
          ↓  
Generate Task  
          ↓  
Notify Employee

The browser must not be required to remain open.

---

# **25\. Dashboard Architecture**

Dashboards should consume centralized metrics.

Instead of calculating metrics independently in each React component:

Database  
   ↓  
Centralized Query / SQL View / RPC  
   ↓  
Metrics  
   ↓  
Dashboard

Core metrics include:

attendance\_rate  
punctuality\_rate  
task\_completion\_rate  
task\_on\_time\_rate  
overdue\_task\_rate  
average\_lateness  
goal\_completion\_rate

---

# **26\. Analytics Architecture**

Analytics should be based on trusted operational data.

Operational Data  
       ↓  
SQL queries / views  
       ↓  
Normalized metrics  
       ↓  
Charts / dashboards  
       ↓  
AI context

AI must not independently calculate core business metrics when exact database calculations are available.

---

# **27\. Notification Architecture**

Notifications should use an event-driven pattern.

Business Event  
      ↓  
Notification Service  
      ↓  
Determine Recipients  
      ↓  
Check Permissions  
      ↓  
Check Preferences  
      ↓  
Create Notification  
      ↓  
Delivery  
 ┌────┴────┐  
 ▼         ▼  
In-App    Email

Future:

WhatsApp  
SMS  
Slack  
Teams

---

# **28\. Notification Events**

Initial events:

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

# **29\. Morning Muster Architecture**

Morning Muster is a scheduled workflow.

Scheduled Trigger  
       ↓  
Muster Generation Job  
       ↓  
Fetch Organization  
       ↓  
Fetch Attendance Metrics  
       ↓  
Fetch Task Metrics  
       ↓  
Identify Attention Items  
       ↓  
Create Muster Report  
       ↓  
Store Report  
       ↓  
Create Notifications  
       ↓  
Send Email if configured

The process must be idempotent.

Running it twice must not create duplicate reports.

---

# **30\. AI Architecture**

AI is a separate intelligence layer.

                PostgreSQL  
                     │  
                     ▼  
              Authorized Metrics  
                     │  
                     ▼  
               Context Builder  
                     │  
                     ▼  
                AI Provider  
                     │  
          ┌──────────┼──────────┐  
          ▼          ▼          ▼  
       OpenAI     Anthropic   Gemini  
          │          │          │  
          └──────────┼──────────┘  
                     ▼  
              Structured JSON  
                     │  
                     ▼  
                Zod Validation  
                     │  
                     ▼  
             Human-readable Report  
                     │  
                     ▼  
              Manager Review

---

# **31\. AI Provider Abstraction**

The application should not directly couple business logic to a single AI provider.

Example interface:

AIProvider

generateStructuredAnalysis()  
generateSummary()

Implementations:

OpenAIProvider  
AnthropicProvider  
GeminiProvider

This allows providers to be changed without rewriting the performance system.

---

# **32\. AI Context Boundary**

AI requests must use:

> **Authorized \+ Necessary \+ Relevant**

data.

Example:

Employee  
Attendance  
Tasks  
Goals  
Feedback  
Reporting Period

Do not send the entire organization database to an AI provider.

---

# **33\. AI Output Architecture**

AI output should be structured.

Example:

{  
  summary,  
  attendance\_observations,  
  task\_observations,  
  positive\_trends,  
  areas\_for\_review,  
  data\_limitations,  
  recommendations  
}

The output must be validated before being stored.

---

# **34\. AI Safety Boundary**

AI must never have unrestricted database access.

The model must not be able to:

Generate SQL  
      ↓  
Execute SQL  
      ↓  
Read arbitrary employee records

Instead:

Application  
    ↓  
Authorized query  
    ↓  
Structured data  
    ↓  
AI

---

# **35\. AI Performance Decision Boundary**

AI may:

* Summarize  
* Identify trends  
* Identify anomalies  
* Highlight missing information  
* Suggest questions  
* Suggest areas for discussion

AI must not autonomously:

* Fire employees  
* Change salaries  
* Promote employees  
* Demote employees  
* Issue disciplinary action

Human review remains part of the architecture.

---

# **36\. File Storage Architecture**

Supabase Storage shall manage files.

Buckets:

employee-documents  
task-evidence  
performance-documents  
organization-assets

Sensitive buckets must remain private.

Access should use authorization-controlled access or signed URLs.

---

# **37\. Realtime Architecture**

Realtime should be used selectively.

Appropriate use cases:

* Attendance updates  
* Task status  
* Notifications  
* Manager dashboards  
* Comments

Do not make the entire application realtime unnecessarily.

---

# **38\. Scheduled Jobs**

Initial scheduling:

Vercel Cron  
     ↓  
Secure endpoint  
     ↓  
Server-side job  
     ↓  
Database

Scheduled jobs include:

* Morning Muster  
* Recurring task generation  
* Deadline reminders  
* Missing checkout detection  
* Monthly performance reports  
* Notification processing

Future scale may introduce a dedicated job platform.

---

# **39\. API Architecture**

Muster should avoid creating a REST API layer for every database operation.

Use:

### **Direct Supabase access**

For safe RLS-protected CRUD.

### **Server Actions**

For application workflows.

### **Route Handlers**

For:

* Webhooks  
* External APIs  
* Specialized HTTP endpoints

### **Edge Functions**

For:

* Scheduled workflows  
* AI operations  
* Webhooks  
* Privileged integrations

---

# **40\. Example Request Flow**

Employee checks in:

Employee clicks Check In  
        ↓  
Next.js UI  
        ↓  
Server Action  
        ↓  
Validate authenticated session  
        ↓  
Determine employee  
        ↓  
Determine organization  
        ↓  
Load attendance rules  
        ↓  
Calculate status  
        ↓  
Insert attendance event  
        ↓  
Update daily attendance record  
        ↓  
Audit if necessary  
        ↓  
Return result  
        ↓  
Update UI

The client must never be trusted to supply:

organization\_id  
employee\_id  
attendance\_status

as authoritative values.

---

# **41\. Data Flow — Task Completion**

Employee  
   ↓  
Submit Task  
   ↓  
Server Action  
   ↓  
Authentication  
   ↓  
Authorization  
   ↓  
Validation  
   ↓  
Task Status Update  
   ↓  
Task Activity  
   ↓  
Notification  
   ↓  
Manager Dashboard

---

# **42\. Data Flow — Performance Report**

Manager requests report  
          ↓  
Authorization  
          ↓  
Reporting period validation  
          ↓  
Fetch attendance metrics  
          ↓  
Fetch task metrics  
          ↓  
Fetch goals  
          ↓  
Fetch feedback  
          ↓  
Build AI context  
          ↓  
AI Provider  
          ↓  
Validate structured response  
          ↓  
Store AI analysis  
          ↓  
Generate report  
          ↓  
Manager review

---

# **43\. Database Architecture**

Core tables:

organizations  
organization\_members  
branches  
departments

user\_profiles  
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
task\_activity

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

files  
audit\_logs  
ai\_analysis\_runs

---

# **44\. Database Relationships**

Simplified:

Organization  
│  
├── Organization Members  
│  
├── Branches  
│    └── Employees  
│  
├── Departments  
│    └── Employees  
│  
├── Employees  
│    ├── Attendance  
│    ├── Tasks  
│    ├── Goals  
│    ├── Feedback  
│    ├── Performance  
│    └── Employment History  
│  
├── Notifications  
├── Reports  
├── Files  
└── Audit Logs

---

# **45\. Soft Deletion**

Employees and important business records should generally not be hard-deleted.

Instead:

deleted\_at

or an equivalent archived status should be used.

This preserves historical reporting.

---

# **46\. Audit Architecture**

Sensitive operations generate audit events.

Examples:

employee\_created  
employee\_archived  
role\_changed  
salary\_changed  
attendance\_corrected  
task\_deleted  
performance\_report\_created  
ai\_report\_generated

Audit logs should contain:

actor\_id  
organization\_id  
action  
entity\_type  
entity\_id  
metadata  
created\_at

---

# **47\. Audit Immutability**

Normal application users must not be able to:

* Edit audit records  
* Delete audit records  
* Disable auditing for sensitive actions

The audit system should be append-oriented.

---

# **48\. Error Architecture**

Errors should be classified.

Validation Error  
Authentication Error  
Authorization Error  
Not Found  
Conflict  
Rate Limited  
External Service Error  
Internal Error

The UI should translate technical errors into understandable messages.

---

# **49\. Example**

Database error:

duplicate key constraint violation

User-facing:

> An employee with this email already exists.

Never expose raw database errors.

---

# **50\. Idempotency Architecture**

The following workflows must be idempotent:

* Morning Muster  
* Recurring task generation  
* Email delivery  
* Webhooks  
* AI report generation  
* Attendance event processing

Example:

Job executes  
   ↓  
Check idempotency key  
   ↓  
Already processed?  
   ├── Yes → Return existing result  
   └── No  → Process

---

# **51\. Rate Limiting**

Rate limits should protect:

* Login  
* Password reset  
* AI requests  
* File uploads  
* Webhooks  
* Public endpoints  
* API requests

AI generation should have particularly strict limits because it creates external API costs.

---

# **52\. AI Cost Architecture**

AI requests should track:

organization\_id  
user\_id  
provider  
model  
request\_type  
input\_tokens  
output\_tokens  
estimated\_cost  
created\_at

Future SaaS plans can use this information for usage limits and billing.

---

# **53\. Observability**

Muster should monitor:

### **Application**

* Errors  
* Failed requests  
* Slow requests

### **Database**

* Query performance  
* Errors  
* Connection issues

### **AI**

* Provider errors  
* Latency  
* Token usage  
* Cost  
* Failed generations

### **Jobs**

* Successful execution  
* Failed execution  
* Retry count

### **Notifications**

* Sent  
* Failed  
* Bounced

---

# **54\. Error Monitoring**

Recommended:

> Sentry

Application errors should include enough context to debug problems without exposing sensitive employee information.

---

# **55\. Logging**

Use structured server-side logging.

Example:

{  
  event: "task\_assignment\_failed",  
  organization\_id: "...",  
  task\_id: "...",  
  actor\_id: "...",  
  timestamp: "..."  
}

Do not log:

* Passwords  
* API keys  
* Access tokens  
* Sensitive employee data unnecessarily

---

# **56\. Security Architecture**

Security layers:

                   User  
                      │  
                      ▼  
                 HTTPS/TLS  
                      │  
                      ▼  
                Supabase Auth  
                      │  
                      ▼  
               Application RBAC  
                      │  
                      ▼  
                Server Checks  
                      │  
                      ▼  
                  RLS  
                      │  
                      ▼  
                PostgreSQL

---

# **57\. Security Principle**

Security must be enforced through **defense in depth**.

Do not assume:

> "The UI hides the button, therefore the action is secure."

A malicious user could still call the backend directly.

Every sensitive operation must be authorized server-side and/or through database policies.

---

# **58\. Sensitive Data**

Particularly sensitive:

* Salary  
* Employee documents  
* Performance reviews  
* HR records  
* AI performance reports

These must have stricter authorization than ordinary task information.

---

# **59\. External Integration Architecture**

Future integrations should follow:

Muster  
  ↓  
Integration Layer  
  ↓  
Controlled Adapter  
  ↓  
External Service

Examples:

Google Workspace  
Microsoft 365  
Slack  
Teams  
WhatsApp  
Payroll  
Calendar

Each integration should be isolated behind an adapter rather than spreading provider-specific code throughout the application.

---

# **60\. Repository Architecture**

Recommended repository:

muster/  
│  
├── app/  
│   ├── (auth)/  
│   ├── (dashboard)/  
│   │   ├── dashboard/  
│   │   ├── attendance/  
│   │   ├── tasks/  
│   │   ├── employees/  
│   │   ├── performance/  
│   │   ├── reports/  
│   │   ├── notifications/  
│   │   └── settings/  
│   │  
│   └── api/  
│  
├── components/  
│   ├── ui/  
│   ├── forms/  
│   ├── tables/  
│   ├── charts/  
│   └── layouts/  
│  
├── features/  
│   ├── auth/  
│   ├── organizations/  
│   ├── employees/  
│   ├── attendance/  
│   ├── tasks/  
│   ├── notifications/  
│   ├── performance/  
│   ├── leave/  
│   ├── goals/  
│   ├── reports/  
│   ├── ai/  
│   └── audit/  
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
│   ├── seed/  
│   └── tests/  
│  
├── docs/  
│   ├── architecture.md  
│   ├── trd.md  
│   ├── frd.md  
│   ├── ui-ux-requirements.md  
│   ├── design-system.md  
│   ├── security.md  
│   └── ai.md  
│  
├── AGENTS.md  
├── README.md  
├── package.json  
└── .env.example

---

# **61\. Feature Module Rule**

A feature module should own its business-specific code.

For example:

features/attendance/  
├── actions/  
│   ├── check-in.ts  
│   ├── check-out.ts  
│   └── correct-attendance.ts  
│  
├── queries/  
│   ├── get-attendance.ts  
│   └── get-attendance-summary.ts  
│  
├── schemas/  
│   └── attendance.ts  
│  
├── services/  
│   └── attendance-rules.ts  
│  
├── components/  
│   ├── attendance-card.tsx  
│   ├── attendance-table.tsx  
│   └── check-in-button.tsx  
│  
└── types/  
    └── attendance.ts

---

# **62\. Dependency Rules**

Modules should not freely import internal implementation details from other modules.

Prefer:

Attendance Service  
       ↓  
Public Attendance Interface

rather than:

Tasks  
 ↓  
Attendance internal file  
 ↓  
Random database query

This keeps modules understandable for both humans and AI coding agents.

---

# **63\. Shared Components**

Shared UI belongs in:

components/ui

Shared application utilities belong in:

lib/

Business-specific functionality belongs in:

features/

Do not put business logic into generic UI components.

---

# **64\. Type Safety**

TypeScript shall be used throughout the application.

Database types should be generated from the Supabase schema.

Avoid:

any

unless there is a documented reason.

Use:

* TypeScript types  
* Zod schemas  
* Generated DB types  
* Explicit return types for important server functions

---

# **65\. Validation Architecture**

Input should be validated at the application boundary.

Example:

User Input  
    ↓  
Zod Schema  
    ↓  
Validated Data  
    ↓  
Business Logic  
    ↓  
Database

Validation should not rely only on the frontend.

---

# **66\. Testing Architecture**

Testing layers:

Unit Tests  
     ↓  
Integration Tests  
     ↓  
Database / RLS Tests  
     ↓  
End-to-End Tests

---

# **67\. Unit Tests**

Test:

* Attendance calculations  
* Late calculations  
* Task state transitions  
* Permission utilities  
* Validation  
* AI output parsing  
* Notification rules

---

# **68\. Integration Tests**

Test:

* Employee creation  
* Check-in  
* Check-out  
* Task assignment  
* Task approval  
* Notifications  
* Report generation

---

# **69\. Security Tests**

Mandatory tests:

Employee A cannot access Employee B's private data.

Organization A cannot access Organization B.

Employee cannot modify salary.

Employee cannot alter attendance history.

Manager cannot access unauthorized HR data.

Unauthenticated users cannot access protected data.

Deactivated users cannot access the system.

---

# **70\. End-to-End Tests**

Critical workflows:

### **Employee**

Login  
→ Check in  
→ View task  
→ Update task  
→ Submit task  
→ Check out

### **Manager**

Login  
→ View dashboard  
→ Assign task  
→ Review submission  
→ Approve task

### **Admin**

Login  
→ Create employee  
→ Assign branch  
→ Assign department  
→ View employee

### **Morning Muster**

Scheduled execution  
→ Generate report  
→ Verify metrics  
→ Notify manager

---

# **71\. CI/CD Architecture**

GitHub Actions should run:

Push  
 ↓  
Install dependencies  
 ↓  
Lint  
 ↓  
Typecheck  
 ↓  
Unit tests  
 ↓  
Integration tests  
 ↓  
E2E tests  
 ↓  
Build  
 ↓  
Deploy

Production deployment should only occur after required checks pass.

---

# **72\. Git Architecture**

Branches:

main  
development

feature/\*  
fix/\*

Recommended workflow:

feature branch  
      ↓  
Pull Request  
      ↓  
CI  
      ↓  
Review  
      ↓  
development  
      ↓  
Production

---

# **73\. Migration Architecture**

All database changes must use migrations.

Example:

supabase/migrations/

001\_initial\_schema.sql  
002\_add\_attendance.sql  
003\_add\_tasks.sql  
004\_add\_notifications.sql  
005\_add\_performance.sql

Never modify production schema manually as a shortcut.

---

# **74\. AI Coding Agent Architecture Rules**

Because Muster will be vibe-coded, `AGENTS.md` is an architectural control document.

The agent must:

1. Read the architecture documentation before implementing major features.  
2. Inspect existing modules before creating new ones.  
3. Reuse existing components.  
4. Never bypass RLS.  
5. Never expose secrets.  
6. Never put authorization only in the UI.  
7. Never make direct production schema changes.  
8. Add migrations for schema changes.  
9. Add tests for new business logic.  
10. Avoid unnecessary dependencies.  
11. Avoid unnecessary abstractions.  
12. Avoid microservices.  
13. Run lint/typecheck/tests after meaningful changes.  
14. Avoid unrelated refactoring.  
15. Preserve established UI/UX patterns.

---

# **75\. AI Agent Development Loop**

Every feature should follow:

Requirement  
    ↓  
Understand  
    ↓  
Inspect Existing Code  
    ↓  
Inspect Architecture  
    ↓  
Plan  
    ↓  
Implement  
    ↓  
Typecheck  
    ↓  
Lint  
    ↓  
Test  
    ↓  
Security Review  
    ↓  
UX Review  
    ↓  
Complete

The AI coding agent should not immediately start writing code without inspecting the existing architecture.

---

# **76\. Development Environments**

Muster should have:

Local  
Development  
Staging  
Production

Environment-specific secrets must remain separate.

---

# **77\. Environment Variables**

Example:

NEXT\_PUBLIC\_SUPABASE\_URL  
NEXT\_PUBLIC\_SUPABASE\_PUBLISHABLE\_KEY

SUPABASE\_SECRET\_KEY

OPENAI\_API\_KEY  
ANTHROPIC\_API\_KEY  
GOOGLE\_AI\_API\_KEY

RESEND\_API\_KEY

CRON\_SECRET

SENTRY\_DSN

Secrets must never be committed to Git.

---

# **78\. Deployment Architecture**

Initial deployment:

GitHub  
   │  
   ▼  
Vercel  
   │  
   ▼  
Next.js Application  
   │  
   ├───────────────┐  
   ▼               ▼  
Supabase       External APIs  
   │  
   ├── PostgreSQL  
   ├── Auth  
   ├── Storage  
   ├── Realtime  
   └── Edge Functions

---

# **79\. Scalability Strategy**

Muster should scale incrementally.

### **Stage 1**

Next.js  
Supabase  
Vercel

### **Stage 2**

Introduce:

* Better background jobs  
* Caching where necessary  
* Query optimization  
* Database indexing  
* More observability

### **Stage 3**

Potentially introduce:

* Dedicated workers  
* Redis  
* Dedicated AI processing  
* Service extraction

Only when actual scale requires them.

---

# **80\. What Must NOT Be Over-Engineered**

Do not introduce:

Kubernetes  
Kafka  
Microservices  
Multiple databases  
Event sourcing everywhere  
CQRS everywhere  
GraphQL  
Redis  
Dedicated Python backend  
Complex message brokers

unless a concrete requirement justifies them.

---

# **81\. Performance Architecture**

Performance priorities:

1. Fast initial page load  
2. Fast navigation  
3. Efficient database queries  
4. Pagination for large datasets  
5. Server-side data fetching  
6. Minimal client-side JavaScript  
7. Lazy loading heavy components  
8. Optimized images/files  
9. Indexed database queries

---

# **82\. Database Performance**

Important fields should be indexed.

Examples:

organization\_id  
employee\_id  
branch\_id  
department\_id  
manager\_id  
date  
status  
deadline  
created\_at

Composite indexes should be added when query patterns justify them.

---

# **83\. Caching**

Caching should be introduced only where useful.

Potential candidates:

* Organization settings  
* Static configuration  
* Dashboard aggregates  
* Frequently accessed reference data

Do not cache sensitive rapidly-changing data blindly.

---

# **84\. Reliability**

Critical operations must be resilient to:

* Network failure  
* Duplicate requests  
* External API failure  
* Job retries  
* AI provider failure  
* Email failure

For example:

If AI fails:

Performance Report  
        ↓  
AI unavailable  
        ↓  
Show metrics  
        ↓  
Allow retry

AI failure must not break core workforce management.

---

# **85\. Graceful Degradation**

Muster's core functionality must operate even when optional services fail.

If:

**AI fails**

→ Attendance and tasks continue working.

If:

**Email fails**

→ In-app notifications continue working.

If:

**Realtime fails**

→ Normal page refresh/data fetching still works.

AI and external integrations must remain optional layers.

---

# **86\. Disaster Recovery**

The production architecture should include:

* Database backups  
* Migration history  
* Data export strategy  
* Recovery procedures  
* Environment recovery documentation

The system must be capable of rebuilding the application from:

Git repository  
\+  
Database migrations  
\+  
Environment configuration  
\+  
Database backup

---

# **87\. Architecture Decision Records**

Important architectural decisions should be documented.

Example:

docs/adr/

001-use-nextjs.md  
002-use-supabase.md  
003-modular-monolith.md  
004-multi-tenancy.md  
005-ai-provider-abstraction.md

This is especially useful when the codebase is being developed by AI agents over time.

---

# **88\. Architecture Evolution**

The architecture should evolve in this order:

MVP  
 ↓  
Stable Product  
 ↓  
Multi-Branch  
 ↓  
Multi-Tenant SaaS  
 ↓  
Integrations  
 ↓  
Advanced AI  
 ↓  
Enterprise

Do not build enterprise infrastructure before the product requires it.

---

# **89\. Complete System Architecture**

The final conceptual architecture is:

                             USERS  
                                │  
                ┌───────────────┼────────────────┐  
                │               │                │  
            Employee         Manager          Admin  
                │               │                │  
                └───────────────┼────────────────┘  
                                ▼  
                         ┌──────────────┐  
                         │   Next.js    │  
                         │ Application  │  
                         └───────┬──────┘  
                                 │  
                  ┌──────────────┼──────────────┐  
                  │              │              │  
                  ▼              ▼              ▼  
             UI / UX       Server Actions    APIs  
                  │              │              │  
                  └──────────────┼──────────────┘  
                                 ▼  
                         ┌──────────────┐  
                         │ Domain Layer │  
                         └───────┬──────┘  
                                 │  
        ┌────────────┬───────────┼────────────┬─────────────┐  
        ▼            ▼           ▼            ▼             ▼  
   Employees     Attendance    Tasks     Performance    Notifications  
        │            │           │            │             │  
        └────────────┴───────────┼────────────┴─────────────┘  
                                 ▼  
                         ┌──────────────┐  
                         │ PostgreSQL   │  
                         │ \+ RLS        │  
                         └──────┬───────┘  
                                │  
             ┌──────────────────┼──────────────────┐  
             ▼                  ▼                  ▼  
          Storage           Realtime         Edge Functions  
                                                    │  
                              ┌─────────────────────┼─────────────┐  
                              ▼                     ▼             ▼  
                           AI APIs                Email        Cron/Jobs  
                              │  
                    ┌─────────┼─────────┐  
                    ▼         ▼         ▼  
                 OpenAI   Anthropic   Gemini

---

# **90\. Architectural Principles — Final**

The entire Muster architecture should follow these principles:

### **1\. Simple first**

Do not build infrastructure before it is needed.

### **2\. Secure by default**

Authorization must exist at the server/database level.

### **3\. Database as source of truth**

UI and AI must never become authoritative data sources.

### **4\. Modular**

Business domains must remain independently understandable.

### **5\. AI-agent friendly**

Architecture must be explicit enough for coding agents to navigate safely.

### **6\. Accessible**

Accessibility is part of the architecture and UI system, not a final QA task.

### **7\. Human-centered**

AI assists people; it does not replace managerial judgment.

### **8\. Observable**

Important operations must be measurable and debuggable.

### **9\. Testable**

Critical workflows must have automated tests.

### **10\. Evolvable**

The MVP architecture must provide a path toward a genuine SaaS platform.

---

# **91\. Final Architecture Statement**

Muster shall begin as a **secure, modular, TypeScript-first full-stack SaaS application built with Next.js and Supabase**, using PostgreSQL as its source of truth and Row Level Security as a fundamental tenant-isolation mechanism.

The application will organize workforce functionality into clear modules for:

> **Organizations → Employees → Attendance → Tasks → Performance → Notifications → AI → Reports**

The architecture intentionally avoids premature microservices and infrastructure complexity.

The fundamental architecture rule is:

> **Keep the core simple. Keep the boundaries clear. Keep security server-side. Keep AI controlled. Keep the system understandable to both humans and AI coding agents.**

**Muster is not architected as a collection of features.**

It is architected as a coherent workforce operating system in which:

PEOPLE  
   ↓  
ATTENDANCE  
   ↓  
WORK  
   ↓  
DATA  
   ↓  
INSIGHT  
   ↓  
ACTION

forms one continuous operational loop.

**Call the roll. Run the day.**

