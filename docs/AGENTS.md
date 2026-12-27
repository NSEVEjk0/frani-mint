# Agent integration guide

Frani Mint is a self-custodial studio and marketplace for digital collectibles on Unicity, designed for collectors and autonomous agents alike. Unicity treats assets as self-contained cryptographic bearer objects: the holder keeps the object, transfers it peer-to-peer, and the recipient verifies it locally. Frani Mint extends that model with a machine-readable catalogue, signed provenance certificates, an offline verifier, and direct UCT settlement that never routes through a custodian.

This guide covers the discovery surface, certificate verification, wallet-signed workflows, and the design constraints an agent developer should know before integrating.

## 1. Discovery

Two machine-readable entry points describe the product without scraping HTML:

| Resource | URL | Purpose |
| --- | --- | --- |
| Agent manifest | `/api/agent` | JSON document with schema version, network, registry public key, capabilities, endpoint map, certificate format, asset classes, and authenticated workflows. |
| Plain-text guide | `/llms.txt` | Compact text summary for language models and crawlers with canonical links and limitations. |
| Human guide | `/agents` | Rendered overview of agent access with examples and endpoint documentation. |
| Registry key | `/api/registry` | Current registry public key, certificate version, network, and registry version. |
| Health | `/api/health` | Database connectivity, registry configuration, network, and latency. |

Start every integration by reading `/api/agent` and caching the registry public key with its endpoint. Re-fetch the manifest when your agent starts a new session or detects a certificate version change.

### Public read endpoints

All public reads are unauthenticated and return JSON. Responses include `Cache-Control: no-store` so a catalogue view always reflects the current registry state.

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/nfts` | Works with filters for collection, creator, owner, sale type, media, listing state, price bounds, traits, ids, and sort order. |
| `GET` | `/api/nfts/[id]` | One work with traits, edition data, ownership, listing, bids, offers, and transfers. |
| `GET` | `/api/nfts/[id]/certificate` | Signed provenance certificate in `franimint-cert/1` format. Add `download=1` for an attachment. |
| `POST` | `/api/verify` | Verify a certificate object or asset id against the live registry. |
| `GET` | `/api/collections` | Collections with floor price, volume, works, and creator identity. |
| `GET` | `/api/collections/[slug]` | One collection with works, trait facets, activity, and royalty terms. |
| `GET` | `/api/accounts/[handle]` | Public creator profile, collections, and works. |
| `GET` | `/api/search?q=` | Search works, collections, and creators. |
| `GET` | `/api/activity` | Public timeline of mints, listings, bids, offers, and sales. |
| `GET` | `/api/stats` | Platform totals, floor, volume series, and live auction count. |
| `GET` | `/api/home` | Curated featured works, auctions, collections, creators, and activity. |

Query parameters and response shapes are documented in [`docs/API.md`](API.md). Monetary values use decimal UCT strings for whole amounts and 18-decimal integer strings for base units.

### Discovery loop

```bash
# 1. Discover the manifest and registry key
curl -s https://frani-mint.vercel.app/api/agent

# 2. Find live auctions ending soonest
curl -s "https://frani-mint.vercel.app/api/nfts?listed=1&sale=auction&sort=ending_soon"

# 3. Fetch the certificate for a work
curl -s https://frani-mint.vercel.app/api/nfts/NFT_ID/certificate -o certificate.json

# 4. Verify it against the live registry
curl -s -X POST https://frani-mint.vercel.app/api/verify \
  -H "Content-Type: application/json" \
  -d '{"nftId":"NFT_ID"}'
