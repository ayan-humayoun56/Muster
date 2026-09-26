import type { Metadata } from "next";

import { siteConfig } from "@/config/site";
import {
  AttendanceSection,
  FinalCta,
  HeroSection,
  LandingNavbar,
  MorningMusterSection,
  PerformanceSection,
  ProblemSection,
  RoleSection,
  ScrollReveal,
  SiteFooter,
  TasksSection,
  TrustSection,
  VisibilitySection,
  WorkflowSection,
} from "@/features/landing";

const TITLE = "Muster — Workforce Management & Performance Intelligence";

const DESCRIPTION =
  "Muster brings attendance, daily work, tasks and performance into one workspace, so managers know who is in, what is getting done and where attention is needed.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  applicationName: siteConfig.name,
  keywords: [
    "workforce management",
    "employee attendance",
    "task management",
    "performance intelligence",
    "team operations",
    "workforce visibility",
  ],
  authors: [{ name: siteConfig.name }],
  creator: siteConfig.name,
  publisher: siteConfig.name,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: siteConfig.name,
    title: TITLE,
    description: DESCRIPTION,
    url: "/",
    locale: "en",
    images: [
      {
        url: "/brand/muster-logo.png",
        width: 897,
        height: 194,
        alt: `${siteConfig.name} — ${siteConfig.tagline}`,
      },
    ],
  },
  twitter: {
    card: "summary",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/brand/muster-logo.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large" },
  },
};

export default function LandingPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-navy focus:px-4 focus:py-3 focus:text-body focus:text-primary-foreground"
      >
        Skip to main content
      </a>

      <LandingNavbar />

      <main id="main" className="flex flex-1 flex-col">
        <HeroSection />
        <ProblemSection />
        <WorkflowSection />
        <AttendanceSection />
        <TasksSection />
        <VisibilitySection />
        <MorningMusterSection />
        <PerformanceSection />
        <RoleSection />
        <TrustSection />
        <FinalCta />
      </main>

      <SiteFooter />

      {/* Installs scroll-triggered entrances. Renders nothing. */}
      <ScrollReveal />
    </div>
  );
}
