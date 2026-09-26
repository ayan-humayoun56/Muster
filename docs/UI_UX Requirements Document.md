# **Muster — UI/UX Requirements Document**

**Product:** Muster  
**Tagline:** *Call the roll. Run the day.*  
**Document Type:** UI/UX Requirements Document  
**Version:** 1.0  
**Status:** Draft for Implementation  
**Design Direction:** Asana-inspired, minimal, modern, accessible B2B SaaS  
**Primary UX Principle:** *Calm competence — powerful without feeling complicated.*

---

# **1\. Purpose**

This document defines the complete UI/UX requirements for Muster.

Muster is a workforce operations and performance intelligence platform. Its interface must allow employees, managers, HR administrators, and organization administrators to perform daily work quickly while giving management enough visibility to understand what is happening across the organization.

The interface must therefore balance:

* Minimalism  
* Information density  
* Ease of use  
* Accessibility  
* Professional aesthetics  
* Operational clarity  
* Consistency  
* Speed  
* Responsiveness

The visual direction should be inspired by the **design philosophy of Asana**, rather than copying its proprietary interface.

The desired feeling is:

> **Professional productivity software that feels calm, intelligent, modern and effortless to use.**

---

# **2\. UX Design Philosophy**

Muster shall follow these principles.

## **2.1 Calm Competence**

The interface should feel trustworthy and professional rather than flashy.

Avoid:

* Excessive gradients  
* Glassmorphism  
* Neon colors  
* Excessive shadows  
* Decorative animations  
* Huge illustrations  
* AI clichés  
* Excessive rounded cards  
* Visual clutter

The Asana reference describes this aesthetic as a calm, distraction-free canvas where the user's work remains the focus.

---

## **2.2 Minimal but Information-Rich**

Muster is a productivity application.

Minimalism must **not** mean hiding useful information.

The goal is:

> **Less visual noise, not less information.**

For example, a manager should be able to understand:

* Who is present  
* Who is late  
* Who is absent  
* Which tasks are overdue  
* Which tasks are blocked  
* Which approvals require attention

without opening five different pages.

---

# **3\. Design Personality**

Muster should communicate:

| Attribute | UX Requirement |
| ----- | ----- |
| Professional | Clean layouts and restrained visual language |
| Modern | Contemporary components and interaction patterns |
| Reliable | Consistent states and predictable behavior |
| Calm | Neutral base palette |
| Efficient | Minimal clicks for frequent actions |
| Intelligent | Contextual analytics and AI assistance |
| Human | Clear language rather than technical terminology |
| Accessible | WCAG-oriented interaction design |

The interface should feel suitable for a serious business environment where employees may spend several hours per day inside the product.

---

# **4\. Visual Direction**

The primary visual reference is the uploaded Asana design analysis.

The reference emphasizes:

* Neutral colors  
* White workspace  
* Muted interactive colors  
* Strong typography  
* Generous spacing  
* Subtle borders  
* Limited shadows  
* Restrained motion  
* High information clarity

The reference specifically identifies Asana's atmosphere as **"calm competence"** and describes its design as **"minimal-maximalist"**: clean surfaces combined with rich interactive density.

Muster should adopt this philosophy while developing its own identity.

---

# **5\. Color System**

## **5.1 Primary Philosophy**

Muster should use a predominantly neutral interface.

The primary UI should not depend on saturated brand colors.

### **Base palette**

Background  
\#FFFFFF

Surface  
\#F3F3F3

Border  
\#E8E8E8

Primary / Interactive  
\#646F79

Primary Dark  
\#3F474E

Text  
\#0D0D0D

Muted Text  
\#666666

Disabled  
\#A0A0A0

The uploaded Asana reference uses a white background, muted gray primary and soft surface/border colors.

---

# **6\. Semantic Colors**

Although the base interface should remain neutral, operational states require semantic colors.

### **Success**

Used for:

* Completed  
* Present  
* Approved  
* Successful operation

### **Warning**

Used for:

* Late  
* Approaching deadline  
* Pending review

