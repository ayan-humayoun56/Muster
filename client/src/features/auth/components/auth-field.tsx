"use client";

import { useId, type ReactNode } from "react";

import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/**
 * A labelled form field with an associated error message.
 *
 * ## Accessibility is the reason this component exists
 *
 * Three things have to be true for a screen-reader user to know a field is in
 * error, and all three are easy to get wrong when each form wires its own
 * markup:
 *
 *  1. The error text is programmatically tied to the input with
 *     `aria-describedby`, so it is announced when focus lands on the field.
 *  2. The input is marked `aria-invalid`, which is what some readers use to
 *     announce the state up front.
 *  3. The message is in a live region, so a validation error appearing *after*
 *     submission is announced without the user having to go looking for it.
 *
 * Doing this once, here, is what stops the three from drifting apart across four
 * forms. Colour is never the only signal: the error is always accompanied by text.
 */
export type AuthFieldProps = {
  label: string;
  name: string;
  error?: string | undefined;
  /** Rendered under the field, above the error. */
  hint?: ReactNode;
  /**
   * Overrides the generated id.
   *
   * Needed when something outside the field has to point at the input — the Caps
   * Lock warning observes the element by id. Without this the field's id is
   * internal and a sibling cannot address it, so the only options would be to
   * query the DOM by name or to duplicate the id and let them drift.
   */
  id?: string;
  children: (props: {
    id: string;
    name: string;
    "aria-invalid": boolean;
    "aria-describedby": string | undefined;
    disabled: boolean;
  }) => ReactNode;
};

export function AuthField({ label, name, error, hint, id: providedId, children }: AuthFieldProps) {
  const generatedId = useId();
  const id = providedId ?? generatedId;
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;

  // Only the ids that exist are referenced. An `aria-describedby` pointing at a
  // missing element is worse than none: some readers announce the literal id.
  const describedBy =
    [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") || undefined;

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>

      {children({
        id,
        name,
        "aria-invalid": Boolean(error),
        "aria-describedby": describedBy,
        disabled: false,
      })}

      {hint ? (
        <p id={hintId} className="text-meta text-muted-foreground">
          {hint}
        </p>
      ) : null}

      {/*
        `role="alert"` rather than `aria-live="polite"`: an assertive region is
        correct here because the message interrupts to report a blocked action.
        Rendered unconditionally so the live region exists before the error does —
        a live region added in the same render as its content is often missed.
      */}
      <p
        id={errorId}
        role="alert"
        className={cn("text-meta text-destructive empty:hidden", !error && "sr-only")}
      >
        {error ?? ""}
      </p>
    </div>
  );
}

/**
 * A form-level error, for failures not attributable to a single field.
 *
 * Marked `role="alert"` and placed where a screen-reader user will meet it after
 * the submit that caused it, rather than being swapped in silently.
 */
export function AuthFormError({ message }: { message: string | undefined }) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-small text-destructive"
    >
      {message}
    </div>
  );
}
