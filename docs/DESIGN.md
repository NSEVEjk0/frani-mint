# Design system

Frani Mint is designed as a quiet, contemporary gallery rather than a noisy crypto dashboard. The interface exists to give artwork, creator identity, and provenance room to breathe. This document records the visual language, typography, color, components, and accessibility rules used across the product.

## 1. Principles

1. **The artwork leads.** Every page is composed around the work, with generous whitespace, a near-black canvas, and restrained chrome. Interface elements recede until needed.
2. **Editorial, not transactional.** Display serif headlines, numbered sections, full-sentence descriptions, and fine hairlines give the product the cadence of a printed catalogue while keeping trading actions close at hand.
3. **One warm light.** Champagne is the single accent. It marks primary actions, verified seals, live indicators, prices, and focus rings. Nothing else competes.
4. **Trust is visible.** Signature checks, registry records, royalty terms, and full payment breakdowns are shown in plain language. The product never asks users to believe a badge; it links to the evidence.
5. **Full descriptions.** Product copy, transactional explanations, and documentation are written as complete thoughts. Micro-labels are short only where the meaning is unambiguous.
6. **Motion with restraint.** Motion clarifies hierarchy and confirms state changes. It never delays reading or blocks interaction, and it respects reduced-motion preferences.

## 2. Color

All colors are defined as HSL tokens in `src/app/globals.css` and exposed to Tailwind.

| Token | HSL | Hex approximation | Use |
| --- | --- | --- | --- |
| `--background` | `32 10% 4%` | `#0b0a09` | Page canvas. Warm near-black, never pure black. |
| `--foreground` | `40 25% 92%` | `#efe9dd` | Primary text. Warm ivory. |
| `--card` | `32 9% 6%` | `#11100e` | Surfaces and cards. |
| `--primary` | `40 38% 73%` | `#d5c19a` | Champagne accent, buttons, focus, seals, prices. |
| `--primary-foreground` | `32 14% 7%` | `#15120e` | Text on champagne. |
| `--muted-foreground` | `36 9% 60%` | `#9e9788` | Secondary copy and metadata. |
| `--border` | `34 10% 16%` | `#2c2822` | Hairlines and card borders. |
| `--success` | `152 42% 48%` | `#47ad7c` | Verification pass, settled states. |
| `--warning` | `38 70% 58%` | `#e0a64b` | Reserve not met, expiry notes. |
| `--destructive` | `0 58% 49%` | `#c63a3a` | Errors, destructive confirms. |

Additional accents: ember, tide, moss, dusk, and monochrome palettes are used inside generative artwork only. The interface itself stays warm ink and champagne.

## 3. Typography

| Family | Source | Role |
| --- | --- | --- |
| **Fraunces** | Google Fonts, variable weights 300–600, italic available | Display headlines, work titles, collection names, editorial statements, large numerals. |
| **Inter** | Google Fonts, variable | Body copy, labels, buttons, navigation, forms. |
| **JetBrains Mono** | Google Fonts, weights 400–500 | Prices, addresses, hashes, token IDs, code, countdowns, compact metrics. |

Rules:

- Display: `font-weight: 400`, tight tracking (`-0.018em`), line-height `1.04`. Italics carry emphasis inside display statements.
- Eyebrows: 11 px, uppercase, `0.22em` letter-spacing, muted color.
- Body copy: 15–17 px, line-height 1.7–1.85, muted color for supporting text.
- Monospace is reserved for values that should not be mistaken for prose.
- Numerals in editorial statistics use `font-variant-numeric: lining-nums tabular-nums`.

## 4. Layout and spacing

- Maximum content width: 1280 px (`max-w-7xl`) with 20 px mobile gutters and 32 px desktop gutters.
- Page vertical rhythm: 40–56 px top padding for interior pages; 80–112 px between major home sections.
- Radii: pills for buttons and chips; 12 px fields; 16–24 px cards; 28–32 px hero and modal surfaces.
- Borders: 1 px warm hairlines at 16–60% opacity. Shadows are soft, deep, and directional; no neon glows.
- The sticky header is 68 px tall and uses a dark translucent glass surface with a hairline bottom border.
- Cards use a shared `.surface` treatment with a subtle inner top highlight. Hover lifts by 4 px and warms the border toward champagne.

## 5. Components

### Identity

- **Brand mark:** a faceted gemstone drawn as a seal. It works at 16 px favicon size and 150 px decorative scale.
- **Wordmark:** "FRANI" in Fraunces with 0.055em tracking, followed by "MINT" in small uppercase Inter with wide tracking.
- **Verified seal:** a scalloped badge with a check, used sparingly for curated collections and verified studios.
- **Avatars:** image or deterministic gradient initials derived from the account key. Rounded for people, rounded-square for collections.

### Cards

