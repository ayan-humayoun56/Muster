import { AUTH_ROUTES, ONBOARDING_ROUTES } from "@/config/routes";

/**
 * All landing page copy in one place.
 *
 * Voice: plain, specific, and confident. Muster is operations software for
 * people who run teams, so the copy names real problems ("who is actually in
 * today") instead of leaning on category language ("AI-powered platform").
 * Nothing here promises functionality that does not exist yet.
 */

export const LANDING_NAV = {
  links: [
    { label: "Product", href: "#attendance" },
    { label: "How it works", href: "#how-it-works" },
    { label: "For teams", href: "#for-teams" },
    { label: "Security", href: "#security" },
  ],
  /**
   * The primary action is self-service organization creation.
   *
   * This used to point at sign-in, on the reasoning that sign-in is the one action a
   * visitor can always complete because there was no other. That reasoning was a
   * description of a missing feature and it was treated as a fact: "Create an account"
   * was left off the page because it would have been a button that could not work.
   * Now that `/organization/create` exists, a visitor with no account has somewhere
   * to go, and sending them to a login form is the wrong first impression — it says
   * the product is invite-only and closes the door on the person who is trying to
   * buy it.
   */
  primaryCta: { label: "Get started", href: ONBOARDING_ROUTES.createOrganization },
} as const;

export const HERO = {
  eyebrow: "Workforce Management & Performance Intelligence",
  headline: "Run the day with clarity.",
  subheadline:
    "Muster brings attendance, daily work, tasks and performance into one workspace, so managers know what is happening without chasing updates.",
  // The two paths a visitor can take, kept visibly distinct: a new customer creates
  // an organization, an existing one signs in. The hero's primary action is creation
  // because the visitor who lands on a marketing page is, nearly always, evaluating
  // the product for the first time — and the previous arrangement sent them to a form
  // they could not possibly complete.
  primaryCta: { label: "Get started", href: ONBOARDING_ROUTES.createOrganization },
  secondaryCta: { label: "Sign in", href: AUTH_ROUTES.login },
  microcopy: "Built for clinics, agencies and growing operations teams.",
  previewCaption:
    "Illustration of the Muster workspace using demonstration data.",
} as const;

export const PROBLEM = {
  eyebrow: "The daily problem",
  headline: "Most teams run on questions nobody can answer quickly.",
  description:
    "Work happens across spreadsheets, chat threads and memory. The answers exist, but finding them costs a manager most of the morning.",
  questions: [
    "Who is actually in today?",
    "What did the team finish?",
    "What is already overdue?",
    "Who needs a check-in?",
    "How is the team actually performing?",
    "Where did the week go?",
  ],
  resolution: "Muster brings the answers together.",
  resolutionDetail:
    "Attendance, tasks and performance live in the same place, updated by the work itself rather than by a weekly report.",
} as const;

export const WORKFLOW = {
  eyebrow: "How it works",
  headline: "From roll call to performance review",
  steps: [
    {
      title: "Muster the team",
      body: "Attendance gives managers a clear picture of who is in, who is late and who is away, without a single message asking.",
    },
    {
      title: "Assign the work",
      body: "Every task carries an owner, a priority, a deadline and an expected outcome, so nothing depends on who remembers.",
    },
    {
      title: "Track progress",
      body: "Progress is visible while the day is still running. Managers see what is moving, what is blocked and what is drifting.",
    },
    {
      title: "Understand performance",
      body: "Attendance and delivery data become evidence a manager can discuss, rather than a number that arrives too late to help.",
    },
  ],
} as const;

export const FEATURES = {
  attendance: {
    eyebrow: "Attendance",
    headline: "Start every day with a clear picture of your team.",
    body: "Check-in and check-out take one tap. Muster keeps the history, spots late arrivals against your own working hours, and flags missing checkouts before they turn into a payroll argument.",
    points: [
      "One-tap check-in and check-out",
      "Late arrivals measured against your working hours",
      "Missing checkouts detected automatically",
      "History per person, team, department and branch",
    ],
  },
  tasks: {
    eyebrow: "Task management",
    headline: "Turn responsibilities into visible work.",
    body: "Assign work with a clear owner and a real deadline. Status changes are visible to everyone, and the history stays attached to the task.",
    points: [
      "Owner, priority and deadline on every task",
      "Approvals without leaving the task",
      "Progress visible while work is in flight",
      "Full history preserved, never overwritten",
    ],
  },
  visibility: {
    eyebrow: "Team visibility",
    headline: "Know what needs attention before it becomes a problem.",
    body: "Muster surfaces exceptions rather than surveillance. Managers see where the day is going wrong early enough to do something about it.",
    points: [
      "Overdue and blocked work surfaced together",
      "Attendance exceptions grouped by team",
      "Pending approvals in one queue",
      "Workload signals, not monitoring",
    ],
  },
} as const;

export const MORNING_MUSTER = {
  eyebrow: "Morning Muster",
  headline: "The day, summarised before it starts.",
  body: "Muster assembles the day's operational picture into a single briefing: who is in, what is due, and the few things that genuinely need a decision.",
  principles: [
    "Exceptions first, not a wall of numbers",
    "Generated from real operational data",
    "Delivered on a schedule you control",
  ],
} as const;