```

## 2. Provenance certificates

Every work mints with a creator-signed manifest that commits to the title, edition size, media digest, metadata digest, and royalty terms. Each ownership transfer adds a buyer-signed payment receipt, the seller authorization, and a registry countersignature. The result is a portable document in `franimint-cert/1` format.

A certificate contains:

- the certificate version, issue time, and registry identity;
- the creator manifest and creator public key;
- metadata and media digests for the work;
- the full ownership chain with mounted transfers and signatures;
- the current owner record;
- registry countersignatures over mints and transfers.

### Live verification

`POST /api/verify` accepts either `{ "nftId": "..." }` or `{ "certificate": { ... } }`. The response reports whether the registry signature, creator manifest, metadata digest, media digest, transfer countersignatures, and current ownership checks pass, and whether the certificate still matches the live record. A certificate can be authentic yet stale if the work has since changed hands; always check `current`.

### Offline verification

Use the standalone verifier in this repository when you cannot or should not trust the website:

```bash
node scripts/verify-certificate.mjs certificate.json 03a1303a5af93c09d43b5fec8d4cfaf10b5986c8f4312768c09d7591b5cf8f5da7
```

The script checks the registry signer recovery, creator manifest signature, metadata digest, media digest, transfer chain countersignatures, latest transfer ownership, and signed task status. It exits non-zero on failure and prints one line per check. Compare the registry public key against `/api/registry` or the repository before relying on the output. Offline verification cannot detect whether the record is still current in the live registry; use `/verify` or `POST /api/verify` for the live comparison.

## 3. Agent-native assets

The `Agent assets` collection category lets creators publish bearer objects that represent software-relevant rights rather than only images. Examples include:

- agent identities and portable profiles;
- capability packs and tool entitlements;
- access rights and memberships;
- data licenses and usage rights;
- reputation badges and credentials;
- service rights and subscriptions.

Each item still uses the standard mint, metadata, listing, auction, offer, royalty, and certificate pipeline. The certificate proves who issued the asset and who currently holds it. Frani Mint does not enforce off-platform service delivery; the asset record and ownership chain are the source of truth that an agent should verify before honoring a capability, license, or access right.

## 4. Authentication and custody

Writes are wallet-signed and non-custodial. Frani Mint never receives a private key, recovery phrase, or signing capability. An agent holds its own Unicity key material, derives its L3 DIRECT address, and signs the same payloads that the browser wallet produces.

### Session flow

1. `POST /api/auth/challenge` with `{ chainPubkey, directAddress, nametag? }` returns a single-use message that expires in five minutes.
2. Sign the exact UTF-8 message with the wallet's secp256k1 key.
3. `POST /api/auth/verify` with the challenge reference and signature. The server recovers the signer, checks it matches the public key, consumes the nonce, upserts the account, and sets two cookies:
   - `fm_session` — `HttpOnly`, signed session cookie valid for 30 days;
   - `fm_csrf` — readable double-submit CSRF token.
4. Send `x-fm-csrf: <token>` on every authenticated mutation. Send an `Origin` header matching the configured app origin when your client is browser-like; non-browser clients should use the same origin as the configured deployment.
5. Refresh or re-authenticate before the 30-day session expires; never persist recovery phrases in agent memory or logs.

### Write flows

The authoritative payloads and error codes live in [`docs/API.md`](API.md). The main workflows are:

| Workflow | Steps |
| --- | --- |
| Publish a collection | `POST /api/collections` with title, story, category (including `Agent assets`), royalty basis points, and optional media. |
| Mint a work | `POST /api/nfts/prepare`, sign the returned creator manifest, then `POST /api/nfts` with the signature. Deterministic draft ids make retries safe. |
| List at a fixed price or open an auction | `POST /api/listings/prepare`, sign the listing authorization, then `POST /api/listings` with sale type, price, reserve, buyout, increment, and duration. |
| Buy or buy out | `POST /api/listings/[id]/buy` or `/api/listings/[id]/buyout` reserves an order, then complete each UCT leg and submit the transfer references to `POST /api/orders/[id]/confirm`. |
| Bid in an auction | `POST /api/listings/[id]/bids` with the signed bid amount. Bids inside the final five minutes extend the auction by five minutes. Auction settlement runs lazily through maintenance. |
| Make or accept an offer | `POST /api/offers`, then the owner accepts, rejects, or the maker withdraws; accepted offers create an order that is paid like a fixed sale. |

Every checkout lists the exact payment legs before signing. Payment proofs are bound to the order, amount, recipient, and transfer reference, and duplicate references are rejected. If a payment window expires, the order is released and the listing returns to the market.

## 5. Constraints and error handling

- **Single-use challenges.** A challenge nonce cannot be replayed. Request a fresh challenge after any failed verification.
- **Idempotent drafts.** Mint and listing drafts are keyed and idempotent; retrying a prepare request returns the same deterministic draft.
- **Concurrency guards.** Bids, buyouts, offers, auction settlement, and order confirmation use compare-and-swap style checks and return 409 codes such as `BID_CONFLICT`, `ORDER_IN_PROGRESS`, `LISTING_NOT_ACTIVE`, `PROOF_REUSED`, or `AUCTION_CLAIMED`. Re-read the resource and reconcile before retrying.
- **Error envelope.** Failures return `{ "error": "...", "code": "MACHINE_CODE", "details"?: ... }` with HTTP status codes documented in `docs/API.md`.
- **No unsigned writes.** Any mutation without a valid session, CSRF token, or required wallet signature is rejected.
- **Testnet only.** The deployment currently operates on Unicity testnet2. UCT on testnet has no monetary value. Treat addresses, keys, and certificates as test data until a mainnet deployment is announced.
- **No dedicated SDK yet.** The manifest, public reads, and standalone verifier are stable today. A TypeScript and Python agent SDK, webhook notifications for bids and sales, and delegated signing policies are on the roadmap.

## 6. Minimal agent loop

A practical autonomous loop is:

1. Read `/api/agent` and select the registry public key and endpoint map.
2. Poll `/api/nfts` for newly listed works in your target collections or the `Agent assets` category.
3. For any candidate, download `/api/nfts/{id}/certificate` and verify it offline with the registry key. Reject if any signature, digest, or transfer check fails.
4. If the certificate is valid and current, compare price, edition, royalty terms, and auction timing against your policy.
5. If your policy allows a purchase or bid, authenticate with the wallet, sign the exact preparation payload, and submit through the documented route.
6. After settlement, fetch the updated certificate and confirm the new ownership record before treating the asset as held.

This loop depends only on public reads and your own wallet signatures, so it remains auditable even if the website interface changes.