### **Error**

Used for:

* Failed operation  
* Rejected task  
* Absent  
* Critical issue

### **Information**

Used for:

* Informational messages  
* System notices  
* New information

Important:

> Status must **never be communicated through color alone**.

Every status indicator must also use:

* Text  
* Icon  
* Shape  
* Position  
* or another visual cue

This follows the accessibility direction identified in the reference design.

---

# **7\. Typography**

Muster should use a modern sans-serif system.

Preferred:

Inter  
system-ui  
\-apple-system  
BlinkMacSystemFont  
"Segoe UI"  
sans-serif

If a suitable licensed font is available, it may replace Inter.

The typography philosophy should follow the reference:

* Large but restrained headings  
* Regular/medium weights  
* Strong hierarchy  
* Generous line height  
* Minimal decorative typography

The reference uses TWK Lausanne with measured hierarchy and 16px body text at 1.5 line-height.

---

# **8\. Typography Scale**

### **Display**

48–56px  
Weight: 400  
Line height: 1.1–1.2

Used sparingly.

### **Page Heading**

28–32px  
Weight: 500  
Line height: 1.2

### **Section Heading**

20–24px  
Weight: 500  
Line height: 1.3

### **Body**

16px  
Weight: 400  
Line height: 1.5

### **Secondary Text**

14px  
Weight: 400  
Line height: 1.4

### **Metadata**

12–13px  
Weight: 400–500

Do not create excessive typography levels.

---

# **9\. Spacing System**

Muster shall use an 8px-oriented spacing system.

Base values:

4  
8  
12  
16  
20  
24  
32  
40  
48  
64  
80  
112

The reference explicitly identifies an 8px-oriented spacing system and uses smaller values for component spacing and larger values for page-level sections.

### **Rules**

Use:

* 4–8px for icon/text relationships  
* 8–16px inside components  
* 16–24px between related elements  
* 24–32px between sections  
* 40–64px between major page sections

Avoid arbitrary spacing values.

---

# **10\. Border Radius**

Use a restrained radius system.

Small: 4px  
Medium: 8px  
Large: 12px  
Extra Large: 16–20px

Large 40–60px pill shapes should only be used for:

* Pills  
* Tags  
* Certain primary CTAs

Do not make every component excessively rounded.

The Asana reference similarly distinguishes tighter radii for dense UI from softer radii for friendlier interactive elements.

---

# **11\. Shadows**

Shadows must be subtle.

Preferred:

0 2px 8px rgba(0,0,0,0.08)

Use shadows for:

* Dropdowns  
* Modals  
* Floating panels  
* Popovers

Do not use shadows on every card.

Prefer:

> Borders \+ spacing \+ hierarchy

over:

> Heavy shadows.

---

# **12\. Layout Architecture**

Muster shall use a persistent application shell.

┌─────────────────────────────────────────────────────────────┐  
│ Top Bar                                                     │  
├───────────────┬─────────────────────────────────────────────┤  
│               │                                             │  
│ Sidebar       │              Main Content                   │  
│               │                                             │  
│ Navigation    │                                             │  
│               │                                             │  
│               │                                             │  
└───────────────┴─────────────────────────────────────────────┘

---

# **13\. Sidebar**

The sidebar shall contain:

### **Main Navigation**

* Home  
* My Tasks  
* Attendance  
* Employees  
* Team  
* Reports  
* Performance  
* Notifications

### **Administration**

* Organization  
* Branches  
* Departments  
* Users & Roles  
* Settings

Items should be shown based on user permissions.

---

# **14\. Sidebar UX**

The sidebar should support:

* Expanded state  
* Collapsed state  
* Tooltips when collapsed  
* Active navigation state  
* Keyboard navigation  
* Clear icons  
* Text labels

The active item must be obvious without relying only on color.

Example:

┌──────────────────────┐  
│ ◉ Home               │  
│ ○ My Tasks           │  
│ ○ Attendance         │  
│ ○ Employees         │  
│ ○ Reports            │  
└──────────────────────┘

