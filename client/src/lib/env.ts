import { z } from "zod";

/**
 * Browser-safe Supabase configuration.
 *
 * Only `NEXT_PUBLIC_*` variables appear here. The Supabase secret key, the
 * `service_role` key, database credentials, AI keys, `RESEND_API_KEY`,
 * `CRON_SECRET` and `SENTRY_DSN` are server-only and are deliberately not
 * readable from this module — importing it into a client component cannot leak
 * them, because nothing here asks for them.
 *
 * The publishable key is safe to expose. It is the *public* half of the
 * Supabase key pair: it identifies the project but carries no authority on its
 * own. Every read and write the application performs is filtered by Row Level
 * Security, so possession of this key grants exactly the access the policies
 * allow the signed-in user and nothing more.
 */
const supabasePublicEnvSchema = z.object({
  // `z.url()` rejects a bare host without a protocol, so a missing or mangled
  // value is caught here rather than becoming an opaque fetch failure later.
  url: z.url(),
  publishableKey: z.string().min(1, "must not be empty"),
});

export type SupabasePublicEnv = z.infer<typeof supabasePublicEnvSchema>;

/**
 * Raised when Supabase configuration is missing or malformed.
 *
 * A distinct error type so callers can tell "the operator has not configured
 * this yet" apart from "the database rejected the request", and render an
 * accurate message instead of a stack trace.
 */
export class EnvironmentConfigurationError extends Error {
  constructor(readonly issues: string[]) {
    super(
      "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and " +
        "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. See client/.env.example.",
    );
    this.name = "EnvironmentConfigurationError";
  }
}

/**
 * Validate and return the public Supabase configuration.
 *
 * Validation is deliberately lazy rather than performed at module scope. A
 * top-level `parse` would throw while the module graph is being evaluated, which
 * during `next build` means a preview deployment without secrets cannot even
 * compile, and in development produces an unhelpful stack trace before the
 * application has rendered anything. Validating on first use lets each caller
 * decide how to surface the problem.
 *
 * Memoised so repeated calls in one render pass do not re-parse, and cached only
 * after a successful parse so a corrected environment is picked up without a
 * restart.
 */
let cached: SupabasePublicEnv | null = null;

export function getSupabasePublicEnv(): SupabasePublicEnv {
  if (cached) return cached;

  const result = supabasePublicEnvSchema.safeParse({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });

  if (!result.success) {
    throw new EnvironmentConfigurationError(
      result.error.issues.map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`),
    );
  }

  cached = result.data;
  return cached;
}

/**
 * Whether Supabase is configured, without throwing.
 *
 * Used by the proxy and by server components that need to render an accurate
 * "not configured" state rather than crash.
 */
export function isSupabaseConfigured(): boolean {
  return supabasePublicEnvSchema.safeParse({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  }).success;
}
