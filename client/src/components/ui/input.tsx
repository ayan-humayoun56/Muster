import * as React from "react"
import { cn } from "cn"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        // `h-11` keeps form fields at the 44px touch target the rest of the
        // product uses, and `text-body` (18px) is the scale's size for content a
        // person is actually reading and retyping into. It is also comfortably
        // clear of the iOS zoom-on-focus behaviour, which fires below 16px.
        // `text-base`/`text-sm` from the stock registry are deliberately not used:
        // this design system names its type scale (`body`, `small`, `meta`) and
        // treats `meta` as the floor.
        //
        // Focus is a solid 2px outline rather than a ring, for the same reason as
        // Button: a ring is drawn inside the element's own background and all but
        // disappears against the `input` fill.
        "flex h-11 w-full min-w-0 rounded-md border border-input bg-card px-3 py-2 text-body transition-[color,background-color,border-color,box-shadow] outline-none duration-200 placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-small file:font-medium file:text-foreground aria-invalid:border-destructive aria-invalid:outline-destructive dark:bg-input/20 dark:disabled:bg-input/40",
        className
      )}
      {...props}
    />
  )
}

export { Input }
