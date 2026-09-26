/**
 * Public interface for the landing feature.
 *
 * The page imports from this module only. Section components stay internal so
 * the page layout can change without touching the individual sections.
 */

export { LandingNavbar } from "./components/landing-navbar";
export { HeroSection } from "./components/hero-section";
export { ProblemSection } from "./components/problem-section";
export { WorkflowSection } from "./components/workflow-section";
export {
  AttendanceSection,
  TasksSection,
  VisibilitySection,
} from "./components/feature-sections";
export {
  MorningMusterSection,
  PerformanceSection,
  RoleSection,
} from "./components/product-story-sections";
export { TrustSection, FinalCta } from "./components/trust-and-cta";
export { SiteFooter } from "./components/site-footer";
export { ScrollReveal } from "./components/scroll-reveal";
