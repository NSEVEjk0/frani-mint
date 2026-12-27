# Design system

Frani Mint is designed as a nocturnal gallery rather than a noisy crypto dashboard: a warm ink room lit by champagne, with slow aurora washes of petrol, plum, and ember, archival grain, woven texture, and high-contrast editorial type. The interface exists to give artwork, creator identity, and provenance room to breathe. This document records the visual language, typography, color, texture, components, and accessibility rules used across the product.

## 1. Principles

1. **The artwork leads.** Every page is composed around the work, with generous whitespace, a near-black canvas, and restrained chrome. Interface elements recede until needed.
2. **Editorial, not transactional.** Display serif headlines, numbered sections, full-sentence descriptions, and fine hairlines give the product the cadence of a printed catalogue while keeping trading actions close at hand.
3. **One warm light, with jewel depth.** Champagne leads every primary action, seal, and focus state. Petrol, plum, and ember support it as low-intensity aurora light, hairline gradients, and artwork-derived card accents, so color feels alive without competing with the art.
4. **Texture with restraint.** Archival grain, a fine twill weave, architectural bay lines, and gilded hairline frames give the surface a printed-catalogue material quality. Texture stays below the threshold of legibility.
5. **Trust is visible.** Signature checks, registry records, royalty terms, and full payment breakdowns are shown in plain language. The product never asks users to believe a badge; it links to the evidence.
6. **Full descriptions.** Product copy, transactional explanations, and documentation are written as complete thoughts. Micro-labels are short only where the meaning is unambiguous.
7. **Motion with restraint.** Motion clarifies hierarchy and confirms state changes. It never delays reading or blocks interaction, and it respects reduced-motion preferences.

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

Supporting accents are defined in `tailwind.config.ts` and used for depth, state, and artwork-derived highlights:

| Token | Main hex | Light hex | Deep hex | Use |
| --- | --- | --- | --- | --- |
| `petrol` | `#2e7f7a` | `#74c4bd` | `#123c3b` | Aurora washes, verification and provenance details, Tide-derived cards. |
| `plum` | `#7c4b6b` | `#c59ab8` | `#2d1a29` | Aurora washes, campaign surfaces, Dusk-derived cards. |
| `ember` | `#b8736a` | `#e5b0a2` | `#3a1f1b` | Live auction states, Ember-derived cards, warm hairlines. |

Generative palettes (Champagne, Ember, Tide, Moss, Dusk, Monochrome) feed a palette-accent map in `src/lib/shared/generative.ts`. Work, collection, and creator cards expose their accent as `--card-accent` and `--card-accent-2`, driving hover borders, glow shadows, badge tints, collection dots, and top hairline sweeps. Beyond this, the interface remains warm ink and champagne.

## 3. Typography

| Family | Source | Role |
| --- | --- | --- |
| **Fraunces** | Google Fonts, variable weights 300–600, italic available | Display headlines, work titles, collection names, editorial statements. |
| **Instrument Serif** | Google Fonts, 400 normal and italic (`--font-accent`) | Italic emphasis inside headlines, large editorial statistics, and high-contrast accent phrases. |
| **Inter** | Google Fonts, variable | Body copy, labels, buttons, navigation, forms. |
| **JetBrains Mono** | Google Fonts, weights 400–500 | Prices, addresses, hashes, token IDs, code, countdowns, compact metrics. |

Rules:

- Display: Fraunces `font-weight: 400`, tight tracking (`-0.018em`), line-height `1.04`.
- Accent italic: `.display-italic` uses Instrument Serif italic at roughly `1.08em`, often paired with the champagne-to-petrol `.text-foil` gradient. It marks one emphasis phrase per headline so the voice stays editorial rather than decorative.
- Eyebrows: 11 px, uppercase, `0.22em` letter-spacing, muted color, often introduced by a short champagne-to-petrol gradient rule and a rotated diamond marker.
- Editorial numbers: `.editorial-number` sets Instrument Serif with lining tabular numerals for homepage metrics, stat panels, and collection statistics.
- Body copy: 15–17 px, line-height 1.7–1.85, muted color for supporting text.
- Monospace is reserved for values that should not be mistaken for prose.
- Numerals in editorial statistics use `font-variant-numeric: lining-nums tabular-nums`.