---

# **15\. Top Navigation**

The top bar should contain:

### **Left**

* Page title  
* Breadcrumb when necessary

### **Right**

* Search  
* Notifications  
* Help  
* User avatar  
* User menu

The top bar should remain visually quiet.

---

# **16\. Global Search**

Muster should provide a global search experience.

Users should be able to search:

* Employees  
* Tasks  
* Reports  
* Departments  
* Branches

The search interface should support keyboard activation.

Preferred shortcut:

/

or

Cmd/Ctrl \+ K

---

# **17\. Dashboard Design**

Dashboards must not become collections of random cards.

Every dashboard should answer:

> **What do I need to know or do right now?**

---

# **18\. Employee Dashboard**

The employee dashboard should prioritize today's work.

### **Layout**

Good morning, Ayan

Today's attendance  
\[ Checked In 09:04 AM \]     \[ Working 3h 42m \]

Today's work  
────────────────────────────────  
3 Tasks  
1 In Progress  
1 Pending  
1 Completed

My tasks  
────────────────────────────────  
☐ Complete daily report       2:00 PM  
◉ Follow up with patients     4:00 PM  
✓ Update records              Done

The most important actions should appear above the fold.

---

# **19\. Manager Dashboard**

The manager dashboard should prioritize operational visibility.

### **First section**

Team Overview

Present     Late       Absent      Leave  
  18          2          1           3

### **Second section**

Today's Work

Completed     In Progress     Overdue     Blocked  
   42             13             5           2

### **Third section**

Needs Attention  
─────────────────────────────────  
2 missing checkouts  
5 overdue tasks  
3 pending approvals

---

# **20\. Admin Dashboard**

Admin dashboard should provide organization-level overview.

Possible sections:

* Workforce overview  
* Attendance trends  
* Task performance  
* Branch performance  
* Department performance  
* Alerts  
* Recent activity

Charts should only be used when they improve comprehension.

---

# **21\. Dashboard Card Rules**

Cards should:

* Have a clear purpose  
* Have one primary metric  
* Have a concise title  
* Provide context where useful  
* Avoid excessive decoration

Avoid:

┌───────────────────┐  
│ ✨ AI POWERED     │  
│                   │  
│ 97.4%             │  
│                   │  
│ ↑ \+3.2%           │  
│                   │  
│ Some random text  │  
└───────────────────┘

Prefer:

Attendance rate  
97.4%

↑ 3.2% from last month

---

# **22\. Tables**

Tables are critical to Muster because employee and task data can become large.

Tables shall support:

* Sorting  
* Filtering  
* Search  
* Pagination  
* Column visibility  
* Row selection  
* Bulk actions where appropriate

Example:

Employee       Department     Status      Attendance  
────────────────────────────────────────────────────  
Ayan           IT             Present     98%  
Sara           HR             Late        94%  
Ali            Accounts       Present     96%

---

# **23\. Table UX**

Tables must remain readable.

Avoid:

* Excessive columns  
* Tiny text  
* Excessive borders  
* Too many icons  
* Color-heavy cells

Use:

* Strong row hierarchy  
* Light separators  
* Adequate row height  
* Sticky headers where useful  
* Responsive horizontal scrolling

---

# **24\. Task Management UX**

Task management should be one of Muster's strongest experiences.

The interface should feel similar in philosophy to modern work-management tools:

* Fast creation  
* Clear ownership  
* Clear deadlines  
* Minimal clicks  
* Inline editing  
* Easy status updates

---

# **25\. Task List**

Example:

MY TASKS

Today

□ Prepare daily report             2:00 PM  
□ Review patient records            3:30 PM  
✓ Send branch summary               Done

Tomorrow

□ Monthly inventory report          11:00 AM

---

# **26\. Task Creation**

Task creation should be fast.

Minimum flow:

Create Task  
↓  
Title  
↓  
Assignee  
↓  
Deadline  
↓  
Priority  
↓  
Create

