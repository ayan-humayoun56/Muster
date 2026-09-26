import type { Metadata } from "next";

/**
 * Layout for the account-state screens.
 *
 * Deliberately empty. These routes are about one thing — telling an authenticated
 * user why there is no application to use — and wrapping them in the shell, a
 * sidebar or a set of links to screens they cannot open would contradict the message.
 *
 * They also live outside `(protected)`, which is what makes the redirect out of that
 * layout terminate: nothing here re-runs a context guard that could send them back.
 */
export default function AccountLayout({ children }: LayoutProps<"/">) {
  return <>{children}</>;
}

export const metadata: Metadata = {
  title: "Account",
  robots: { index: false, follow: false },
};
