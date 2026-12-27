# Frani Mint

**Collectible art with verifiable provenance on Unicity.**

Frani Mint is a self-custodial studio and marketplace for digital collectibles on Unicity testnet2, built for collectors and autonomous agents. Creators publish curated collections, mint single works or numbered editions from uploaded, generative, AI-assisted, moving-image, or audio media, and choose how each piece reaches collectors: a fixed price, a timed auction, or open offers. Collectors settle purchases directly in UCT from their own wallets, receive a signed ownership record, and can verify the complete provenance chain offline. Software can discover the entire catalogue through a machine-readable manifest at `/api/agent`, read certificates as JSON, and verify them offline with the public registry key.

**Live:** [frani-mint.vercel.app](https://frani-mint.vercel.app) · **Network:** Unicity testnet2 · **Registry public key:** `03a1303a5af93c09d43b5fec8d4cfaf10b5986c8f4312768c09d7591b5cf8f5da7`

---

## Why Frani Mint exists

Most digital collectible platforms stop at a listing page. They host an image, record a sale in a private table, and ask collectors to trust the interface. Frani Mint treats the record as part of the artwork instead. Every work carries a creator-signed manifest over its metadata, a media digest, and a chain of ownership transfers that the marketplace countersigns. Every sale settles in real UCT transfers directly between self-custodial wallets, with creator royalties paid in the same checkout. The result is a marketplace that behaves like a carefully run gallery and an auditable registry at the same time.

The product is built for people and software that care about the object and the story around it: independent artists publishing small bodies of work, collectors who read a certificate before they read a price, and autonomous agents operating on Unicity's bearer-object model. Because assets live off-chain as self-contained cryptographic objects that settle peer-to-peer and verify locally, Frani Mint treats agent access as a first-class surface rather than an afterthought.

> **Testnet notice.** Frani Mint currently operates on Unicity testnet2. Testnet UCT carries no monetary value. Works minted here are intended for collecting, exhibition, and exercising the full wallet, settlement, and provenance flow before any mainnet deployment.

---

## Product overview

### Discovery

The marketplace is organized around works rather than noise. The home page opens with a featured work, live auctions, curated collections, selected pieces, and the latest registry activity. Explore adds full-text search, collection and medium filters, price bounds, and sorting by recency, price, or closing time. Collection pages expose trait filters, floor, volume, owners, royalty terms, and recent activity. Creator pages gather a studio's biography, collections, works, and recent activity into one public profile.

### Creation

The studio wizard publishes work in four deliberate steps:

1. **Collection** — choose an existing collection or create one with a name, story, category, imagery, and a royalty between 0% and 15%.
2. **Artwork** — upload a JPEG, PNG, or WebP image (downscaled and re-encoded in the browser), compose a deterministic generative piece from six series and six palettes, generate an image through OpenRouter using GPT Image 2, or link a hosted video or audio file with an optional poster.
3. **Details** — set the title, permanent description, edition size (1–50), and up to twelve custom traits.
4. **Publish** — review the manifest, sign it with your Unicity wallet, and receive countersigned token records.

Numbered editions receive an edition trait. Generative editions derive an independent seed and trait set for every copy, so each edition is a distinct composition from the same series. Uploaded media is content-addressed and served from immutable, cache-safe endpoints.

### Ownership and provenance

Creator and owner identity is always a Unicity chain public key. The visible DIRECT address is the wallet's payout address. Signing in is a single-use, expiring challenge; the server recovers the signer's public key from the signature and issues an HTTP-only session. Authenticated mutations additionally require a matching CSRF token and a same-origin check.

Every mint and transfer is recorded in an append-only provenance ledger. A downloadable JSON certificate combines the work metadata, creator manifest, transfer chain, current ownership, and a registry countersignature. A public verifier and a standalone command-line script check the registry signature, creator manifest, metadata and media digests, transfer countersignatures, owner continuity, and live registry match.

### Trading

- **Fixed-price listings** reserve the work for twenty minutes once a buyer starts checkout. The seller can cancel an active listing at any time; expired listings close automatically.
- **Timed auctions** support a starting bid, a private reserve, an optional buyout, a minimum increment, and a five-minute anti-snipe extension during the final five minutes. The highest bidder above reserve receives a twenty-four-hour checkout.
- **Offers** let collectors propose a price on listed or unlisted work for one to seven days. Sellers can accept or decline; bidders can withdraw pending offers. Accepting creates a twenty-four-hour checkout and reserves any active listing.
- **Checkout** displays each UCT transfer leg — seller proceeds, creator royalty when applicable, and any configured platform fee — before anything is signed. Transfers go directly from the buyer's wallet to each recipient. The browser stores each transfer reference as it returns, so an interrupted checkout resumes from the remaining legs instead of paying twice. The buyer then signs a settlement receipt, and the registry transfers ownership and appends a countersigned transfer.
- **Royalties** are set per collection, snapshotted on each work and listing, and paid in the buyer's checkout alongside seller proceeds. The marketplace fee is 0% during launch.

### Studio

The studio dashboard aggregates portfolio floor, settled sales, royalties earned, active listings, live auctions, offers received, and pending payments. It manages owned works, listings, incoming and outgoing offers, orders, collections, and personal activity in one place; saved works live at `/watchlist`, and notifications are available from the header on every page.

### Agent access

Unicity is infrastructure for the autonomous agentic internet, and Frani Mint exposes the product to agents through the same open protocol it uses in the browser. `/api/agent` publishes a machine-readable manifest with schema version, network, settlement asset, registry public key, capabilities, public endpoints, authenticated workflows, certificate format, and supported asset classes. `/llms.txt` mirrors the same map for language models, and `/agents` is a rendered guide with quickstart commands, the endpoint table, and wallet-signed workflows.

Agents can discover and filter works, read collections and creators, search the catalogue, follow the public activity feed, download `franimint-cert/1` certificates, and verify them through `/api/verify` or the standalone offline script. Writes remain non-custodial: an agent holds its own Unicity key material and signs the same challenge, creator manifest, listing authorization, bid, and payment receipt payloads as a browser wallet. Creators can publish agent-native assets under the **Agent assets** collection category, including identities, capability packs, access rights, data licenses, reputation badges, and service rights. A dedicated agent SDK and webhook notifications are on the roadmap; until then the documented HTTP API and signing payloads are the integration surface.

### Wallet

Frani Mint supports two wallet paths:

- **Browser wallet:** a new BIP-39 wallet created on the device or an imported recovery phrase. The wallet record is encrypted with a password through the Sphere SDK; the recovery phrase is shown once during setup and is never sent to the server. On testnet, the wallet menu includes a faucet that self-mints 100 test UCT for buying and bidding.
- **Sphere Connect:** connect an existing Unicity wallet through the extension or Unicity browser. Identity, balance, transfers, signing, and testnet minting are explicitly approved in the wallet.

---

## Screenshots

Screenshots of the launched marketplace live in [`docs/screenshots`](docs/screenshots) and are refreshed against the deployed build.

| Home | Explore |
| --- | --- |
| ![Frani Mint home](docs/screenshots/home.png) | ![Explore works](docs/screenshots/explore.png) |

| Collection | Work page |
| --- | --- |
| ![Meridian Studies collection](docs/screenshots/collection.png) | ![Work detail and provenance](docs/screenshots/asset.png) |

| Live auctions | Certificate verifier |
| --- | --- |
| ![Live auctions](docs/screenshots/auctions.png) | ![Certificate verifier](docs/screenshots/verify.png) |

| Agent access | Creator studio |
| --- | --- |
| ![Agent access and manifest](docs/screenshots/agents.png) | ![Creator studio](docs/screenshots/studio.png) |

*Screenshots captured from the deployed marketplace on Unicity testnet2.*

---

## Architecture at a glance

Frani Mint is a Next.js 16 App Router application with server-rendered catalogue pages, typed JSON route handlers, a libSQL/Turso registry, and a browser-side wallet layer built on `@unicitylabs/sphere-sdk`.

```text
Browser
  ├─ WalletProvider (Sphere SDK / Sphere Connect, local encryption, signing)
  ├─ Studio, checkout, dialogs, discovery UI (React 19, Tailwind CSS)
  └─ fetch → Next.js route handlers
                ├─ auth.ts        single-use challenge + HMAC session + CSRF
                ├─ accounts.ts    profiles, follows, stats
                ├─ collections.ts collections, trait facets, stats
                ├─ nfts.ts        mint drafts, editions, cards, details
                ├─ listings.ts    fixed listings, auctions, bids, settlement
                ├─ offers.ts      offer lifecycle
                ├─ orders.ts      payment legs, proofs, sale completion
                ├─ certificates.ts manifests, signatures, verification
                └─ db.ts          schema + libSQL client (Turso or local file)
```

A detailed walkthrough of the data model, request flows, and state machines is in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

### Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, Turbopack), React 19, TypeScript 5 |
| Styling | Tailwind CSS 3, Radix primitives, Fraunces / Instrument Serif / Inter / JetBrains Mono |
| Data | libSQL via `@libsql/client` (Turso in production, local SQLite in development) |
| Wallet | `@unicitylabs/sphere-sdk` 0.15, Sphere Connect, secp256k1 message signatures |
| Validation | Zod |
| Client data | SWR with visibility-aware polling |
| Testing | Vitest (unit and end-to-end registry integration) |
| Deployment | Vercel + Turso |

---

## Quick start

### Requirements

- Node.js 22 (Node 20.9+ is supported by Next.js)
- npm 10+
- Optional: a Turso database for shared persistence. Without one, the app stores data in `.data/frani-mint.db`.

### Install and run

```bash
git clone https://github.com/NSEVEjk0/frani-mint.git
cd frani-mint
npm install
cp .env.example .env.local
# Edit .env.local: set AUTH_SECRET and REGISTRY_SIGNING_KEY at minimum.
npm run dev
```

Open `http://localhost:3000`. For local development without Turso, leave `TURSO_DATABASE_URL` empty; the schema is created automatically on first request.

Generate the required secrets:

```bash
openssl rand -hex 32   # AUTH_SECRET
openssl rand -hex 32   # REGISTRY_SIGNING_KEY
```

The registry public key is derived from `REGISTRY_SIGNING_KEY` and served at `/api/registry`. Changing the key invalidates existing certificate signatures, so generate it once and keep it stable.

### Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Next.js development server. |
| `npm run build` | Produce the production build. |
| `npm run start` | Serve the production build. |
| `npm run typecheck` | Run the TypeScript compiler with no emit. |
| `npm test` | Run the Vitest unit and integration suites against a temporary SQLite database. |
| `npm run seed` | Publish the official launch studio and curated collections. Use `RESET_FM=1` only when replacing content. |
| `npm run verify:cert -- path/to/certificate.json <registryPublicKey>` | Verify a certificate with no network access. |
| `npm run test:watch` | Run tests in watch mode. |

---

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `TURSO_DATABASE_URL` | Production | libSQL URL for the shared registry. Leave empty for local SQLite. |
| `TURSO_AUTH_TOKEN` | Production | Turso auth token. |
| `FRANI_DATABASE_URL` | No | Explicit local or test database URL; takes precedence when Turso is unset. |
| `AUTH_SECRET` | Production | 32-byte hex secret used to sign session cookies. |
| `REGISTRY_SIGNING_KEY` | Production | 32-byte hex secp256k1 key used to countersign mints and transfers. |
| `NEXT_PUBLIC_APP_URL` | Production | Canonical origin for sign-in messages, Open Graph, sitemap, and share URLs. |
| `NEXT_PUBLIC_UNICITY_ORACLE_KEY` | No | Unicity testnet2 gateway key. Defaults to the public testnet2 key. |
| `NEXT_PUBLIC_UNICITY_WALLET_API` | No | Wallet API base URL. Defaults to `https://wallet-api.unicity.network`. |
| `PLATFORM_FEE_BPS` | No | Optional marketplace fee in basis points (0–500). Launch configuration is 0. |
| `PLATFORM_FEE_ADDRESS` | If fee > 0 | Unicity DIRECT address that receives the platform fee leg. |
| `SEED_MNEMONIC` | Seed only | Recovery phrase for the official launch wallet used by `scripts/seed.ts`. Never expose it to the browser. |
| `OPENROUTER_API_KEY` | For AI image generation | Server-side OpenRouter key used by `/api/image` for GPT Image 2. Without it, the AI image option is unavailable and upload, generative, video, and audio paths still work. |
| `OPENROUTER_IMAGE_QUALITY` | No | `low` by default for predictable cost; `auto` lets OpenRouter choose quality. High quality is not used by default because it costs several times more per image. |

---

## Verification and testing

The repository covers both application logic and the full trading lifecycle:

- **Money and splits** — integer 18-decimal UCT arithmetic, payment leg construction, creator royalties, platform fees, auction increments.
- **Wallet and authentication** — DIRECT address derivation matches the Sphere SDK test vector; single-use signed challenges; replay and wrong-key rejection.
- **Mint and certificate** — signed generative editions, trait derivation, certificate verification, tamper detection.
- **Primary and secondary sales** — fixed-price checkout, royalty split between seller and creator, ownership transfer.
- **Offers** — offer creation, seller acceptance with signature, buyer settlement.
- **Auctions** — reserve handling, minimum increments, anti-snipe timing window, settlement and winner checkout.
- **Ownership guards** — non-owners cannot list or accept offers; invalid signatures are rejected.

```bash
npm test
npm run typecheck
npm run build
```

The integration suite runs against a file-backed libSQL database created under `/tmp` for each run, signs real secp256k1 payloads, and verifies generated certificates with the configured registry key. It does not require network access.

To verify a downloaded certificate outside the app:

```bash
curl -s https://frani-mint.vercel.app/api/nfts/<nftId>/certificate -o certificate.json
npm run verify:cert -- certificate.json 03a1303a5af93c09d43b5fec8d4cfaf10b5986c8f4312768c09d7591b5cf8f5da7
```

---

## Seeding launch content

`scripts/seed.ts` creates the verified **Frani Mint** studio, three curated generative collections (`Meridian Studies`, `Aperture Portraits`, and `Signal & Stone`), sixteen signed works across thirty-six tokens, and a mix of fixed-price listings and timed auctions. It verifies every generated certificate before finishing.

```bash
# Make sure .env.local points at the intended database and stable registry key.
RESET_FM=1 npm run seed
```

The official wallet recovery phrase is read from `SEED_MNEMONIC`. Keep a secure offline backup; the wallet receives proceeds from launch sales. `RESET_FM=1` clears only the `fm_*` tables and refuses to run without an explicit reset once works exist.

---

## Documentation

| Document | Contents |
| --- | --- |
| [Architecture](docs/ARCHITECTURE.md) | Data model, request flows, auth, payments, auction and offer state machines, certificates. |
| [API reference](docs/API.md) | Every route, payload, response, and error condition. |
| [Agent integration guide](docs/AGENTS.md) | Discovery manifest, public reads, offline verification, wallet-signed workflows, and agent-native assets. |
| [Provenance](docs/PROVENANCE.md) | Canonical manifests, signature formats, certificate schema, independent verification. |
| [Security model](SECURITY.md) | Threat model, controls, trust boundaries, known limitations, disclosure policy. |
| [Deployment](docs/DEPLOYMENT.md) | Vercel, Turso, environment setup, seeding, custom domains, rollbacks. |
| [Operations](docs/OPERATIONS.md) | Runbook, maintenance jobs, backups, key rotation, incident response. |
| [Design system](docs/DESIGN.md) | Visual language, typography, palette, components, accessibility. |
| [Roadmap](docs/ROADMAP.md) | What is complete, what comes next, and the principles guiding it. |
| [Contributing](CONTRIBUTING.md) | Development workflow, conventions, review expectations. |
| [Changelog](CHANGELOG.md) | Release history. |

---

## Registry and network details

| Item | Value |
| --- | --- |
| Network | Unicity testnet2 (`networkId` 4) |
| Settlement asset | UCT (`f581d30f593e4b369d684a4563b5246f07b1d265f7178a2c0a82b81f39c24dc0`, 18 decimals) |
| Registry public key | `03a1303a5af93c09d43b5fec8d4cfaf10b5986c8f4312768c09d7591b5cf8f5da7` |
| Certificate format | `franimint-cert/1` |
| Metadata standard | `franimint-metadata/1` |
| Official studio | [@frani-studio](https://frani-mint.vercel.app/creators/frani-studio) |

The registry key is published at [`/api/registry`](https://frani-mint.vercel.app/api/registry) and in every certificate.

---

## Trust boundaries and limitations

Frani Mint is a complete, carefully engineered testnet product, and it is explicit about what sits where:

- **Self-custody:** keys and recovery phrases remain in the browser. The server signs nothing on behalf of users except registry countersignatures, which use a dedicated key that cannot move user funds.
- **Ownership ledger:** ownership is recorded in the Frani Mint registry, not in a layer-one NFT token standard. Certificates make the registry auditable and tamper-evident, but they do not make it trustless infrastructure.
- **Payment confirmation:** the buyer's wallet sends UCT directly, and the browser reports each transfer reference. The registry verifies the buyer's settlement signature and updates ownership; it does not independently query the Unicity chain. Production financial use would add server-side chain verification and reconciliation.
- **Audit status:** the codebase has automated tests and a documented threat model but has not undergone a third-party security audit.

Read the full [security model](SECURITY.md) before adapting this codebase for mainnet value.

---

## License

MIT © 2026 CRYPTFRANI. Frani Mint is created and operated by CRYPTFRANI.
