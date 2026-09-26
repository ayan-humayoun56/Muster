"use client";

import { useEffect } from "react";

/**
 * Scroll-triggered entrance animations.
 *
 * Design constraints:
 *
 * 1. **Content is never hidden without JavaScript.** The `data-reveal`
 *    attribute and its "pending" state are applied *by this component*, so a
 *    failed or blocked script leaves every element in its normal visible
 *    state. Hiding is never expressed in the server-rendered HTML or in a
 *    stylesheet that applies unconditionally.
 * 2. **Reduced motion is honoured at the source.** When
 *    `prefers-reduced-motion: reduce` matches, the observer is never
 *    installed and no element is ever marked pending, so nothing moves.
 * 3. **One observer, not one per element.** A single `IntersectionObserver`
 *    watches every `[data-reveal]` target, and targets are discovered once on
 *    mount. Reveal order is staggered by the `data-reveal-delay` value so
 *    sibling cards cascade instead of popping in together.
 *
 * The observer unobserves after revealing: these entrances happen once, and
 * leaving them observed would keep a permanent observer alive on a page that
 * has no other reason to run JavaScript.
 */
export function ScrollReveal() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const targets = Array.from(
      document.querySelectorAll<HTMLElement>("[data-reveal]"),
    );
    if (targets.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const element = entry.target as HTMLElement;
          // The stagger is carried by a custom property so the transition
          // delay can be expressed in CSS without `attr()` support.
          const delay = element.dataset.revealDelay;
          if (delay) element.style.setProperty("--reveal-delay", `${delay}ms`);
          element.dataset.reveal = "shown";
          observer.unobserve(element);
        }
      },
      // Start the reveal slightly before the element reaches the fold, and
      // require a sliver of visibility so a tall section cannot stall.
      { rootMargin: "0px 0px -12% 0px", threshold: 0.01 },
    );

    for (const element of targets) {
      // Anything already on screen at load reveals immediately with no
      // transition, so the first paint is not delayed by an animation.
      const rect = element.getBoundingClientRect();
      if (rect.top < window.innerHeight && rect.bottom > 0) {
        element.dataset.reveal = "shown";
        continue;
      }
      element.dataset.reveal = "pending";
      observer.observe(element);
    }

    return () => observer.disconnect();
  }, []);

  return null;
}
