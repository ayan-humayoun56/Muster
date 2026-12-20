import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { HERO } from "../content/landing-copy";
import { ProductPreview } from "./product-mocks";
import { Container } from "./primitives";

export function HeroSection() {
  return (
    // `id="product"` is the anchor the footer's "Overview" link targets. The hero is
    // the page's product overview, so giving it that id makes the link honest — the
    // alternative was a link labelled "Overview" pointing at nothing.
    <section
      id="product"
      aria-labelledby="hero-heading"
      className="pt-14 pb-16 sm:pt-20 sm:pb-20 lg:pt-24 lg:pb-24"
    >
      <Container width="wide">
        <div className="flex flex-col gap-12 lg:flex-row lg:items-center lg:gap-16">
          {/* Copy */}
          <div className="flex flex-1 flex-col items-start gap-6">
            <p className="rise-1 text-meta uppercase tracking-[0.14em] text-muted-foreground">
              {HERO.eyebrow}
            </p>

            <h1
              id="hero-heading"
              className="rise-2 text-balance text-display text-foreground lg:max-w-[15ch]"
            >
              {HERO.headline}
            </h1>

            <p className="rise-3 max-w-xl text-pretty text-lead text-muted-foreground">
              {HERO.subheadline}
            </p>

            <div className="rise-4 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button asChild size="lg">
                <Link href={HERO.primaryCta.href}>
                  {HERO.primaryCta.label}
                  <ArrowRight aria-hidden="true" strokeWidth={2} className="size-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <a href={HERO.secondaryCta.href}>{HERO.secondaryCta.label}</a>
              </Button>
            </div>

            <p className="rise-5 text-small text-muted-foreground">{HERO.microcopy}</p>
          </div>

          {/* Product preview */}
          <div className="rise-6 flex-1 lg:pl-4">
            <ProductPreview />
          </div>
        </div>
      </Container>
    </section>
  );
}
