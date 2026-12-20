"use client";

import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";

/**
 * Submit button that reflects the pending state of its form.
 *
 * Uses `useFormStatus`, so it does not need to be handed an `isPending` prop from
 * the form. That matters for correctness rather than convenience: the status
 * belongs to the enclosing `<form>`, and a form with two submit paths — "request
 * link" and "try a different address" — would otherwise need to thread state
 * through both.
 *
 * The label is not removed while pending, only visually hidden, because replacing
 * "Sign in" with "Signing in…" changes the accessible name mid-interaction and
 * some screen readers lose their place. The width is held by the hidden copy so
 * the button does not resize and shift the layout under the pointer.
 */
export function AuthSubmitButton({
  children,
  pendingLabel,
}: {
  children: React.ReactNode;
  pendingLabel: string;
}) {
  const { pending } = useFormStatus();

  return (
    <Button
      type="submit"
      // `text-body` (18px): this is the page's primary action and the one piece of
      // text a person is guaranteed to read, so it sits a step above the form's
      // 16px labels rather than matching them.
      className="w-full text-body"
      disabled={pending}
      aria-disabled={pending}
    >
      {pending ? (
        <>
          <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
          <span className="sr-only">{pendingLabel}</span>
        </>
      ) : (
        children
      )}
    </Button>
  );
}