export const PERFORMANCE = {
  eyebrow: "Performance intelligence",
  headline: "Turn activity into insight.",
  body: "Muster reads the operational record and points out patterns worth a conversation: attendance trends, completion patterns, recurring bottlenecks and progress against goals.",
  principle: "AI surfaces patterns. Managers make decisions.",
  principleBody:
    "Muster is an assistant for the people responsible for a team. It does not score, rank, promote, discipline or reduce anyone, and it never presents an output as a verdict. Every observation links back to the underlying records so a manager can check it, and disagree with it.",
  observes: [
    "Attendance and punctuality trends",
    "Task completion and on-time patterns",
    "Progress against goals",
    "Recurring bottlenecks and blockers",
    "Areas worth a conversation",
    "Strengths worth acknowledging",
  ],
} as const;

export const ROLES = {
  eyebrow: "For teams",
  headline: "One system, four different views.",
  roles: [
    {
      title: "Business owners",
      body: "See the health of your workforce and operations from one place, without requesting status updates all week.",
      focus: ["Workforce and attendance at a glance", "Where the day is going wrong"],
    },
    {
      title: "Managers",
      body: "Know who is available, what is moving, and where your attention is actually needed today.",
      focus: ["Exceptions first, not a wall of numbers", "Ownership and deadlines in view"],
    },
    {
      title: "Employees",
      body: "Know what you are responsible for, what is due, and how your work is progressing. Check in from any device.",
      focus: ["Your tasks, your deadlines", "One-tap check in and out"],
    },
    {
      title: "HR and operations",
      body: "Keep attendance, records, approvals and performance information organised and auditable.",
      focus: ["Corrections that keep their history", "Records that stay auditable"],
    },
  ],
} as const;

export const TRUST = {
  eyebrow: "Security",
  headline: "Built with trust in mind.",
  description:
    "Employee data is sensitive. Muster is designed so that access is granted deliberately, scoped to a single organization, and recorded.",
  principles: [
    {
      title: "Organization-level isolation",
      body: "Every record belongs to one organization. Access is derived from membership on the server and enforced in the database, so a request cannot reach another organization's data.",
    },
    {
      title: "Role-based access",
      body: "Permissions follow the role a person actually holds. Sensitive records such as compensation are separated so they can be scoped tightly.",
    },
    {
      title: "Secure authentication",
      body: "Sign-in is handled by the identity provider. Sessions and tokens stay server-side and are never exposed to the browser.",
    },
    {
      title: "Auditable changes",
      body: "Corrections and changes to employee records are recorded with the previous value, the new value, who made the change and why.",
    },
    {
      title: "Privacy-conscious analysis",
      body: "Assistive analysis receives only the records a manager is already entitled to see, for a defined reporting period. It never reads across organizations.",
    },
    {
      title: "The database is the source of truth",
      body: "Business rules are enforced on the server and in the database, not in the interface, so they hold regardless of how a request arrives.",
    },
  ],
  note: "This section describes how Muster is built. Formal compliance certifications are not claimed.",
} as const;

/**
 * Defence-in-depth layers shown in the security section.
 *
 * These describe the architecture the product specification already commits
 * to: business rules are enforced on the server and in the database, and the
 * interface never decides what is permitted. They are not new claims.
 */
export const TRUST_LAYERS = [
  {
    step: "01",
    title: "Interface",
    body: "What a person sees. Useful, but it never decides what is allowed. Hiding a control is not a permission.",
  },
  {
    step: "02",
    title: "Server",
    body: "Every request is treated as hostile. Identity, organization scope and permission are resolved on the server before any data is read.",
  },
  {
    step: "03",
    title: "Database",
    body: "Row-level security and constraints. The source of truth, and the final authority when the layers above disagree.",
  },
] as const;

export const FINAL_CTA = {
  headline: "Your team is already doing the work.",
  subheadline: "Muster helps you see it clearly.",
  body: "Bring attendance, tasks, daily operations and performance visibility into one workspace.",
  primaryCta: { label: "Create your organization", href: ONBOARDING_ROUTES.createOrganization },
  secondaryCta: { label: "Sign in", href: AUTH_ROUTES.login },
  /**
   * Honest about who each path is for.
   *
   * This paragraph existed to explain that self-service sign-up did *not* exist, and
   * that the only way in was to be invited by an administrator — which was true, and
   * which made the product look closed to anyone who had not been invited. It is now
   * the reverse: a new customer can create an organization and become its
   * administrator, and an existing member signs in with the address their organization
   * registered. Saying which is which is what stops a visitor landing on the wrong
   * one of the two.
   */
  status:
    "Muster is in early access. New to Muster? Create your organization and become its administrator in a couple of steps. Already set up? Sign in with the work email your organization registered for you.",
} as const;

export const FOOTER = {
  description: "Workforce Management & Performance Intelligence",
  groups: [
    {
      title: "Product",
      links: [
        { label: "Overview", href: "#product" },
        { label: "How it works", href: "#how-it-works" },
        { label: "Performance", href: "#performance" },
        { label: "Morning Muster", href: "#morning-muster" },
      ],
    },
    {
      title: "Company",
      links: [
        /*
         * Was "About" pointing at `#product`, which is the hero — the product
         * overview, not a page about the company. There is no company page, so the
         * link now names what it actually reaches: the section explaining the problem
         * Muster exists to solve.
         */
        { label: "Why Muster", href: "#problem" },
        { label: "Get started", href: ONBOARDING_ROUTES.createOrganization },
        { label: "Sign in", href: AUTH_ROUTES.login },
      ],
    },
    {
      title: "Resources",
      links: [{ label: "Security", href: "#security" }],
    },
  ],
  legal: [
    { label: "Privacy", future: true },
    { label: "Terms", future: true },
  ],
} as const;
