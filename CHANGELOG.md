# Changelog

All notable changes to Frani Mint are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses semantic versioning.

## [1.0.0] — 2026-12-27

The first complete release of Frani Mint: a self-custodial studio and marketplace for digital collectibles on Unicity testnet2, with signed provenance certificates and real UCT settlement.

### Added

#### Identity and wallet

- Browser wallet creation and recovery phrase import with password-encrypted local storage through the Sphere SDK.
- Native Sphere Connect support for existing Unicity wallets, including sign-in, settlement, transfer, and testnet mint intents.
- Correct L3 DIRECT address derivation matching the Sphere SDK, including checksum validation and canonical prefix preservation.
- Single-use, expiring sign-in challenges verified by secp256k1 public key recovery.
- HMAC-signed HTTP-only sessions, double-submit CSRF protection, and same-origin checks on mutations.
- Testnet faucet for minting 100 test UCT from a browser wallet, with accurate confirmed and pending balance states.
- Recovery phrase reveal and backup confirmation flow, with header reminders until backup is confirmed.

#### Studio and creation

- Four-step minting wizard covering collection, artwork, details, and signed review.
- Collection creation and editing with story, category, cover, mark, website, X handle, and creator royalty between 0% and 15%.
- Uploaded image pipeline: browser downscale to 1600 px, WebP/JPEG encoding, blur placeholder, server magic-byte validation, 3 MB cap, content-addressed storage, and immutable media delivery.
- Deterministic generative art studio with six series (Meridian, Strata, Aperture, Bloom, Signal, Obsidian) and six palettes, live preview, seeds, and per-edition derived traits.
- GPT Image 2 image generation through OpenRouter at low quality and square 1:1 output, replacing the previous external queue. Generation requires a signed-in wallet session, applies hourly per-account and per-IP caps, and logs cost to the registry database. Externally hosted video and audio with posters remain supported.
- Numbered editions up to 50 copies, unique token IDs, edition traits, and per-copy generative seeds.
- Signed creator manifests, master and per-token metadata digests, and countersigned mint transfers.
- Creator studio dashboard with portfolio floor, sales, royalties, listings, offers, orders, collections, saved works, and activity.

#### Marketplace and trading

- Editorial home page with featured work, live auctions, collections, selected works, provenance feature, activity, and calls to action.
- Explore page with full-text search, tabs, collection and medium filters, price bounds, sorting, and pagination.
- Collection pages with generative covers, verification, creator link, floor/volume/owners/listed/best-offer stats, trait filters, item grid, activity, and about tab.
- Work pages with large media, traits, signed registry record, trade panel, offers, provenance chain, activity, certificate download, and related works.
- Creator pages with generative banners, biographies, links, follow, stats, collections, works, and activity.
- Fixed-price listings with duration, cancellation, and automatic expiry.
- Timed auctions with starting bid, reserve, optional buyout, minimum increment, signed bids, anti-snipe extension, automatic settlement, and winner checkout.
- Offers with one to seven day expiry, optional notes, seller accept/decline, bidder withdrawal, and signature-verified acceptance.
- Checkout page with explicit UCT payment legs, seller and creator recipients, countdown, balance check, resumable transfer proofs, buyer settlement signature, and completion summary.
- Exact integer payment splitting for seller proceeds, creator royalties on secondary sales, and an optional configurable platform fee (0% at launch).
- Ownership guards and conflict handling for concurrent checkouts, bids, and auction settlement.
- Studio notifications for offers, bids, outbids, sales, royalties, purchases, auction results, follows, and expiries.
- Saved works for signed-in accounts, local guest favourites, and a saved works page.

#### Provenance and verification

- Append-only transfer ledger with sender, recipient, price, order reference, seller authorization, buyer signature, and registry countersignature.
- `franimint-cert/1` certificate schema and `/api/nfts/[id]/certificate` download endpoint.
- Website verifier supporting asset IDs and uploaded JSON files with registry key, creator signature, hash, transfer chain, and live-registry checks.
- Standalone command-line verifier `scripts/verify-certificate.mjs`.
- Public `/api/registry` endpoint and documented registry public key.

#### Platform and operations