Advanced options can be progressively disclosed.

Do not force users to fill ten fields before creating a simple task.

---

# **27\. Task Detail**

Task detail should open in:

* Side panel  
* Modal  
* Dedicated page

depending on task complexity.

It should include:

* Title  
* Description  
* Assignee  
* Deadline  
* Priority  
* Status  
* Comments  
* Evidence  
* Activity history

---

# **28\. Attendance UX**

Attendance must be extremely simple.

The employee's primary action should be immediately visible.

Example:

Today's Attendance

09:03 AM  
Checked in

\[ Check Out \]

Working time  
04h 21m

When not checked in:

You haven't checked in yet.

\[ Check In \]

Do not bury check-in inside menus.

---

# **29\. Attendance Status Design**

Statuses should combine:

**Icon \+ text \+ semantic color**

Example:

● Present  
◐ Late  
○ Absent  
◒ Leave  
\! Missing checkout

Never use only:

Green  
Yellow  
Red

because color alone is insufficient for accessibility.

---

# **30\. Employee Profile UX**

Employee profile should use clear information hierarchy.

┌─────────────────────────────────────────┐  
│ Avatar   Ayan Humayoun                  │  
│          Software Engineer              │  
│          IT · Karachi Branch            │  
├─────────────────────────────────────────┤  
│ Overview │ Attendance │ Tasks │ History │  
└─────────────────────────────────────────┘

Tabs should be used instead of displaying everything simultaneously.

---

# **31\. Performance UX**

Performance information must avoid creating unnecessary psychological pressure.

The interface should present:

* Metrics  
* Trends  
* Context  
* Evidence  
* Manager observations

rather than a single unexplained:

> **Employee Score: 73/100**

If composite scores are eventually introduced, users must be able to understand:

> Where did this number come from?

---

# **32\. Performance Visualization**

Preferred visualizations:

* Line charts  
* Bar charts  
* Progress indicators  
* Trend indicators  
* Simple comparison tables

Avoid:

* Radar charts unless genuinely useful  
* 3D charts  
* Decorative charts  
* Gauge overload  
* Excessive gradients

---

# **33\. AI UX**

AI should feel like an assistant inside Muster rather than the entire product.

Avoid:

> "✨ AI MAGIC PERFORMANCE ENGINE"

Prefer:

> **Performance summary**

with a small AI indicator.

---

# **34\. AI Report Interface**

Example:

September Performance Review

Summary  
──────────────────────────────  
Task completion remained strong  
throughout September.

Attendance  
──────────────────────────────  
98% attendance  
2 late arrivals

Task performance  
──────────────────────────────  
94% completed on time

Areas to review  
──────────────────────────────  
Three tasks exceeded their deadlines  
during the final week.

\[ View supporting data \]  
\[ Add manager note \]

AI-generated sections must clearly indicate that they are AI-assisted.

---

# **35\. AI Explainability**

Where practical, AI observations should allow users to inspect the underlying data.

Example:

> "Task completion declined in the final week."

\[View supporting tasks\]

This prevents AI from becoming a black box.

---

# **36\. Morning Muster UX**

Morning Muster should feel like the operational command center of the product.

Example:

MORNING MUSTER  
September 25 · 8:00 PM

Attendance  
18 Present   2 Late   1 Absent   3 Leave

Today's Work  
42 Completed  
13 In Progress  
5 Overdue  
2 Blocked

Needs Attention  
─────────────────────────────  
\! 2 missing checkouts  
\! 5 overdue tasks  
\! 3 pending approvals

\[ Review attention items \]

The page should prioritize **actionable exceptions**, not simply display numbers.

---

# **37\. Notifications UX**

Notifications should be grouped by importance.

### **Priority 1**

Immediate operational action.

### **Priority 2**

Important but not urgent.

### **Priority 3**

Informational.

The notification center should support:

* Mark as read  
* Mark all as read  
* Open related item  
* Notification preferences

---

# **38\. Forms**

Forms shall follow progressive disclosure.

Simple forms:

