# Design system

Frani Mint is designed as a sunlit gallery rather than a noisy crypto dashboard: warm cream paper walls, deep ink typography, antique bronze accents, and metallic champagne-gold actions, with slow watercolour washes of petrol, plum, and ember, archival grain, woven texture, and high-contrast editorial type. The interface exists to give artwork, creator identity, and provenance room to breathe. This document records the visual language, typography, color, texture, components, and accessibility rules used across the product.

## 1. Principles

1. **The artwork leads.** Every page is composed around the work, with generous whitespace, a warm cream canvas, and restrained chrome. Artwork is framed against the wall like a print, so dark and luminous pieces read with maximum depth.
2. **Editorial, not transactional.** Display serif headlines, numbered sections, full-sentence descriptions, and fine hairlines give the product the cadence of a printed catalogue while keeping trading actions close at hand.
3. **Bronze and gold, with jewel depth.** Antique bronze carries text accents, links, focus rings, and fine borders, while a metallic champagne-gold gradient marks primary actions. Petrol, plum, and ember support them as low-intensity watercolour light, hairline gradients, and artwork-derived card accents, so color feels alive without competing with the art.
4. **Texture with restraint.** Archival grain, a fine twill weave, architectural bay lines, and gilded hairline frames give the surface a printed-catalogue material quality. Texture stays below the threshold of legibility.
5. **Trust is visible.** Signature checks, registry records, royalty terms, and full payment breakdowns are shown in plain language. The product never asks users to believe a badge; it links to the evidence.
6. **Full descriptions.** Product copy, transactional explanations, and documentation are written as complete thoughts. Micro-labels are short only where the meaning is unambiguous.
7. **Motion with restraint.** Motion clarifies hierarchy and confirms state changes. It never delays reading or blocks interaction, and it respects reduced-motion preferences.

## 2. Color

All colors are defined as HSL tokens in `src/app/globals.css` and exposed to Tailwind.

| Token | HSL | Hex approximation | Use |
| --- | --- | --- | --- |
| `--background` | `38 38% 94%` | `#f5f0e5` | Page canvas. Warm cream paper, never pure white. |
| `--foreground` | `28 16% 12%` | `#231f1b` | Primary text. Deep espresso ink. |
| `--card` | `40 45% 97%` | `#fbf9f3` | Surfaces and cards. Bright parchment. |
| `--primary` | `32 48% 33%` | `#7c5329` | Antique bronze for accents, links, focus, borders, and fine details. |
| `--primary-foreground` | `40 40% 96%` | `#f9f5ed` | Text on bronze fills such as step indicators and badges. |
| `--muted-foreground` | `30 12% 36%` | `#675f55` | Secondary copy and metadata. |
| `--border` | `34 22% 82%` | `#d9cfc1` | Hairlines and card borders. |
| `--success` | `152 45% 30%` | `#2a6f4d` | Verification pass, settled states. |
| `--warning` | `30 78% 34%` | `#9a5513` | Reserve not met, expiry notes. |
| `--destructive` | `0 62% 40%` | `#a52626` | Errors, destructive confirms. |

Supporting accents are defined in `tailwind.config.ts` and used for depth, state, and artwork-derived highlights:

| Token | Main hex | Light hex | Deep hex | Use |
| --- | --- | --- | --- | --- |
| `petrol` | `#256f6b` | `#74c4bd` | `#123c3b` | Watercolour washes, provenance and verification details, Tide-derived cards. |
| `plum` | `#7c4b6b` | `#c59ab8` | `#2d1a29` | Watercolour washes, campaign surfaces, Dusk-derived cards. |
| `ember` | `#b8736a` | `#e5b0a2` | `#3a1f1b` | Live auction states, Ember-derived cards, warm hairlines. |

Generative palettes (Champagne, Ember, Tide, Moss, Dusk, Monochrome) feed a palette-accent map in `src/lib/shared/generative.ts`. Each palette exposes three RGB triplets: `accent` and `accent2` are deepened for legible borders, dots, prices, and hover states on cream; `soft` keeps the luminous artwork tone for badges, sheen, and glows sitting over dark artwork. Work, collection, and creator cards bind these to `--card-accent`, `--card-accent-2`, and `--card-accent-soft`. Beyond this, the interface remains warm cream, espresso ink, antique bronze, and metallic champagne-gold.

## 3. Typography

| Family | Source | Role |
| --- | --- | --- |
| **Fraunces** | Google Fonts, variable weights 300–600, italic available | Display headlines, work titles, collection names, editorial statements. |
| **Instrument Serif** | Google Fonts, 400 normal and italic (`--font-accent`) | Italic emphasis inside headlines, large editorial statistics, and high-contrast accent phrases. |
| **Inter** | Google Fonts, variable | Body copy, labels, buttons, navigation, forms. |
| **JetBrains Mono** | Google Fonts, weights 400–500 | Prices, addresses, hashes, token IDs, code, countdowns, compact metrics. |

Rules:

- Display: Fraunces `font-weight: 400`, tight tracking (`-0.018em`), line-height `1.04`.
- Accent italic: `.display-italic` uses Instrument Serif italic at roughly `1.08em`, often paired with the bronze-to-ember-to-plum `.text-foil` gradient. It marks one emphasis phrase per headline so the voice stays editorial rather than decorative.
- Eyebrows: 11 px, uppercase, `0.22em` letter-spacing, muted color, often introduced by a short bronze-to-ember-to-petrol gradient rule and a rotated diamond marker.
- Editorial numbers: `.editorial-number` sets Instrument Serif with lining tabular numerals for homepage metrics, stat panels, and collection statistics.
- Body copy: 15–17 px, line-height 1.7–1.85, muted color for supporting text.
- Monospace is reserved for values that should not be mistaken for prose.
- Numerals in editorial statistics use `font-variant-numeric: lining-nums tabular-nums`.

