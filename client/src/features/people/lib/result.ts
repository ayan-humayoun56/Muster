import type { ActionError } from "@/features/people/lib/errors";

/**
 * What every mutation in this module returns.
 *
 * ## Why an action returns a value instead of redirecting
 *
 * `redirect()` after a write is the usual pattern, and it is right when there is
 * nothing left to say. It is wrong for a form, for two reasons: a redirect discards
 * the errors the server just produced, and a failed write then looks identical to a
 * successful one. Both matter more here than elsewhere, because most failures in
 * this module are recoverable — a duplicate code, a manager in another tenant, a
 * reporting cycle — and the person who caused them is the one who can fix them.
 *
 * So every action returns `ActionResult`. A client component renders
 * `error.fieldErrors` against the inputs that produced them, and a successful write
 * revalidates the affected paths and leaves the form in a success state.
 *
 * The result is deliberately a plain serialisable object. Server Action return
 * values cross a network boundary to the client, and a `Set` or a class instance
 * would survive as something unhelpful.
 */
export type ActionResult = ActionSuccess | ActionFailure;

export type ActionSuccess = {
  ok: true;
  /** Shown after a successful write. */
  message: string;
};

export type ActionFailure = {
  ok: false;
} & ActionError;

/** A success, for the common case with nothing to attach to it. */
export function actionSuccess(message: string): ActionSuccess {
  return { ok: true, message };
}

/** A failure with a single form-level message. */
export function actionFailure(message: string, kind: ActionError["kind"] = "validation"): ActionFailure {
  return { ok: false, kind, message };
}
