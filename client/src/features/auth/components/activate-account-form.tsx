"use client";

import { useActionState } from "react";

import { activateAccountAction } from "@/features/auth/actions/activate";
import { AuthField, AuthFormError } from "@/features/auth/components/auth-field";
import { AuthSubmitButton } from "@/features/auth/components/auth-submit-button";
import { PasswordInput } from "@/features/auth/components/password-input";
import type { AuthActionState } from "@/features/auth/lib/schemas";

/**
 * Choose a first password for an invited account.
 *
 * ## Why there is no client-side session check here
 *
 * `ResetPasswordForm` has to run one: the recovery token arrives in a URL fragment,
 * only the browser can read it, and the session does not exist until the browser has
 * exchanged it. This form has no such problem. `activate-account/link` performs the
 * exchange server-side and the page has already confirmed a session exists before
 * rendering this — so a check here would be a second, weaker answer to a question
 * the server has already answered authoritatively.
 *
 * The password change itself still runs on the server, where `updateUser` is scoped
 * to that session. Establishing a session and being authorised are separate
 * questions, and only the second one is answered here.
 *
 * ## Why the email is shown but not editable
 *
 * It confirms which account the invitation created, which is the question somebody
 * is actually asking at this moment — "is this the right one?". It is not an input
 * because the address belongs to the organization, which set it during
 * provisioning. Rendering it as a field would suggest it could be changed here, and a
 * changed address would silently detach the account from the membership that was
 * created for it.
 */
export function ActivateAccountForm({ email }: { email: string | null }) {
  const [state, formAction] = useActionState<AuthActionState, FormData>(
    activateAccountAction,
    {},
  );

  const errors = state.errors ?? {};

  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      {email ? (
        <p className="text-small text-muted-foreground">
          Setting a password for{" "}
          <span className="font-medium text-foreground break-all">{email}</span>
        </p>
      ) : null}

      <AuthField
        label="Create a password"
        name="password"
        error={errors.password}
        hint="At least 8 characters, with an uppercase letter, a lowercase letter and a number."
      >
        {({ id, name, ...aria }) => (
          <PasswordInput id={id} name={name} autoComplete="new-password" {...aria} />
        )}
      </AuthField>

      <AuthField
        label="Confirm password"
        name="confirmPassword"
        error={errors.confirmPassword}
      >
        {({ id, name, ...aria }) => (
          <PasswordInput id={id} name={name} autoComplete="new-password" {...aria} />
        )}
      </AuthField>

      <AuthFormError message={state.formError} />

      <AuthSubmitButton pendingLabel="Creating your account">
        Create password
      </AuthSubmitButton>
    </form>
  );
}
