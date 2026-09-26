/**
 * Single coupling point between the application and the generated database
 * types in `backend/supabase/types/database.types.ts`.
 *
 * The generated file is produced from the PostgreSQL catalogue and is the
 * contract for every query the application issues. It lives under `backend/`
 * because the database and its types are backend assets; this module re-exports
 * them so exactly one import path has to change if the file is ever relocated
 * or regenerated in place.
 *
 * `import type` only — the re-export is erased at compile time, so no database
 * code is pulled into a browser bundle. The dependency is a compile-time
 * contract, not a runtime one.
 *
 * Regenerate with:
 *   supabase gen types typescript --local > backend/supabase/types/database.types.ts
 */
import type { Database, Json } from "../../../backend/supabase/types/database.types";

export type { Database, Json };

/** Alias for {@link Database}, for call sites where the shorter name reads better. */
export type SupabaseDatabase = Database;

/**
 * Row type for one `public` table.
 *
 * `TableRow<"employees">` keeps call sites readable and stops query results from
 * drifting from the schema. `TableInsert` and `TableUpdate` exist for the same
 * reason, and mark required versus defaulted columns correctly so a mutation
 * cannot silently omit a column the database demands.
 */
export type TableRow<TableName extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][TableName]["Row"];

export type TableInsert<
  TableName extends keyof Database["public"]["Tables"],
> = Database["public"]["Tables"][TableName]["Insert"];

export type TableUpdate<
  TableName extends keyof Database["public"]["Tables"],
> = Database["public"]["Tables"][TableName]["Update"];

export type TableName = keyof Database["public"]["Tables"];

export type EnumName = keyof Database["public"]["Enums"];

/**
 * A single value of a database enum.
 *
 * Authored against the generated `Enums` map rather than a hand-written union so
 * a new enum value in a migration cannot leave the application type-checking
 * against a stale list.
 */
export type EnumValue<Name extends EnumName> = Database["public"]["Enums"][Name];

/**
 * A database enum used as a lookup table, e.g. iterating every role.
 *
 * Derived from the generated `Enums` map, so it stays in step with the schema
 * without a second hand-maintained list to forget.
 */
export type EnumValues<Name extends EnumName> =
  Database["public"]["Enums"][Name];