## 4. Layout and spacing

- Maximum content width: 1280 px (`max-w-7xl`) with 20 px mobile gutters and 32 px desktop gutters.
- Page vertical rhythm: 40–56 px top padding for interior pages; 80–112 px between major home sections.
- Radii: pills for buttons and chips; 12 px fields; 16–24 px cards; 28–32 px hero and modal surfaces.
- Borders: 1 px warm hairlines at 16–60% opacity. Shadows are soft, deep, and directional; colour glows are always low-opacity and derived from artwork or jewel accents.
- The sticky header is 68 px tall and uses a dark glass surface (90% ink, 24 px blur) with a gradient hairline bottom edge. The announcement bar above it fades from plum ink to petrol ink.
- Cards use a shared `.surface` treatment: a directional ink gradient, a fine top highlight, and a soft drop shadow. Hover lifts by 4 px, warms the border toward the card's artwork accent, and draws a hairline sweep across the top.
- `.surface-elevated` adds a deeper shadow with a faint ember tint for hero artwork, certificates, and the closing call to action.
- `.gilded-frame` paints a one-pixel champagne-to-petrol-to-ember gradient border using a masked pseudo-element. `.crop-marks` places print-registration corners outside featured frames; `.crop-marks-inset` places them inside clipped, rounded panels.
- Texture layers: an SVG fractal-noise grain at roughly 5.5% opacity, a 45-degree twill weave on featured bands, six architectural bay lines masked toward the top, and a soft radial vignette.

## 5. Components

### Identity

- **Brand mark:** a faceted gemstone drawn as a seal. It works at 16 px favicon size and 150 px decorative scale.
- **Aperture ornament:** a slow-rotating optical seal of concentric rings, 48 calibration ticks, and six interlocking blades. It appears behind the hero artwork, in the certificate panel, behind the closing call to action, and in the footer. Motion stops under reduced-motion preferences.
- **Wordmark:** "FRANI" in Fraunces with 0.055em tracking, followed by "MINT" in small uppercase Inter with wide tracking.
- **Verified seal:** a scalloped badge with a check, used sparingly for curated collections and verified studios.
- **Avatars:** image or deterministic gradient initials derived from the account key. Rounded for people, rounded-square for collections.

### Cards

- **Work card:** square artwork with hover zoom, a light-sweep sheen, palette-reactive glow and badge tint, sale type badge, edition badge, favourite control, collection line with accent dot, title, creator, optional description, and price block with countdown and offer summary. An optional footer supports studio actions.
- **Collection card:** wide generative or uploaded cover, palette-reactive cover glow and avatar ring, rounded-square mark inside the cover, name and verification, creator and category with accent dot, two-line description, and floor/volume/works statistics. Optional footer for studio management.
- **Creator card:** avatar with accent ring, name, handle, works, volume, and followers; a palette-derived glow warms the card on hover.

### Actions

- Primary metallic champagne pill button: a four-stop champagne gradient with an inset top highlight, a lower inner shadow, and a warm outer glow. It is used for the main action on a screen.
- Outline pill with a champagne-tinted hairline, translucent ink fill, and a soft champagne shadow on hover for secondary actions.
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
- Card hover: 460 ms lift, artwork-derived border and shadow, top hairline fade-in; artwork scales 3.5% over 700 ms and a soft sheen crosses the media shell over 1.15 s.
- Ambient background: slow aurora drifts of champagne, petrol, plum, and ember (26–42 s, alternating), fixed behind the page with grain, twill, bay lines, and vignette. The aperture ornament rotates over 90 s.
- Header and announcement surfaces stay static; only low-contrast light and ornament move.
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
