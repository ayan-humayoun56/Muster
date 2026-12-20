import { describe, expect, it } from "vitest";

import {
  BLOCKED_EMPLOYEE_STATUSES,
  EMPLOYEE_STATUS_VALUES,
  isActiveEmployment,
  resolveDisplayName,
} from "@/features/session/types";
import type { Employee, Profile, SessionUser } from "@/features/session/types";

const user: SessionUser = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "a.muhammad@nrq.example",
  emailVerified: true,
};

const profile: Profile = {
  id: user.id,
  full_name: "Amina Muhammad",
  avatar_url: null,
  phone: null,
};

const employee: Employee = {
  id: "22222222-2222-4222-8222-222222222222",
  employee_number: "NRQ-001",
  first_name: "Amina",
  last_name: "Muhammad",
  display_name: "Amina Muhammad",
  job_title: "Receptionist",
  employment_status: "ACTIVE",
  avatar_url: null,
  branch_id: null,
  department_id: null,
  manager_employee_id: null,
};

describe("resolveDisplayName", () => {
  it("prefers the profile the user maintains about themselves", () => {
    // A user can correct their own name without asking HR, so their profile is the
    // most current source and the one they would expect to see.
    expect(resolveDisplayName(user, profile, employee)).toBe("Amina Muhammad");
  });

  it("falls back to the employee record when there is no profile", () => {
    expect(resolveDisplayName(user, null, employee)).toBe("Amina Muhammad");
  });

  it("treats a blank profile name as absent", () => {
    // Whitespace-only is what an input that was cleared and re-submitted leaves
    // behind. Rendering it as a name would put a blank gap in the greeting.
    expect(resolveDisplayName(user, { ...profile, full_name: "   " }, employee)).toBe(
      "Amina Muhammad",
    );
  });

  it("falls back to the email local part when there is no name anywhere", () => {
    expect(resolveDisplayName(user, null, null)).toBe("a.muhammad");
  });

  it("returns a neutral word rather than an empty string", () => {
    // The last resort has to be a word. An empty string renders as "Good morning, .",
    // and a placeholder like "User" could be mistaken for a real name.
    const anonymous: SessionUser = { ...user, email: null };

    expect(resolveDisplayName(anonymous, null, null)).toBe("there");
  });
});

describe("isActiveEmployment", () => {
  it("allows the statuses that permit normal application use", () => {
    // Stated from the enum rather than guessed: "PROBATION" is not a member of
    // `employee_status`, so writing it here would have been a type error rather than
    // a test of the intended behaviour.
    for (const status of ["ACTIVE", "ON_LEAVE"] as const) {
      expect(isActiveEmployment(status), `${status} should be allowed`).toBe(true);
    }
  });

  it("withholds the application for the states that end or suspend work", () => {
    // The account outlives the employment by design, so history survives. What
    // changes is the *product* the person is offered, and that is handled
    // explicitly here rather than by a load failure.
    for (const status of BLOCKED_EMPLOYEE_STATUSES) {
      expect(isActiveEmployment(status), `${status} should be blocked`).toBe(false);
    }
  });

  it("withholds it for termination specifically", () => {
    // Stated separately because it is the case with the strongest claim on the
    // behaviour: a terminated employee must not keep a working application.
    expect(isActiveEmployment("TERMINATED")).toBe(false);
  });
  it("names a reason for every status it blocks", () => {
    // The screen that explains a blocked employment needs copy per status, and the
    // two lists are maintained in different files. Without this, adding a status to
    // `BLOCKED_EMPLOYEE_STATUSES` would compile, pass every test, and then render
    // `undefined` for a real person who has just been let go.
    const statuses: readonly string[] = Object.values(EMPLOYEE_STATUS_VALUES);

    for (const status of BLOCKED_EMPLOYEE_STATUSES) {
      expect(statuses, `${status} blocks access but has no explanation`).toContain(
        status,
      );
    }
  });

  it("does not block a status that lets the person work", () => {
    // The inverse, because the failure is worse: a status wrongly listed as blocked
    // silently locks a current employee out of their own attendance and tasks.
    for (const status of ["ACTIVE", "ON_LEAVE"] as const) {
      expect(BLOCKED_EMPLOYEE_STATUSES).not.toContain(status);
    }
  });
});