- **Work card:** square artwork with hover zoom, sale type badge, edition badge, favourite control, collection line, title, creator, optional description, and price block with countdown and offer summary. An optional footer supports studio actions.
- **Collection card:** wide generative or uploaded cover, rounded-square mark inside the cover, name and verification, creator and category, two-line description, and floor/volume/works statistics. Optional footer for studio management.
- **Creator card:** avatar, name, handle, works, volume, and followers.

### Actions

- Primary champagne pill button for the main action on a screen.
- Outline pill for secondary actions.
- Ghost for tertiary and destructive-adjacent actions.
- Circular icon buttons for favourites, search, notifications, share, and menu triggers.
- Loading states preserve button width and replace icons with a spinner.

### Dialogs and menus

- Modals use a near-black card, 28 px radius, deep shadow, and a hairline border. Scroll is contained at 88vh.
- The wallet menu is a compact card with account identity, balance panel, quick actions, and destructive disconnect at the bottom.
- Search is a command-palette modal with an always-focused input, grouped results, and keyboard hints.
- Mobile navigation opens as a right-side sheet with large serif destinations.

### Data display

- Stat tiles pair a compact label and icon with a monospaced value and a one-sentence explanation.
- Tables and activity lists use dividers rather than boxes; each row carries enough context to understand the event without opening it.
- Trait chips use small rounded pills with type in muted color and value in foreground.

## 6. Generative art system

The collection's signature visual is a deterministic SVG renderer (`src/components/generative-art.tsx`) with six series and six palettes:

| Series | Character |
| --- | --- |
| **Meridian** | Low sun over layered horizon ridges. |
| **Strata** | Mineral bands, wavy seams, and a vertical light cut. |
| **Aperture** | Concentric ellipses and calibrated rays around a luminous core. |
| **Bloom** | Layered translucent petals opening around a point. |
| **Signal** | Grid, waveform interference, bars, and a bright node. |
| **Obsidian** | Faceted architectural planes, a monolith, and a beam. |

Palettes: Champagne, Ember, Tide, Moss, Dusk, and Monochrome. Each uses a light, mid, deep, and shade tone derived from its palette definition.

Implementation rules:

- All randomness comes from a deterministic Mulberry32 PRNG seeded by metadata.
- Floating geometry is rounded to two decimal places so server and client markup match exactly.
- Every artwork includes a vignette and inner hairline frame.
- SVG accessibility: `role="img"` and an `aria-label` naming series, palette, and seed.

## 7. Motion

- Entrance animations: `fade-up` 650 ms with a gentle ease; staggered across grids in 70 ms increments.
- Card hover: 420 ms lift and border warm; artwork scales 3.5% over 700 ms.
- Ambient background: a faint champagne wash and grain, static by default.
- Countdowns and activity times update without layout shift.
- `prefers-reduced-motion: reduce` collapses all animations and transitions to near-zero and disables smooth scrolling.

## 8. Accessibility

- Semantic landmarks: `header`, `nav`, `main`, `footer`, `aside`, `article`, `section` with labelled headings.
- One `h1` per page; heading levels descend logically.
- Visible focus rings in champagne with a 2 px offset; interactive elements are reachable by keyboard.
- Dialog focus trapping and escape handling come from Radix primitives.
- Icon-only buttons carry `aria-label`; toggles expose `aria-pressed`.
- Form controls have explicit labels; error summaries use `role="alert"`.
- Color is never the only signal: verified states pair color with a seal and text; errors pair red with an icon and message; live auctions pair the dot with a "Live auction" label.
- Contrast: foreground on background exceeds 12:1; muted text on background exceeds 5.5:1; champagne on dark exceeds 9:1. Champagne buttons use near-black text.
- Images carry descriptive alt text; decorative artwork is marked hidden.
- Reduced motion is respected globally.

## 9. Responsive behavior

- Breakpoints follow Tailwind defaults with a content-driven approach:
  - Mobile (< 640 px): single-column grids, compact header actions, search icon only, bottom-safe dialogs, stacked checkout.
  - Tablet (640–1024 px): two-column grids, full filter controls, stacked hero.
  - Desktop (≥ 1024 px): 3–4 column galleries, sticky previews and facet sidebars, sticky checkout summary layout.
- Touch targets are at least 36–44 px.
- Horizontal filter strips scroll without visible scrollbars on mobile.
- Long hashes and addresses wrap or truncate with accessible titles.

## 10. Content voice

- Complete, calm sentences. Avoid hype, exclamation marks, and unexplained jargon.
- Explain fees, royalties, reserves, and settlement in plain language at the point of decision.
- Use "work" as the primary noun for a collectible and "collection" for a series; "token" appears in technical and certificate contexts.
- Error messages say what happened, what is safe, and what to do next.
- Never claim a security or audit property the system does not have.