## 4. Layout and spacing

- Maximum content width: 1280 px (`max-w-7xl`) with 20 px mobile gutters and 32 px desktop gutters.
- The homepage hero uses an asymmetric gallery wall: the featured work is anchored to one side, while a dossier column on the opposite side carries price, countdown, status badges, the next work on the wall, and the registry record. On small screens the dossier stacks beneath the work in a two-column mosaic, so the composition never floats as a centered card with empty margins.
- Page vertical rhythm: 40–56 px top padding for interior pages; 80–112 px between major home sections.
- Radii: pills for buttons and chips; 12 px fields; 16–24 px cards; 28–32 px hero and modal surfaces.
- Borders: 1 px warm hairlines at 16–60% opacity. Shadows are soft, deep, and directional; colour glows are always low-opacity and derived from artwork or jewel accents.
- The sticky header is 68 px tall and uses a cream glass surface (95% background, 24 px blur) with a gradient hairline bottom edge. The announcement bar above it fades from blush cream through warm cream to pale mint.
- Cards use a shared `.surface` treatment: a light parchment gradient, a fine white top highlight, a bronze-warm hairline border, and a soft warm shadow. Hover lifts by 4 px, deepens the border toward the card's artwork accent, and draws a hairline sweep across the top.
- `.surface-elevated` adds a deeper warm shadow with a faint ember tint for hero artwork, certificates, and the closing call to action.
- `.gilded-frame` paints a one-pixel bronze-to-petrol-to-plum-to-ember gradient border using a masked pseudo-element. `.crop-marks` places print-registration corners outside featured frames; `.crop-marks-inset` places them inside clipped, rounded panels.
- Texture layers: an SVG fractal-noise grain at roughly 5% opacity multiplied into the paper, a 45-degree dark twill weave on featured bands, six architectural bay lines masked toward the top, and a soft warm vignette at the edges.

## 5. Components

### Identity

- **Brand mark:** a faceted gemstone drawn as a seal. It works at 16 px favicon size and 150 px decorative scale.
- **Aperture ornament:** a slow-rotating optical seal of concentric rings, 48 calibration ticks, and six interlocking blades. It appears behind the hero artwork, in the certificate panel, behind the closing call to action, and in the footer. Motion stops under reduced-motion preferences.
- **Wordmark:** "FRANI" in Fraunces with 0.055em tracking, followed by "MINT" in small uppercase Inter with wide tracking.
- **Verified seal:** a scalloped badge with a check, used sparingly for curated collections and verified studios.
- **Avatars:** image or deterministic pastel jewel-tone gradient initials derived from the account key, set in deep ink on a soft tonal blend. Rounded for people, rounded-square for collections.

### Cards

- **Work card:** square artwork with hover zoom, a light-sweep sheen, palette-reactive glow and badge tint, sale type badge, edition badge, favourite control, collection line with accent dot, title, creator, optional description, and price block with countdown and offer summary. An optional footer supports studio actions.
- **Collection card:** wide generative or uploaded cover, palette-reactive cover glow and avatar ring, rounded-square mark inside the cover, name and verification, creator and category with accent dot, two-line description, and floor/volume/works statistics. Optional footer for studio management.
- **Creator card:** avatar with accent ring, name, handle, works, volume, and followers; a palette-derived glow warms the card on hover.

### Actions

- Primary metallic champagne-gold pill button: a four-stop gold gradient with a bronze hairline ring, inset top highlight, lower inner shadow, and a warm outer glow. It uses deep espresso text for contrast and marks the main action on a screen.
- Outline pill with a bronze-tinted hairline, translucent parchment fill, and a soft bronze shadow on hover for secondary actions.
- Ghost for tertiary and destructive-adjacent actions.
- Circular icon buttons for favourites, search, notifications, share, and menu triggers.
- Loading states preserve button width and replace icons with a spinner.

### Dialogs and menus

- Modals use a parchment card, 28 px radius, warm deep shadow, and a hairline border over a blurred warm-ink overlay. Scroll is contained at 88vh.
- The wallet menu is a compact card with account identity, balance panel, quick actions, and destructive disconnect at the bottom.
- Search is a command-palette modal with an always-focused input, grouped results, and keyboard hints.
- Mobile navigation opens as a right-side cream sheet with large serif destinations.
- Status messages use semantic theme tokens (deep green for passed or settled, amber-brown for warnings, deep red for errors), so all states remain legible on cream.

### Agent surfaces

- The `/agents` page and homepage agent section use a terminal-and-manifest motif: a gilded parchment card with a bronze terminal mark, a live registry badge, a tinted command line, and a monospaced JSON excerpt.
- Public endpoints are listed in a ruled table with green `GET` tokens and full-sentence descriptions; wallet-signed workflows sit in a numbered side panel.
- Code blocks combine mono type with the same petrol-cream-plum tinted gradient used on certificates, keeping technical content inside the gallery language.
- Agent-native works can be published under the **Agent assets** collection category, covering identities, capability packs, access rights, tool entitlements, data licenses, reputation badges, and service rights.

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
- Contrast: espresso text on cream exceeds 14:1; muted text on cream exceeds 5.5:1; antique bronze on cream exceeds 5.8:1; success and warning text exceed 4.7:1; metallic gold buttons use deep espresso text above 15:1. Artwork overlays retain white text over dark scrims.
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
