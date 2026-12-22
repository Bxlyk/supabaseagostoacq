# Style guide

Direction: **Homely** (warm, confident, rounded) blended with lighter **SpaceRoof**-style tiles. Built on Shadcn UI plus **Shadcn Space Pro** blocks (`@shadcn-space/*`). Tokens live in [`app/globals.css`](../../app/globals.css).

## Type

| Use | Font | Token |
| --- | --- | --- |
| Headings | Bricolage Grotesque | `font-heading` |
| UI / body | Inter | `font-sans` |
| Numbers, scores, small labels (e.g. `SAMPLE DATA`, `7 / 10`) | Geist Mono | `font-mono`, `.num` |

## Color

| Token | Value | Use |
| --- | --- | --- |
| `ink` / `--foreground` / `--primary` | `#172023` | Text, dark cards (the "Your search plan" card), primary pill buttons |
| `mint` / `success` | `#07be8a` | Success, match %, progress, "Qualified", positive deltas |
| `brand` | `#0040ff` | Brand CTAs, focus ring, links on SpaceRoof-style tiles |
| `muted` / `secondary` | `#f3f6f6` / `#eef3f2` | Tiles, quiet surfaces |
| `border` | `#e3e9e8` | Hairlines |

> The Nov 2026 prototypes (`docs/design/frontend-examples-and-images/`) show **mint** primary buttons. The written direction says mint = success/match and `#0040ff` = brand CTAs, so tokens follow the written direction. Confirm with Bria which one primary actions should use; it is a one-line change to `--primary`.

## Shape and layout

- Radii: 16-24px for cards and tiles (`--radius: 1rem`, `rounded-2xl`/`rounded-3xl`), **pill** buttons (`rounded-full`).
- Seeker app: mobile-first, bottom nav (Home, Jobs, Resume, Tracker, Practice) with the floating **Chat with Bria** button on every screen; desktop uses a left sidebar with the same items plus Plans & coaching.
- Employer app: own bottom nav (Home, Jobs, Candidates, Invoices, Messages).
- Admin: desktop-first tables and reports, date-range filter, CSV export.
- Sample content in prototypes is labeled with a mono `SAMPLE DATA` chip; real screens must not show it.

## Brand assets

`public/brand/agosto-acquisitions-wordmark.png` (full wordmark with "HR Consulting & Talent Strategy") and `public/brand/acq-mark.png` (the "acq" leaf mark, for app headers). Colors are still placeholders per the brief.

## Illustrations

Decorative art, empty states and filler images come only from the Shadcn Space CDN (`https://images.shadcnspace.com/assets/...`). Do not add another icon or illustration pack.
