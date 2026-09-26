"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Password field with a show/hide control.
 *
 * ## Why this is a real control and not an icon
 *
 * The toggle is a `<button type="button">`, not a clickable `<span>`. Two
 * consequences that matter for keyboard and screen-reader users:
 *
 *  - `type="button"` is essential. Inside a `<form>` a button defaults to
 *    `type="submit"`, so a decorative toggle would submit the form — meaning a
 *    user tabbing to the toggle and pressing Space would sign in.
 *  - `aria-pressed` and a label that states the action, not the state, so the
 *    control announces "Show password" and flips to "Hide password" rather than
 *    describing itself ambiguously.
 *
 * The revealed value is still a real password field, so the browser's own
 * password manager keeps working either way.
 */
export function PasswordInput({
  id,
  name,
  autoComplete,
  disabled,
  ...aria
}: {
  id: string;
  name: string;
  autoComplete?: string;
  disabled: boolean;
  "aria-invalid": boolean;
  "aria-describedby": string | undefined;
}) {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <div className="relative">
      <Input
        id={id}
        name={name}
        type={isVisible ? "text" : "password"}
        autoComplete={autoComplete}
        disabled={disabled}
        // Trailing padding leaves room for the toggle without the text running
        // underneath it.
        className={cn("pr-12", aria["aria-invalid"] && "border-destructive")}
        {...aria}
      />

      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => setIsVisible((visible) => !visible)}
        aria-pressed={isVisible}
        aria-label={isVisible ? "Hide password" : "Show password"}
        aria-controls={id}
        // Kept out of the tab order before the field has focus would be a
        // surprise, so it stays in sequence — it simply follows the input.
        className="absolute inset-y-0 right-0 my-auto size-11 text-muted-foreground hover:text-foreground"
      >
        {isVisible ? (
          <EyeOff className="size-4" aria-hidden="true" />
        ) : (
          <Eye className="size-4" aria-hidden="true" />
        )}
      </Button>
    </div>
  );
}