- Next.js 16 App Router, React 19, TypeScript 5, Tailwind CSS, Radix primitives, SWR, and Zod.
- libSQL/Turso registry with automatic schema creation, local SQLite development fallback, and idempotent drafts.
- Lazy maintenance for order expiry, listing expiry, offer expiry, and auction settlement.
- Dynamic page metadata, Open Graph images, sitemap, robots, web manifest, favicon, not-found page, and error boundary.
- Health endpoint, registry endpoint, and launch seeding script for the official studio with three curated collections, sixteen signed master works across thirty-six tokens, nine fixed listings, and two auctions.
- Unit tests for UCT arithmetic and payment splits, and end-to-end registry integration tests for authentication, minting, certificates, primary and secondary sales, offers, auctions, and ownership guards.
- Documentation covering architecture, API, provenance, security, deployment, operations, design, roadmap, contribution, and licensing.

#### Agent access

- Machine-readable discovery manifest at `/api/agent` (`franimint-agent/1`) listing the registry public key, network and UCT coin details, capabilities, public endpoints, wallet-signed workflows, certificate format, offline verifier, and agent asset classes.
- Plain-text discovery guide at `/llms.txt` for language models and automated crawlers.
- Rendered `/agents` guide with a discovery and verification quickstart, capability grid, endpoint map, offline verification example, and agent-native asset guidance.
- Homepage "For the agentic internet" section, announcement-bar link, mobile navigation entry, footer link, sitemap entry, and documentation covering agent integration in `docs/AGENTS.md`.
- New **Agent assets** collection category for agent identities, capability packs, access rights, tool entitlements, data licenses, reputation badges, and service rights.
- Agent-native Open Graph image and plain-language explanation of the non-custodial signing boundary.

#### Design and experience

- Sunlit cream gallery visual system: warm cream paper canvas, espresso ink typography, antique bronze accents, and metallic champagne-gold actions with petrol, plum, and ember watercolour washes.
- Instrument Serif accent italic for highlighted headline phrases, large editorial statistics, and certificate-style emphasis, alongside Fraunces, Inter, and JetBrains Mono.
- Archival grain multiplied into the paper, fine dark twill weave, architectural bay lines, soft warm vignette, and slow watercolour aurora drift built into the ambient background.
- Palette-reactive work, collection, and creator cards with separate deep accents for cream surfaces and soft luminous accents for dark artwork overlays.
- Aperture ornament motif, print-registration crop marks, light-sweep media sheen, metallic primary buttons, gilded bronzed frames, and cream glass header and footer treatments.
- Pastel jewel-tone avatars with deep ink initials, semantic light-theme status colors, cream dialogs and menus, and a light Open Graph image, favicon theme color, and web manifest.
- Asymmetric gallery-wall hero with the featured work anchored to one side and a dossier column on the other carrying price, countdown, next work, and registry record; responsive mosaic on mobile without centered empty margins.
- Consistent accent headings across marketplace, studio, agents, and documentation pages.

### Security

- Added DIRECT address checksum validation.
- Added signed settlement receipts binding orders, amounts, recipients, and transfer references.
- Added buyer authorization checks and seller authorization lookup before ownership transfer.
- Added resumable checkout proof storage to prevent duplicate payments.
- Added crypto-safe canonical JSON hashing and registry countersignatures.
- Hardened checkout confirmation and release with guarded transactional writes, reserved listing links, and unwound losing races.
- Added compare-and-swap guards for bids, auction settlement, offer acceptance, and listing publication.
- Added a unique payment-proof registry so transfer references cannot settle multiple legs or orders.
- Restricted accepted wallet proof statuses and tightened local media validation to sniff real image bytes.
- Locking a local wallet now revokes the server session; unlocking re-authenticates with a fresh challenge.
- Removed prototype modules and unused runtime dependencies; production dependency audit is clean.

### Known limitations

- Operates on Unicity testnet2; no mainnet deployment.
- Ownership is stored in a server-operated registry rather than a layer-one NFT token standard.
- Payment transfer references are client-reported and not independently verified against the chain.
- Registry key is a single operator-held key without threshold signing.
- No third-party security audit.

See [docs/ROADMAP.md](docs/ROADMAP.md) for the next phase of work.

## Earlier development

Before version 1.0, Frani Mint existed as a compact minting demo and was rebuilt into the full studio, marketplace, and provenance platform described above. The 1.0 repository supersedes the earlier prototype and shares its focus on Unicity collectibles.