Employee name  
Email  
Role

\[Create employee\]

Advanced settings should be hidden behind:

> Advanced options

Forms shall:

* Clearly label fields  
* Display validation close to the field  
* Preserve entered values after validation errors  
* Use appropriate input types  
* Provide clear required/optional indicators  
* Avoid unnecessary fields

---

# **39\. Error States**

Every major page must have intentional error states.

Example:

Something went wrong.

We couldn't load attendance data.

\[ Try again \]

Do not expose:

* SQL errors  
* Stack traces  
* API keys  
* Internal system information

---

# **40\. Empty States**

Empty states should be useful.

Bad:

> No data.

Good:

> No tasks yet.

> Create your first task to start tracking your team's work.

\[ Create task \]

---

# **41\. Loading States**

Use skeleton loading for content-heavy pages.

Example:

██████████████  
████████

████████████████████  
████████████████

Avoid unnecessary loading spinners for entire pages.

Buttons should show loading states when an action is processing:

\[ Creating... \]

---

# **42\. Success Feedback**

Successful actions should provide immediate feedback.

Examples:

> Task created.

> Attendance corrected.

> Employee updated.

Use lightweight:

* Toast  
* Inline confirmation  
* State transition

Do not interrupt users with unnecessary modal dialogs.

---

# **43\. Destructive Actions**

Actions such as:

* Archive employee  
* Delete task  
* Remove user  
* Change sensitive information

must require appropriate confirmation.

Confirmation dialogs should explain:

1. What will happen  
2. Whether it can be undone  
3. What data is affected

Example:

> Archive this employee?

> Their account will be disabled, but historical attendance and task records will be preserved.

\[Cancel\] \[Archive employee\]

---

# **44\. Accessibility Requirements**

Accessibility is a **core requirement**, not a later enhancement.

Target:

> **WCAG 2.2 AA**

Where practical, exceed AA requirements.

The reference design emphasizes strong text contrast, touch targets, visible focus indicators, reduced motion considerations, and not relying on color alone.

---

# **45\. Keyboard Accessibility**

Every interactive feature must be usable with a keyboard.

Users must be able to:

* Navigate menus  
* Open dialogs  
* Submit forms  
* Navigate tables  
* Change task status  
* Search  
* Navigate dashboards  
* Close modals  
* Move between form fields

Required visible focus state:

┌──────────────────┐  
│ Create Task      │  
└──────────────────┘  
      ↑  
  visible focus

The focus indicator should not depend solely on subtle color changes.

The reference recommends a clearly visible high-contrast focus indicator.

---

# **46\. Screen Reader Requirements**

Use semantic HTML:

* `header`  
* `nav`  
* `main`  
* `aside`  
* `section`  
* `button`  
* `form`  
* `table`

Do not use clickable `<div>` elements when a button or link is appropriate.

All meaningful icons require accessible labels.

Decorative icons should be hidden from screen readers.

---

# **47\. Color Accessibility**

Color must never be the only mechanism for communicating:

* Attendance  
* Task status  
* Errors  
* Warnings  
* Success  
* Priority

For example:

Bad:

> Red \= overdue

Good:

> ⚠ Overdue

with color as additional reinforcement.

---

# **48\. Contrast**

Normal text should meet at least:

> **4.5:1**

Large text:

> **3:1**

UI components and meaningful graphical objects should also maintain sufficient contrast.

The uploaded reference reports approximately 18.5:1 for its near-black body text against white and approximately 4.6:1 for white text on its primary gray.

Muster should avoid borderline contrast for ordinary body text even if technically compliant.

---

# **49\. Touch Targets**

Interactive controls should generally provide at least:

> **44 × 44px**

touch area.

This applies to:

* Buttons  
* Icon buttons  
* Checkboxes  
* Navigation items  
* Mobile controls

The visual reference similarly identifies generous interactive sizing as an accessibility consideration.

---

# **50\. Motion & Animation**

Motion must be functional.

Recommended:

Fast: 100ms  
Normal: 200ms  
Slow: 300ms

