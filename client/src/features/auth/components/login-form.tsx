"use client";

import { useActionState, useId } from "react";
import Link from "next/link";

import { Input } from "@/components/ui/input";
import { AUTH_ROUTES } from "@/config/routes";
import { loginAction } from "@/features/auth/actions/login";
import { AuthField, AuthFormError } from "@/features/auth/components/auth-field";
import { AuthSubmitButton } from "@/features/auth/components/auth-submit-button";
import { CapsLockHint } from "@/features/auth/components/caps-lock-hint";
import { PasswordInput } from "@/features/auth/components/password-input";
import type { AuthActionState } from "@/features/auth/lib/schemas";

/**
 * Sign-in form.
 *
 * A client component because it is submitted through a Server Action: the action
 * authenticates, and the cookies land on the same response that renders the
 * redirect target. See `loginAction` for why that beats a browser-side sign-in.
 *
 * `redirectTo` is carried in a hidden input so the destination survives the round
 * trip. It is re-validated inside the action — a hidden field is visible and
 * editable in the page source, so it is a hint, never a decision.
 */
export function LoginForm({ redirectTo }: { redirectTo?: string | undefined }) {
  const [state, formAction] = useActionState<AuthActionState, FormData>(loginAction, {});
  // Shared with `AuthField` so the Caps Lock hint can observe the real input.
  const passwordId = useId();

  const errors = state.errors ?? {};

  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      {redirectTo ? <input type="hidden" name="redirectTo" value={redirectTo} /> : null}

      <AuthField label="Work email" name="email" error={errors.email}>
        {({ id, name, ...aria }) => (
          <Input
            id={id}
            name={name}
            type="email"
            inputMode="email"
            autoComplete="email"
            autoFocus
            placeholder="you@clinic.example"
            // `aria-invalid` is driven by `errors.email`; the `noValidate` on the
            // form stops the browser's own bubble from replacing the accessible,
            // server-rendered message with one that is not associated with the
            // field.
            {...aria}
          />
        )}
      </AuthField>

      <div className="flex flex-col gap-2">
        <AuthField id={passwordId} label="Password" name="password" error={errors.password}>
          {({ id, name, ...aria }) => (
            <PasswordInput
              id={id}
              name={name}
              autoComplete="current-password"
              {...aria}
            />
          )}
        </AuthField>

        {/*
          Sits directly under the field it concerns. The link is kept on the right
          on the same row as the warning on wide screens so the two do not stack
          into extra vertical rhythm, and it stays in the tab order after the
          field.
        */}
        <div className="-mt-1 flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <CapsLockHint targetId={passwordId} />
          <Link
            href={AUTH_ROUTES.forgotPassword}
            className="inline-flex min-h-11 items-center text-small text-muted-foreground underline-offset-4 transition-colors duration-200 hover:text-foreground hover:underline"
          >
            Forgot your password?
          </Link>
        </div>
      </div>

      <AuthFormError message={state.formError} />

      <AuthSubmitButton pendingLabel="Signing in">Sign in</AuthSubmitButton>
    </form>
  );
}
