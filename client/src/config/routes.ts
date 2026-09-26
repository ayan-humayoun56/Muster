/**
 * Application-wide path constants.
 *
 * Business routes will be added here as their feature modules are implemented.
 * Do not add routes for features that do not exist yet.
 */
export const APP_ROUTES = {
  home: "/",
} as const;

export type AppRoute = (typeof APP_ROUTES)[keyof typeof APP_ROUTES];