The uploaded reference uses 100–300ms durations with ease-in-out timing.

Use motion for:

* Menu transitions  
* Dialogs  
* Toasts  
* Status changes  
* Expand/collapse  
* Loading transitions

Do not animate:

* Every card  
* Every hover  
* Every page  
* Large decorative backgrounds

---

# **51\. Reduced Motion**

The application must respect:

prefers-reduced-motion

Users who prefer reduced motion should receive:

* Instant transitions  
* No unnecessary movement  
* No parallax  
* No looping decorative animation

---

# **52\. Responsive Design**

Muster must work across:

* Desktop  
* Laptop  
* Tablet  
* Mobile

Primary design target:

> Desktop productivity experience

Secondary:

> Mobile operational experience

---

# **53\. Desktop**

Desktop should provide:

* Persistent sidebar  
* Multi-column dashboards  
* Data-rich tables  
* Expanded task views  
* Full analytics

Target:

1280px+

---

# **54\. Tablet**

Tablet should:

* Collapse sidebar when necessary  
* Reduce columns  
* Maintain readable tables  
* Preserve major workflows

---

# **55\. Mobile**

Mobile should prioritize:

* Attendance  
* Tasks  
* Notifications  
* Approvals  
* Personal dashboard

The navigation should transform into a mobile-friendly pattern.

Example:

Home  
Tasks  
Attendance  
Notifications  
More

Do not simply shrink the desktop interface.

---

# **56\. Responsive Breakpoints**

Use practical breakpoints rather than excessive breakpoint fragmentation.

Suggested:

\<640px     Mobile  
640–767px  Large mobile  
768–1023px Tablet  
1024–1279px Desktop  
1280px+    Large desktop

The Asana reference demonstrates strong investment in responsive layouts, with major breakpoint clusters around tablet, desktop and large desktop widths.

---

# **57\. Design System**

Muster shall use a reusable component system.

Core components:

* Button  
* Icon Button  
* Input  
* Select  
* Combobox  
* Checkbox  
* Radio  
* Switch  
* Badge  
* Avatar  
* Tooltip  
* Dropdown  
* Modal  
* Drawer  
* Toast  
* Tabs  
* Card  
* Table  
* Pagination  
* Breadcrumb  
* Date Picker  
* Calendar  
* Progress  
* Skeleton  
* Empty State  
* Alert  
* Command Menu

Components should be built once and reused.

---

# **58\. Component States**

Every interactive component must define:

* Default  
* Hover  
* Focus  
* Active  
* Disabled  
* Loading  
* Error  
* Selected

For example:

Button

Default  
Hover  
Focus  
Pressed  
Disabled  
Loading

The coding agent must not invent states independently for every page.

---

# **59\. Iconography**

Use a consistent icon library.

Recommended:

> **Lucide Icons**

Icons should:

* Have consistent stroke weight  
* Be used sparingly  
* Support accessibility  
* Never replace necessary text

Example:

✓ Completed  
⚠ Overdue  
＋ Create task

---

# **60\. Avatar System**

Employee avatars should support:

* Profile image  
* Initials fallback  
* Accessible name  
* Status indicator when appropriate

Example:

\[A\]  
Ayan

---

# **61\. Data Density**

Muster is an enterprise/work-management product.

The interface must support high information density without becoming cluttered.

Use:

* Compact tables  
* Clear grouping  
* Whitespace  
* Strong alignment  
* Consistent columns

Avoid:

* Oversized cards  
* Excessive empty space  
* Tiny text  
* Too many decorative elements

---

# **62\. HCI Requirements**

Muster shall follow core Human-Computer Interaction principles.

## **Visibility**

Users should always understand:

> What is happening?

---

## **Feedback**

Every important action should produce feedback.

Example:

> Task completed ✓

---

## **Consistency**

The same action must behave the same way throughout the application.

---

## **Recognition Over Recall**

Users should not have to remember information from another page.

Show relevant context when needed.

---

## **Error Prevention**

