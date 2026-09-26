import type { Metadata } from "next";

import { AuthShell } from "@/features/auth/components/auth-shell";
import { ResetPasswordForm } from "@/features/auth/components/reset-password-form";

export const metadata: Metadata = {
  title: "Choose a new password",
  description: "Set a new password for your Muster account.",
};

/**
 * Password reset screen.
 *
 * Reached from the emailed link, which carries the recovery token in the URL. The
 * proxy deliberately does *not* redirect an authenticated visitor away from this
 * page — that visitor is here because the link just signed them in for the sole
 * purpose of changing their password, and ejecting them would break the flow.
 */
export default function ResetPasswordPage() {
  return (
    <AuthShell
      title="Choose a new password"
      description="Pick something you have not used here before."
    >
      <ResetPasswordForm />
    </AuthShell>
  );
}
