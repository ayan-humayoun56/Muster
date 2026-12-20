import type { Metadata } from "next";

/**
 * Layout for the unauthenticated screens.
 *
 * The frame lives in `AuthShell` and each page supplies its own copy, form and
 * heading. Keeping the brand panel here would mean one shared title across three
 * screens that say different things, and a page whose heading is set two
 * directories away is a page nobody can find when editing.
 *
 * This layout exists for the metadata and to mark the segment as a distinct area
 * of the route tree. Route groups do not affect the URL, so `/login` and
 * `/forgot-password` sit at the root exactly as the proxy expects.
 */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return <>{children}</>;
}

/**
 * The three auth screens are not indexed.
 *
 * The proxy keeps a signed-in visitor out of them, and `robots` keeps them out of
 * search results: a login page appearing in a search result invites credential
 * stuffing against a known-good URL for no benefit. Each page sets its own title;
 * this is the shared default.
 */
export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};