Prevent invalid actions where possible.

Example:

Don't allow:

> Check out before checking in.

---

## **User Control**

Users should be able to:

* Cancel  
* Undo where practical  
* Go back  
* Edit  
* Review before destructive actions

---

## **Progressive Disclosure**

Do not expose advanced functionality until it is needed.

---

# **63\. Cognitive Load**

Muster must minimize unnecessary cognitive load.

Avoid:

* Too many choices  
* Long forms  
* Excessive notifications  
* Dense dashboards without hierarchy  
* Unclear terminology

A user should quickly answer:

> Where am I?

> What happened?

> What do I need to do?

> What happens next?

---

# **64\. Information Architecture**

Recommended structure:

Muster  
│  
├── Home  
│  
├── My Work  
│   ├── My Tasks  
│   ├── Attendance  
│   └── Goals  
│  
├── Team  
│   ├── Team Overview  
│   ├── Tasks  
│   └── Attendance  
│  
├── People  
│   ├── Employees  
│   ├── Departments  
│   └── Branches  
│  
├── Performance  
│   ├── Analytics  
│   ├── Reviews  
│   └── AI Reports  
│  
├── Reports  
│  
└── Administration  
    ├── Organization  
    ├── Users & Roles  
    └── Settings

Navigation should adapt to the user's role.

---

# **65\. UX Writing**

Muster should use simple language.

Prefer:

> Create task

instead of:

> Initialize workflow entity

Prefer:

> Check in

instead of:

> Initiate attendance session

Prefer:

> Needs attention

instead of:

> Critical operational exceptions

UX copy should be:

* Short  
* Human  
* Direct  
* Professional  
* Non-technical

---

# **66\. Empty State Writing**

Empty states should explain:

1. What is missing  
2. Why it matters  
3. What the user can do

Example:

> **No tasks yet**  
> Tasks assigned to you will appear here.

---

# **67\. Notifications Writing**

Avoid robotic language.

Bad:

> ATTENDANCE\_EVENT\_TRIGGERED

Good:

> You haven't checked out today.

---

# **68\. AI Writing**

AI-generated content should:

* Avoid exaggerated claims  
* Clearly distinguish observations from recommendations  
* Mention relevant limitations  
* Avoid judgmental language

Bad:

> Ayan is an unreliable employee.

Better:

> Three assigned tasks exceeded their deadlines during this reporting period.

---

# **69\. Accessibility \+ AI**

AI-generated interfaces and reports must remain accessible.

AI must not produce UI content that depends entirely on:

* Color  
* Animation  
* Visual position

Important information must remain understandable in text.

---

# **70\. Security UX**

Security controls should be understandable.

For sensitive actions:

You are changing salary information.

Only HR administrators can access this information.

\[Cancel\] \[Continue\]

Permission errors should explain the problem without exposing sensitive information.

---

# **71\. Onboarding**

Future SaaS onboarding should be simple.

Example:

Welcome to Muster

Let's set up your organization.

1\. Organization  
2\. Branches  
3\. Departments  
4\. Employees  
5\. Working hours  
6\. Done

Avoid forcing administrators through unnecessary configuration.

---

# **72\. First-Time Employee Experience**

After first login:

Welcome, Ayan.

Your workspace is ready.

Today's focus:  
3 tasks  
1 deadline  
Attendance not started

\[ Check in \]

The first experience should immediately communicate the product's value.

---

# **73\. Performance Requirements for UI**

The interface should feel fast.

Prioritize:

* Fast navigation  
* Optimistic updates where safe  
* Skeleton loading  
* Pagination  
* Virtualization for very large datasets  
* Lazy loading for heavy charts  
* Minimal client-side JavaScript

Do not sacrifice usability merely to achieve visual effects.

---

# **74\. Vibe-Coding Design Rules**

Because Muster will be built using AI coding agents, these requirements are mandatory.

## **Rule 1**

Do not invent a new UI pattern when an existing component can be reused.

## **Rule 2**

Do not create page-specific button styles.

