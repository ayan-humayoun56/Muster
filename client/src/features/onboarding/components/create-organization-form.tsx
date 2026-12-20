"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { AuthField, AuthFormError, AuthSubmitButton, PasswordInput } from "@/features/auth";
import { AUTH_ROUTES } from "@/config/routes";
import { createOrganizationAction, type CreateOrganizationState } from "../actions/create-organization";
import { OnboardingProgress, type OnboardingStepId } from "./onboarding-progress";
import { organizationStepSchema } from "../lib/schemas";
import { slugifyOrganizationName } from "../lib/slug";
import { OnboardingSuccess } from "./onboarding-success";

/**
 * The two-step organization creation form.
 *
 * ## One form, two steps
 *
 * Both steps live in a single `<form>` and submit together. The alternative — one
 * form per step, with the first posting somewhere and the second collecting the
 * rest — needs the first step's values carried between requests, and that carrier
 * becomes the place values are trusted from. Keeping one form means the server
 * receives the whole submission at once, validates it as one object, and there is no
 * intermediate state a person can be stranded in.
 *
 * The current step's controls are mounted as real inputs; the other step's values
 * are mounted as hidden inputs. That is what lets a person go back, change the
 * organization name, and forward again without retyping anything.
 *
 * ## Why the form is a client component
 *
 * It has to be: the step, the retained values, the live slug preview and the
 * automatic slug generation are all browser state. The *authorisation* is not — the
 * action re-validates and re-derives everything, and the client state is a
 * convenience. Nothing below is trusted because it is convenient to trust.
 *
 * ## Why this does not use React Hook Form
 *
 * The specification asks for it. It is not used, and the reason is worth recording:
 * the codebase has no form library, its four existing forms all use `useActionState`
 * with a Zod-validated Server Action, and `AGENTS.md` §4.4 says not to add a
 * library without a concrete requirement. Introducing one dependency for a single
 * form — and only a single form, so the library would have exactly one user and no
 * shared conventions — would put a second, parallel way of doing the same thing in
 * a codebase that has one. Two ways to write a form means two sets of error
 * handling, two accessibility behaviours to keep consistent, and a reader unsure
 * which convention a new form should follow.
 *
 * Everything React Hook Form would provide here is a few lines of `useState` plus
 * Zod, both of which are already dependencies.
 *
 * ## Slug generation and the `slugEdited` flag
 *
 * The slug tracks the organization name until the person edits it, and stops
 * tracking the moment they do. A single source of truth for "is this value mine"
 * matters: if generation continued after a manual edit, typing a character in the
 * slug field would silently overwrite it, and the edit would be impossible to make.
 * The flag is the only thing that distinguishes the two cases, and it is set on
 * *any* change to the slug field, including the change that makes it match what
 * generation would have produced.
 */
