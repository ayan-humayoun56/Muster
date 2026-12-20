"use client";

import { useEffect, useState } from "react";
import { useActionState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { AUTH_ROUTES } from "@/config/routes";
import { resetPasswordAction } from "@/features/auth/actions/password";
import { AuthField, AuthFormError } from "@/features/auth/components/auth-field";
import { AuthSubmitButton } from "@/features/auth/components/auth-submit-button";
import { PasswordInput } from "@/features/auth/components/password-input";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { AuthActionState } from "@/features/auth/lib/schemas";

type RecoveryState = "checking" | "ready" | "missing";

/**
 * Set a new password.
 *
 * ## Why a client component owns the session check
 *
 * The recovery link carries its token in the URL. The browser client is what
 * receives it: it exchanges the token and writes the resulting session to the
 * cookies the Server Action will read. A server-only check would run before that
 * exchange, so it would always report "no session" and the flow could never work.
 *
 * The check therefore runs in the browser, and the *password change* still runs on
 * the server through the action — where `updateUser` is scoped to the session the
 * browser just established. Establishing a session is not the same as being
 * authorised, and the two are kept apart.
 *
 * The form is not rendered until the session is confirmed, so a user with an
 * expired link is told that immediately instead of after typing a new password.
 */
export function ResetPasswordForm() {
  const [recovery, setRecovery] = useState<RecoveryState>("checking");
  const [state, formAction] = useActionState<AuthActionState, FormData>(
    resetPasswordAction,
    {},
  );
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;

    async function establishRecoverySession() {
      try {
        const supabase = getSupabaseBrowserClient();

        // `getSession` is the right call here and the one place it is: the question
        // is only "did the URL token become a session", and the value never leaves
        // the browser or reaches a decision. The action that changes the password
        // revalidates server-side.
        const { data } = await supabase.auth.getSession();
        if (!cancelled) setRecovery(data.session ? "ready" : "missing");
      } catch {
        if (!cancelled) setRecovery("missing");
      }
    }

    void establishRecoverySession();

    return () => {
      cancelled = true;
    };
  }, []);

  const errors = state.errors ?? {};

  // The action succeeded, so the recovery session has been consumed. Replace the
  // history entry before navigating: otherwise the back button returns to a URL
  // whose token is spent, which looks like a broken page.
  useEffect(() => {
    if (!state.success) return;
    const timer = window.setTimeout(() => {
      router.replace(AUTH_ROUTES.login);
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [state.success, router]);

  if (recovery === "checking") {
    return (
      <div className="flex flex-col gap-3" aria-busy="true">
        <p className="text-small text-muted-foreground">Checking your reset link…</p>
        <div className="h-11 w-full animate-pulse rounded-md bg-muted motion-reduce:animate-none" />
        <div className="h-11 w-full animate-pulse rounded-md bg-muted motion-reduce:animate-none" />
        <span className="sr-only">Verifying the password reset link.</span>
      </div>
    );
  }

  if (recovery === "missing") {
    return (
      <div className="flex flex-col gap-5">
        <div
          role="alert"
          className="rounded-md border border-border bg-secondary/60 px-4 py-4 text-small"
        >
          <p className="font-medium text-foreground">This reset link is no longer active</p>
          <p className="mt-1 text-muted-foreground">
            Reset links expire after an hour and can only be used once. Request a new one
            and open it from the same device.
          </p>
        </div>

        <Button asChild variant="outline" className="w-full">
          <Link href={AUTH_ROUTES.forgotPassword}>Request a new link</Link>
        </Button>
      </div>
    );
  }

  if (state.success) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col items-start gap-3 rounded-md border border-status-success/30 bg-status-success/5 px-4 py-4"
      >
        <CheckCircle2 className="size-5 text-status-success" aria-hidden="true" />
        <div className="flex flex-col gap-1">
          <p className="text-small font-medium text-foreground">Password updated</p>
          <p className="text-small text-muted-foreground">
            Taking you to the sign-in screen…
          </p>
        </div>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      <AuthField
        label="New password"
        name="password"
        error={errors.password}
        hint="At least 8 characters, with an uppercase letter, a lowercase letter and a number."
      >
        {({ id, name, ...aria }) => (
          <PasswordInput id={id} name={name} autoComplete="new-password" {...aria} />
        )}
      </AuthField>

      <AuthField label="Confirm new password" name="confirmPassword" error={errors.confirmPassword}>
        {({ id, name, ...aria }) => (
          <PasswordInput id={id} name={name} autoComplete="new-password" {...aria} />
        )}
      </AuthField>

      <AuthFormError message={state.formError} />

      <AuthSubmitButton pendingLabel="Updating password">Update password</AuthSubmitButton>
    </form>
  );
}
