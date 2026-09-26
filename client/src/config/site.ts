/**
 * Static product-level configuration.
 *
 * Values here are stable product identity, not runtime settings.
 * Environment-specific configuration belongs in validated env modules.
 */
export const siteConfig = {
  name: "Muster",
  tagline: "Call the roll. Run the day.",
  description:
    "Workforce Management & Performance Intelligence SaaS for managing employees, attendance, tasks, notifications, performance and organizational operations.",
  branding: {
    /**
     * Served from `client/public/brand`, copied verbatim from the repository-level
     * `branding/` directory, which remains the single source of truth.
     */
    logo: "/brand/muster-logo.png",
    logoAlt: "Muster",
  },
} as const;

export type SiteConfig = typeof siteConfig;
