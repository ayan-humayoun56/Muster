"use client";

import { useActionState } from "react";
import Link from "next/link";
import { MailCheck } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { AUTH_ROUTES } from "@/config/routes";
import { forgotPasswordAction } from "@/features/auth/actions/password";
import { AuthField, AuthFormError } from "@/features/auth/components/auth-field";
import { AuthSubmitButton } from "@/features/auth/components/auth-submit-button";
import type { AuthActionState } from "@/features/auth/lib/schemas";

/**
 * Request a password reset email.
 *
 * The confirmation state is the point of this screen, and it is deliberately
 * generic: it says a link has been sent if that address has an account, and
 * nothing more. Telling an unknown address apart from a known one would let anyone
 * confirm which staff belong to an organization.
 *
 * `aria-live="polite"` wraps the confirmation because it replaces the form after
 * submission. Without it the change is silent for a screen-reader user, who would
 * still be on a form that no longer exists.
 */
export function ForgotPasswordForm() {
  const [state, formAction] = useActionState<AuthActionState, FormData>(
    forgotPasswordAction,
    {},
  );

  const errors = state.errors ?? {};

  if (state.success) {
    return (
      <div className="flex flex-col gap-5">
        <div
          role="status"
          aria-live="polite"
          className="flex flex-col items-start gap-3 rounded-md border border-border bg-secondary/60 px-4 py-4"
        >
          <MailCheck className="size-5 text-status-success" aria-hidden="true" />
          <div className="flex flex-col gap-1">
            <p className="text-small font-medium text-foreground">Check your email</p>
            <p className="text-small text-muted-foreground">
              If that address has a Muster account, a link to set a new password is on its
              way. It expires after one hour.
            </p>
          </div>
        </div>

        <Button asChild variant="outline" className="w-full">
          <Link href={AUTH_ROUTES.login}>Back to sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      <AuthField
        label="Work email"
        name="email"
        error={errors.email}
        hint="We will send a link to set a new password."
      >
        {({ id, name, ...aria }) => (
          <Input
            id={id}
            name={name}
            type="email"
            inputMode="email"
            autoComplete="email"
            autoFocus
            placeholder="you@clinic.example"
            {...aria}
          />
        )}
      </AuthField>

      <AuthFormError message={state.formError} />

      <AuthSubmitButton pendingLabel="Sending link">Send reset link</AuthSubmitButton>

      <p className="text-meta text-muted-foreground">
        Remembered it?{" "}
        <Link
          href={AUTH_ROUTES.login}
          className="underline underline-offset-4 hover:text-foreground"
        >
          Sign in instead
        </Link>
      </p>
    </form>
  );
}
