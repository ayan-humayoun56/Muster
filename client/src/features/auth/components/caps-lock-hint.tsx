"use client";

import { useEffect, useState } from "react";
import { TriangleAlert } from "lucide-react";

/**
 * Warns when Caps Lock is on while typing a password.
 *
 * ## Why this is worth the code
 *
 * A mistyped capital is the single most common reason a correct password is
 * rejected, and the failure is completely opaque: the user is told the credentials
 * are wrong, has no way to tell that from a genuinely wrong password, and most
 * resolve it by concluding their password was changed or their account is locked.
 * A one-line warning turns an unnavigable dead end into an obvious fix.
 *
 * ## Why it is advisory only
 *
 * It is a hint, never a control. Nothing is blocked, uppercased or submitted
 * differently, and the password itself is never inspected — only the state of the
 * keyboard, which is a property of the user's machine and not of their input. The
 * message is `aria-live="polite"` so it is announced when it appears without
 * interrupting, and it carries an icon and the word "Caps Lock" rather than
 * relying on colour or on the caret's appearance.
 *
 * The listener is passive: it observes `getModifierState` and never calls
 * `preventDefault`, so it cannot swallow a keystroke.
 */
export function CapsLockHint({ targetId }: { targetId: string }) {
  const [isCapsLockOn, setIsCapsLockOn] = useState(false);

  useEffect(() => {
    const field = document.getElementById(targetId);
    if (!field) return;

    // `getModifierState` lives on the event, not the element, so the state is read
    // as keystrokes arrive rather than polled. The report is the Caps Lock *lock*,
    // not whether a character happens to be upper-case — that distinction is what
    // makes the warning trustworthy rather than a guess from the keystroke.
    const sync = (event: KeyboardEvent) => {
      setIsCapsLockOn(event.getModifierState?.("CapsLock") ?? false);
    };

    // `keydown` and `keyup` both matter: the lock engages on press, and someone who
    // switches it off without typing would otherwise keep seeing the warning.
    field.addEventListener("keydown", sync);
    field.addEventListener("keyup", sync);

    // Caps Lock can also be toggled by mouse or keyboard while the field has
    // focus, which fires neither field event. The window listener catches those, at
    // the cost of one boolean read per keypress anywhere on the page.
    window.addEventListener("keyup", sync);

    return () => {
      field.removeEventListener("keydown", sync);
      field.removeEventListener("keyup", sync);
      window.removeEventListener("keyup", sync);
    };
  }, [targetId]);

  return (
    <p
      aria-live="polite"
      className={
        isCapsLockOn
          ? "flex items-center gap-2 text-meta text-status-warning"
          : "sr-only"
      }
    >
      {isCapsLockOn ? (
        <>
          <TriangleAlert aria-hidden="true" strokeWidth={2} className="size-4 shrink-0" />
          <span>Caps Lock is on.</span>
        </>
      ) : null}
    </p>
  );
}
