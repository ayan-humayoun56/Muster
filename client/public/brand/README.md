# Brand assets served by the application

These files are **derived** from the master brand asset at `branding/muster-logo.png`. The master
is the single source of truth and is never modified by feature work.

## Files

| File                  | Size    | Source                                                       | Purpose                          |
| --------------------- | ------- | ------------------------------------------------------------ | -------------------------------- |
| `muster-logo.png`     | 897×194 | Cropped to content bounds of the master                       | Full lockup (mark + wordmark)    |
| `muster-mark.png`     | 241×194 | Mark only, background made transparent                        | Compact icon use on small screens |

`client/src/app/icon.png` is a 512×512 transparent, square-padded render of `muster-mark.png`,
used as the app icon. Next.js picks it up automatically from the `app/` directory.

## Why the crop is necessary

The master is a 1774×887 canvas whose artwork occupies only x 444–1340, y 327–520. It carries
roughly 440px of horizontal and 350px of vertical padding. Rendered as-is in a navigation bar the
visible mark would appear tiny and surrounded by dead space, so the web copies are cropped to the
artwork bounds.

No colour, proportion, or artwork was altered. Only whitespace was removed, and the background was
made transparent for the mark-only variant.

## Regenerating

If the master asset changes, re-derive these files from the new master and keep this table current.

## Background colour

The master's background is `#F9F9F5`, which is also the Muster page background token. Because
`muster-logo.png` keeps that background, it blends into the page with no visible edge. Do not set a
pure white page background without also re-deriving the asset.