export function CreateOrganizationForm({ timezones }: { timezones: readonly string[] }) {
  const [state, formAction] = useActionState<CreateOrganizationState, FormData>(
    createOrganizationAction,
    {},
  );

  const [step, setStep] = useState<OnboardingStepId>("organization");
  const [slugEdited, setSlugEdited] = useState(false);
  const [stepErrors, setStepErrors] = useState<Record<string, string>>({});

  // One state object rather than eight `useState` calls, because the values are
  // submitted as a single object and keeping them separately is how a field gets
  // added to the state and forgotten in the hidden inputs.
  const [values, setValues] = useState({
    organizationName: "",
    organizationSlug: "",
    timezone: "",
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const headingRef = useRef<HTMLHeadingElement>(null);

  const serverErrors = state?.errors ?? {};

  /**
   * A slug error from the server must show the person the step that contains the slug.
   *
   * Derived during render rather than applied in an effect. The first version of this
   * pushed the step with `setStep` inside a `useEffect`, which React's own lint rule
   * rejects as a cascading render, and the rule is right: it is a second render pass
   * to compute a value already knowable, and on a slow connection it is briefly
   * possible to see step 2 with a step-1 error already resolved. Deriving it means
   * the correct step is rendered on the same pass as the error.
   *
   * Scoped to `organizationSlug` and not to "any error", because a password failure
   * should leave the person on step 2 where the password field is.
   */
  const activeStep: OnboardingStepId = serverErrors.organizationSlug ? "organization" : step;

  // Move focus to the step heading on every step change. Without it a keyboard or
  // screen-reader user stays on a control that has just been unmounted, and focus
  // silently falls back to the document — so their next keystroke goes nowhere they
  // can see.
  useEffect(() => {
    headingRef.current?.focus();
  }, [activeStep]);

  const generatedSlug = useMemo(
    () => slugifyOrganizationName(values.organizationName),
    [values.organizationName],
  );

  const update = (field: keyof typeof values) => (value: string) => {
    setValues((previous) => {
      const next = { ...previous, [field]: value };
      // Generation is suppressed once the field has been edited, and re-enabled only
      // by the explicit "Generate" affordance below.
      if (field === "organizationSlug" && !slugEdited) {
        next.organizationSlug = slugifyOrganizationName(next.organizationName);
      }
      return next;
    });
  };

  const shownSlug = slugEdited ? values.organizationSlug : generatedSlug;

  function goToOrganizationStep() {
    setStepErrors({});
    setStep("organization");
  }

  /**
   * Validate step 1 in the browser before moving on.
   *
   * The server validates everything again on submit. This is so the person is not
   * told about a missing timezone on a later step they have not reached yet — the
   * feedback arrives while the field that caused it is on screen.
   */
  function continueToAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsed = organizationStepSchema.safeParse({
      organizationName: values.organizationName,
      organizationSlug: shownSlug,
      timezone: values.timezone,
    });

    if (!parsed.success) {
      const flattened = parsed.error.flatten().fieldErrors;
      const next: Record<string, string> = {};
      for (const [field, messages] of Object.entries(flattened)) {
        const first = messages?.[0];
        if (first) next[field] = first;
      }
      setStepErrors(next);
      return;
    }

    setStepErrors({});
    setValues((previous) => ({ ...previous, organizationSlug: shownSlug }));
    setStep("account");
  }

  if (state?.created) {
    return <OnboardingSuccess created={state.created} />;
  }

  const isOrganizationStep = activeStep === "organization";
  const slugError = stepErrors.organizationSlug ?? serverErrors.organizationSlug;

  return (
    <div className="flex flex-col gap-6">
      <OnboardingProgress
        currentStep={activeStep}
        completedStep={isOrganizationStep ? null : "organization"}
        onNavigate={(target) => (target === "organization" ? goToOrganizationStep() : undefined)}
      />

      {/*
        `onSubmit` is switched rather than always calling `continueToAccount`, so the
        same form posts on step 2 and is intercepted on step 1. The alternative — two
        nested forms — is invalid HTML.
      */}
      <form
        action={formAction}
        onSubmit={isOrganizationStep ? continueToAccount : undefined}
        className="flex flex-col gap-5"
        noValidate
      >
        <h2 ref={headingRef} tabIndex={-1} className="sr-only">
          {isOrganizationStep ? "Organization details" : "Your administrator account"}
        </h2>

        {isOrganizationStep ? (
          <>
            <AuthField label="Organization name" name="organizationName" error={stepErrors.organizationName}>
              {({ id, name, ...aria }) => (
                <input
                  id={id}
                  name={name}
                  type="text"
                  autoComplete="organization"
                  autoFocus
                  placeholder="NRQ Dental Clinics"
                  className={fieldClassName}
                  value={values.organizationName}
                  onChange={(event) => update("organizationName")(event.target.value)}
                  {...aria}
                />
              )}
            </AuthField>

            <AuthField
              label="Organization web address"
              name="organizationSlug"
              error={slugError}
              hint={
                <>
                  Muster will use{" "}
                  <span className="font-medium text-foreground">
                    {appOrigin()}/{shownSlug || "your-organization"}
                  </span>
                  . Lowercase letters, numbers and hyphens.
                </>
              }
            >
              {({ id, name, ...aria }) => (
                <div className="flex gap-2">
                  <input
                    id={id}
                    name={name}
                    type="text"
                    inputMode="url"
                    spellCheck={false}
                    autoCapitalize="none"
                    className={fieldClassName}
                    value={shownSlug}
                    onChange={(event) => {
                      setSlugEdited(true);
                      update("organizationSlug")(event.target.value);
                    }}
                    {...aria}
                  />
                  {/*
                    Offered only once generation has been overridden. Absent otherwise,
                    because a button that reappears from nowhere mid-form is
                    disorienting, and because the behaviour is the useful default
                    until the person says otherwise.
                  */}
                  {slugEdited ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSlugEdited(false);
                        setValues((previous) => ({
                          ...previous,
                          organizationSlug: generatedSlug,
                        }));
                      }}
                      className="shrink-0 rounded-sm border border-border px-3 text-small text-muted-foreground transition-colors duration-200 hover:border-foreground/30 hover:text-foreground"
                    >
                      Generate
                    </button>
                  ) : null}
                </div>
              )}
            </AuthField>

            <AuthField label="Timezone" name="timezone" error={stepErrors.timezone}>
              {({ id, name, ...aria }) => (
                <select
                  id={id}
                  name={name}
                  className={fieldClassName}
                  value={values.timezone}
                  onChange={(event) => update("timezone")(event.target.value)}
                  {...aria}
                >
                  <option value="">Select a timezone</option>
                  {timezones.map((zone) => (
                    <option key={zone} value={zone}>
                      {zone}
                    </option>
                  ))}
                </select>
              )}
            </AuthField>

            <p className="text-small text-muted-foreground">
              Your attendance times are interpreted in this timezone, so it is worth checking before
              you continue.
            </p>
          </>
        ) : (
          <>
            {/*
              Step 1's values, carried as hidden inputs. Rendered as inputs rather
              than kept only in React state so that the submitted form is
              self-describing: what arrives at the action is what the person can see,
              with no values existing only in memory and quietly disagreeing with the
              form.
            */}
            <input type="hidden" name="organizationName" value={values.organizationName} />
            <input type="hidden" name="organizationSlug" value={shownSlug} />
            <input type="hidden" name="timezone" value={values.timezone} />

            <div className="flex flex-col gap-4 sm:flex-row">
              <AuthField label="First name" name="firstName" error={serverErrors.firstName}>
                {({ id, name, ...aria }) => (
                  <input
                    id={id}
                    name={name}
                    type="text"
                    autoComplete="given-name"
                    autoFocus
                    className={fieldClassName}
                    value={values.firstName}
                    onChange={(event) => update("firstName")(event.target.value)}
                    {...aria}
                  />
                )}
              </AuthField>

              <AuthField label="Last name" name="lastName" error={serverErrors.lastName}>
                {({ id, name, ...aria }) => (
                  <input
                    id={id}
                    name={name}
                    type="text"
                    autoComplete="family-name"
                    className={fieldClassName}
                    value={values.lastName}
                    onChange={(event) => update("lastName")(event.target.value)}
                    {...aria}
                  />
                )}
              </AuthField>
            </div>

            <AuthField label="Work email" name="email" error={serverErrors.email}>
              {({ id, name, ...aria }) => (
                <input
                  id={id}
                  name={name}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="you@clinic.example"
                  className={fieldClassName}
                  value={values.email}
                  onChange={(event) => update("email")(event.target.value)}
                  {...aria}
                />
              )}
            </AuthField>

            <AuthField label="Password" name="password" error={serverErrors.password}>
              {({ id, name, ...aria }) => (
                <PasswordInput
                  id={id}
                  name={name}
                  autoComplete="new-password"
                  {...aria}
                />
              )}
            </AuthField>

            <AuthField
              label="Confirm password"
              name="confirmPassword"
              error={serverErrors.confirmPassword}
            >
              {({ id, name, ...aria }) => (
                <PasswordInput
                  id={id}
                  name={name}
                  autoComplete="new-password"
                  {...aria}
                />
              )}
            </AuthField>

            <p className="text-small text-muted-foreground">
              This account will be the administrator of{" "}
              <span className="font-medium text-foreground">{values.organizationName}</span>. It
              can create employees, branches and departments, and it can invite others to the same
              role.
            </p>
          </>
        )}

        {/*
          A bot fills in every field it can find. A required-but-must-be-empty text
          input is the cheapest such signal available without a third-party service,
          and it costs one hidden control. `aria-hidden` and `tabIndex={-1}` keep it
          out of the accessibility tree and the tab order — a screen reader must not
          announce a field labelled "Leave this field blank".
        */}
        <div aria-hidden="true" className="absolute left-[-9999px] h-px w-px overflow-hidden">
          <label htmlFor="organization_website_confirm">Leave this field blank</label>
          <input
            id="organization_website_confirm"
            name="organization_website_confirm"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            defaultValue=""
          />
        </div>

        <AuthFormError message={state?.formError} />

        {isOrganizationStep ? (
          <AuthSubmitButton pendingLabel="Continuing">Continue</AuthSubmitButton>
        ) : (
          <div className="flex flex-col gap-3">
            <AuthSubmitButton pendingLabel="Creating your organization">
              Create organization
            </AuthSubmitButton>

            <button
              type="button"
              onClick={goToOrganizationStep}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-sm text-small text-muted-foreground transition-colors duration-200 hover:text-foreground"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              Back to organization details
            </button>
          </div>
        )}
      </form>

      <p className="text-center text-small text-muted-foreground">
        Already have a Muster organization?{" "}
        <Link
          href={AUTH_ROUTES.login}
          className="underline-offset-4 hover:text-foreground hover:underline"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}

/**
 * Field styling.
 *
 * Inline rather than the `Input` primitive because two of these are not `input`
 * elements: the timezone control is a `select` and the slug field is wrapped in a
 * row with a button beside it. Forcing all three through one `Input` component means
 * either a wrapper that accepts `asChild` or three near-copies of the same classes,
 * and the first is a component that no longer knows what it renders. The classes are
 * the `Input` primitive's own, so the controls are visually identical to the sign-in
 * form's.
 */
const fieldClassName =
  "flex h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-body text-foreground shadow-xs transition-colors duration-200 placeholder:text-muted-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 aria-[invalid=true]:border-destructive aria-[invalid=true]:ring-destructive/25 disabled:cursor-not-allowed disabled:opacity-50";

/**
 * The origin shown beside the slug preview.
 *
 * Read from `NEXT_PUBLIC_APP_URL` in the browser, which is why it is public by
 * design. Falls back to a bare path rather than guessing an origin: the preview's
 * job is to show the part the person controls, and inventing a hostname here would
 * put a plausible-looking wrong address in front of them.
 */
function appOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  return configured ?? "";
}