## **Rule 3**

Do not introduce arbitrary colors.

## **Rule 4**

Do not introduce arbitrary spacing values.

## **Rule 5**

Do not create arbitrary border-radius values.

## **Rule 6**

Do not create unnecessary animations.

## **Rule 7**

Every new component must follow the design system.

## **Rule 8**

Every page must support loading, empty, error and success states.

## **Rule 9**

Every interactive component must support keyboard focus.

## **Rule 10**

Every important workflow must be tested at mobile and desktop widths.

---

# **75\. AI Coding Agent Design Instructions**

The repository should contain a dedicated UI/UX specification available to the coding agent.

Recommended:

docs/  
├── ui-ux-requirements.md  
├── design-system.md  
├── accessibility.md  
└── interaction-patterns.md

`AGENTS.md` should explicitly instruct the agent:

Before creating UI:

1\. Read docs/ui-ux-requirements.md  
2\. Read docs/design-system.md  
3\. Reuse existing components  
4\. Follow accessibility requirements  
5\. Follow spacing and typography tokens  
6\. Do not invent new visual patterns without justification  
7\. Test responsive behavior  
8\. Test keyboard navigation

---

# **76\. Design Tokens**

The design system should be implemented as centralized tokens.

Example:

colors  
typography  
spacing  
radius  
shadows  
motion  
breakpoints

Pages should consume tokens rather than hard-coded values.

---

# **77\. UI Testing Requirements**

The UI must be tested for:

### **Functional usability**

* Buttons work  
* Forms work  
* Navigation works  
* Dialogs work

### **Accessibility**

* Keyboard navigation  
* Focus states  
* Screen reader labels  
* Contrast  
* Form labels

### **Responsive**

* Mobile  
* Tablet  
* Desktop

### **Visual consistency**

* Typography  
* Spacing  
* Colors  
* Components  
* States

---

# **78\. UX Acceptance Criteria**

Muster's UI/UX MVP shall not be considered complete unless:

### **Visual**

* Interface is minimal and professional.  
* Visual hierarchy is obvious.  
* Colors are restrained.  
* Typography is consistent.  
* Components share a common design system.

### **Usability**

* Common tasks require minimal steps.  
* Navigation is predictable.  
* Users can understand system state.  
* Errors are recoverable.  
* Empty states are useful.

### **Accessibility**

* Keyboard navigation works.  
* Focus states are visible.  
* Semantic HTML is used.  
* Color is not the sole status indicator.  
* Contrast meets WCAG AA.  
* Touch targets are appropriately sized.  
* Reduced motion is respected.

### **Responsive**

* Desktop works correctly.  
* Tablet works correctly.  
* Mobile workflows remain usable.  
* Tables adapt appropriately.

### **Consistency**

* Buttons behave consistently.  
* Forms behave consistently.  
* Dialogs behave consistently.  
* Notifications behave consistently.  
* Status indicators use consistent semantics.

---

# **79\. Visual Quality Bar**

Muster should feel like a product that could realistically compete visually with modern B2B productivity software.

The target is:

**Asana-like philosophy**

* 

**Modern SaaS usability**

* 

**Strong HCI**

* 

**Accessibility-first interaction**

* 

**Muster's own identity**

It should **not** become a clone of Asana.

---

# **80\. Final Design Principle**

The entire Muster interface should follow one rule:

> **Make the important obvious, the common effortless, the complex manageable, and the interface quiet.**

Muster should not try to impress users with visual effects.

It should impress them because:

* They understand the dashboard immediately.  
* Checking in takes seconds.  
* Creating a task feels effortless.  
* Managers instantly see what needs attention.  
* Employees know exactly what they need to do.  
* Reports are understandable.  
* AI feels useful rather than gimmicky.  
* Accessibility does not feel bolted on.  
* The interface remains calm even when the amount of information grows.

**Muster's UX identity:**

> **Minimal. Operational. Human. Accessible. Intelligent.**

And its visual identity should communicate:

> **Call the roll. Run the day.**

