# Architecture

Frani Mint is a Next.js 16 application that combines a server-rendered catalogue with a typed JSON API and a browser-side wallet layer. This document describes how the pieces fit together, how state moves through the system, and where trust boundaries sit.

## 1. System overview

```text
┌────────────────────────────────────────────────────────────────────────┐
│ Browser                                                                │
│                                                                        │
│  WalletProvider ── Sphere SDK (browser) ── Unicity wallet API / Nostr  │
│       │           Sphere Connect ── extension / Unicity browser        │
│       │                                                                │
│  Pages & components ── apiFetch() ── session cookie + CSRF header      │
│       │                                                                │
│  SWR caches / optimistic favourite state / checkout proof storage      │
└───────┼────────────────────────────────────────────────────────────────┘
        │ HTTPS
┌───────▼────────────────────────────────────────────────────────────────┐
│ Next.js route handlers (Node runtime)                                  │
│                                                                        │
│  auth ── challenges, signatures, HMAC session, CSRF                    │
│  accounts ── profiles, follows, statistics                             │
│  collections ── collections, trait facets, aggregate statistics        │
│  nfts ── mint drafts, editions, cards, details, certificates           │
│  listings ── fixed listings, auctions, bids, settlement                │
│  offers ── offers and acceptance                                       │
│  orders ── payment legs, confirmation, ownership transfer              │
│  certificates ── registry signatures, verification                     │
│  media ── validated, content-addressed image storage                   │
│  maintenance ── lazy expiry and auction settlement                     │
└───────┼────────────────────────────────────────────────────────────────┘
        │ libSQL over HTTPS (production)
┌───────▼────────────────────────────────────────────────────────────────┐
│ Turso (libSQL)                                                         │
│  fm_accounts, fm_collections, fm_nfts, fm_nft_traits, fm_transfers,    │
│  fm_listings, fm_bids, fm_offers, fm_orders, fm_activity,              │
│  fm_notifications, fm_follows, fm_favorites, fm_media, drafts, nonces  │
└────────────────────────────────────────────────────────────────────────┘
```

Server-rendered pages (home, explore, collections, work pages) call the server service modules directly and pass plain data to client components. Interactive pages (studio, create, checkout, verify, watchlist) call the JSON API. Both paths share the same services and validation.

## 2. Request lifecycle

### 2.1 Public reads

A public route such as `GET /asset/[id]` performs the following:

1. Calls `runMaintenance()` to settle auctions whose timer has elapsed and release expired checkouts or listings.
2. Reads the optional session cookie to identify a signed-in viewer.
3. Calls `getNftDetail(id, viewer)`.
4. Renders the work, collection, creator, owner, traits, offers, bids, transfer chain, and activity server-side.
5. Hydrates client components for trading, offers, sharing, and favourite state.

### 2.2 Authenticated mutations

Every authenticated mutating API route calls `requireMutationAccount(req)`; public sign-in, logout, verification, read, and AI proxy endpoints do not:

1. Verifies the `Origin` header matches the deployment when present.
2. Verifies the signed `fm_session` cookie and extracts the account public key.
3. Compares the `x-fm-csrf` header with the double-submit `fm_csrf` cookie.
4. Loads the account from `fm_accounts`.

Handlers validate bodies with Zod, call a service module, and return JSON with `Cache-Control: no-store`. Domain errors carry an HTTP status, machine code, and safe message. Unexpected errors are logged server-side and returned as a generic 500.

## 3. Authentication and sessions

Authentication proves control of a Unicity chain public key without sending any secret to the server.

```text
Browser                                  Server
  │ POST /api/auth/challenge               │
  │ { chainPubkey, directAddress }         │
  │ ─────────────────────────────────────▶ │ create nonce row (5 min TTL)
  │ ◀───────────────────────────────────── │ { nonce, message, expiresAt }
  │                                        │
  │ wallet signs message (secp256k1)       │
  │ POST /api/auth/verify                  │
  │ { message, signature, keys }           │
  │ ─────────────────────────────────────▶ │ recover pubkey; compare; consume nonce
  │                                        │ upsert account
  │ ◀───────────────────────────────────── │ Set-Cookie: fm_session (HttpOnly) + fm_csrf
```

Details:

- The challenge message is human-readable and includes origin, network, address, chain public key, nonce, issued time, and expiry.
- Nonces are stored in `fm_auth_nonces` and consumed atomically with an `UPDATE ... WHERE consumed_at IS NULL` guard, so a signature cannot be replayed.
- Signature recovery uses `recoverPubkeyFromSignature` from the Sphere SDK. The recovered compressed public key must equal the claimed chain public key.
- Session tokens are base64url payloads signed with HMAC-SHA256 using `AUTH_SECRET`. Payloads contain the account key, issued-at, and expiry (30 days).
- Cookies are `HttpOnly` for the session, `SameSite=Lax`, `Secure` in production, and scoped to `/`. The CSRF cookie is readable by JavaScript so `apiFetch` can echo it in a header.
- The server normalizes DIRECT addresses to canonical case (`DIRECT://` prefix with lowercase hex). It never lowercases the prefix, because `@unicitylabs/sphere-sdk` resolves addresses case-sensitively.
- The client signing challenge does not move funds or alter assets.

## 4. Wallet layer

### 4.1 Browser wallets

`src/lib/client/unicity.ts` manages local wallets:

- `createLocalWallet(password)` generates a BIP-39 mnemonic, derives the address locally as a cross-check, clears any stale Sphere storage, and initializes Sphere with `mnemonic` and `password`. The SDK encrypts the local wallet record.
- `importLocalWallet(mnemonic, password)` follows the same path with a supplied phrase.
- `unlockLocalWallet(password)` loads the encrypted record from IndexedDB through `Sphere.init({ password })`.
- `deriveDirectAddressFromPrivateKey` mirrors Unicity's L3 predicate construction: pre-hash the public key, encode the CBOR predicate reference, hash it, prefix two zero bytes, append a four-byte checksum, and format as `DIRECT://`. It matches the Sphere SDK output for the same key.
- Balance reads use `payments.assets(coinId)`. An empty array while the connection is not `connected` is treated as unknown rather than zero, because the wallet API can fail soft. Confirmed balance and pending (unconfirmed plus in-flight) balance are surfaced separately.
- Sends convert whole UCT to 18-decimal base units and call `payments.send`. `CERTIFICATION_UNCONFIRMED` is treated as sent-pending-confirmation and never retried blindly, preventing double payments.
- Testnet faucet calls `payments.mint(coinId, 100 × 10¹⁸)` and checks `result.success`.

The mnemonic and private key never leave the browser. Revealing the recovery phrase requires an unlocked local wallet and a confirmation step.

### 4.2 Sphere Connect

`src/lib/client/connect.ts` wraps the native Connect browser SDK. It requests identity, balance, token read, transfer, signing, testnet mint, and events permissions. Identity comes from the approved session; `sign_message` is used for sign-in and settlement receipts; `send` performs checkout legs; `mint` powers the testnet faucet. Sessions resume silently on reload when the wallet is available.

### 4.3 Provider state

`WalletProvider` coordinates wallet metadata (stored in `localStorage`), lock state, balance, authentication, and modal flows. A browser wallet starts locked after a reload and requires its password; a Sphere Connect session attempts a silent resume and otherwise offers reconnect. Creating or importing a wallet shows the recovery phrase once, requires confirmation, and only then allows the profile onboarding dialog to appear.

## 5. Data model

All Frani Mint tables are prefixed with `fm_` and live in the shared libSQL database. Timestamps are ISO-8601 UTC strings. User-entered prices and listing terms are canonical whole-UCT decimal strings with up to six decimal places; derived payment legs and wallet balances may carry up to eighteen decimal places, and every settlement leg stores an exact integer base-unit string.

### 5.1 Identity and access

| Table | Purpose |
| --- | --- |
| `fm_accounts` | One row per chain public key: canonical DIRECT address, unique handle, display name, bio, avatar, banner, links, verification, onboarding, timestamps. |
| `fm_auth_nonces` | One-time sign-in challenges with expiry and consumption timestamp. |
| `fm_follows` | Directed follower relationships. |
| `fm_favorites` | Saved works per account. |

### 5.2 Catalogue

| Table | Purpose |
| --- | --- |
| `fm_collections` | Creator-owned collections with slug, category, cover/mark URLs, royalty basis points, verification, links. |
| `fm_nfts` | Individual tokens: token ID, collection, creator/owner keys and addresses, name, description, edition number/size, media type and URLs, generative parameters, media hash, metadata hash, metadata JSON, royalty snapshot, traits JSON, mint timestamp, creator signature, manifest, feature flag, last sale. |
| `fm_nft_traits` | Normalized trait pairs `(nft_id, trait_type, value)` used for facets and filtering. |
| `fm_media` | Content-addressed binary media (`sha256` ID, MIME, dimensions, blur placeholder, bytes, uploader). |

### 5.3 Trading

| Table | Purpose |
| --- | --- |
| `fm_mint_drafts` | Short-lived signed creation requests; includes manifest, hashes, expiry, and idempotent result. |
| `fm_listing_drafts` | Short-lived signed listing requests; includes listing identifier, terms, and expiry. |
| `fm_listings` | Fixed listings and auctions with seller, terms, status, highest bid, bid count, reserve flag, signature, manifest, order link. |
| `fm_bids` | Signed auction bids with amounts and timestamps. |
| `fm_offers` | Offers on works with price, expiry, message, status, acceptance signature, and order link. |
| `fm_orders` | Checkouts with seller/buyer, source, reserved listing link, price, base units, royalty, computed payment legs, status, deadline, proofs, signatures, transaction reference. |
| `fm_payment_proofs` | Accepted wallet transfer references with a unique constraint per reference, preventing reuse across legs or orders. |
| `fm_transfers` | Append-only provenance chain with sender, recipient, price, order link, authorization signature, buyer signature, registry countersignature, and reference. |

### 5.4 Messaging and history

| Table | Purpose |
| --- | --- |
| `fm_activity` | Public activity feed: type, actor, asset, collection, optional listing/offer/order links, price, title, detail, metadata. |
| `fm_notifications` | Per-account notifications for offers, bids, outbids, sales, royalties, purchases, auction results, follows, and expiring orders. |

Indexes support active listing lookup, per-collector shelves, activity timelines, trait facets, card meta queries, and notifications.

## 6. Minting flow

Minting is a two-step prepare-and-sign protocol so the creator signs exactly what the registry writes.

1. `POST /api/nfts/prepare` validates that referenced media exists and that the creator owns the target collection, derives the media and metadata digests, builds a canonical master metadata object, and stores a 15-minute draft with a human-readable manifest message. Media is content-addressed and may be reused by any creator who knows its ID.
2. The client signs the manifest with the wallet.
3. `POST /api/nfts` verifies the creator signature, expands numbered editions, derives per-token metadata and hashes, inserts tokens, traits, mint transfers, and activity in a single batch, and marks the draft consumed with its result.

Idempotency: token IDs and activity IDs are derived from the draft ID and edition number, and the draft update is guarded by `consumed_at IS NULL`. A retried request after a successful commit returns the stored result instead of minting twice. A concurrent duplicate fails on the deterministic primary key or returns the stored result.

Edition behavior:

- A one-of-one uses the title directly; an edition copy appends `#n`.
- Generative copies derive seeds `baseSeed + (n − 1) × 7919`, re-derive formation/density/alignment/tempo traits, and hash their own media spec.
- Edition copies receive an `Edition` trait.
- All tokens carry the draft's creator signature and manifest; each mint transfer is countersigned by the registry.

## 7. Media pipeline

1. The browser validates the file type and 25 MB limit.
2. `processImage` decodes the image, scales it to at most 1600 px on the long edge, encodes WebP (falling back to JPEG), and builds a 20 px blur placeholder.
3. `POST /api/media` decodes the data URL, checks size (3 MB), sniffs JPEG/PNG/WebP magic bytes, computes SHA-256, deduplicates by hash, and stores the bytes in `fm_media`.
4. `GET /api/media/[id]` serves the content with an immutable one-year cache, `nosniff`, and a sandboxing content security policy. Uploaded media is authenticated at upload time but content-addressed and reusable: any creator who already knows a media ID can reference the same public bytes in a mint.

Video and audio are referenced by external URL rather than uploaded. The registry stores a digest of the URL as a media reference; the UI validates scheme and displays native controls. Generative work stores its style, palette, and seed; the renderer is deterministic and SSR-safe with rounded coordinates.

## 8. Listing and auction state machines

### 8.1 Fixed listing

```text
prepare → sign → active ──buyer starts checkout──▶ pending_payment ──confirm──▶ sold
                    │                                  │
                    ├─ seller cancels ──▶ cancelled   ├─ buyer cancels / 20 min expiry ──▶ active or expired
                    └─ expiry ──▶ expired              └─ listing expired during checkout ──▶ expired
```

- A partial unique index allows at most one `active` or `pending_payment` listing per work.
- Publishing a signed listing draft uses a conditional insert that fails if an active/pending listing or an open checkout appeared after the draft was prepared.
- Purchase creates an order, then conditionally moves the listing from `active` to `pending_payment`. If that update loses a race, the order is cancelled and the buyer receives a conflict.
- Cancelling a checkout restores an unexpired fixed listing to `active`; an expired fixed listing becomes `expired`. If a buyout or accepted offer had reserved an auction, the auction returns to `active` so maintenance can settle its highest bid or unsold state. Releasing an order atomically claims the order transition first, and only touches a listing still carrying that order id.

### 8.2 Auction

```text
active ──bid(s)──▶ active (highest bid, count, reserve flag, optional +5 min)
   │
   ├─ now ≥ expires_at and (no bid or below reserve) ──▶ ended_unsold
   └─ now ≥ expires_at and valid winning bid ──▶ pending_payment + order (24 h)
                                                     ├─ confirm ──▶ sold
                                                     └─ expiry ──▶ ended_unsold
```

- The minimum next bid is `highestBid + minIncrement`, or the start price when no bid exists.
- Bids at or above the buyout are rejected with guidance to use Buy Now.
- A bid is written with a compare-and-swap condition against the previous highest bid id and the active state, so concurrent bids cannot overwrite a higher one.
- A bid within five minutes of the close extends the closing time by five minutes from the previous end time, so the auction never closes less than five minutes after the last bid.
- Settlement runs lazily in `runMaintenance()` on reads and explicitly before transaction routes. The winning branch first claims the listing against the exact highest bid snapshot and expiry it evaluated, then creates the order and links it; a bid that lands first causes the claim to miss and the next pass resolves the newer state.
- Buyout creates a `buyout` order immediately and moves the listing to `pending_payment`. If the buyer cancels before payment and the original end time has not passed, the auction returns to `active` with its bid history intact.

### 8.3 Offers

```text
pending ──seller accepts (signed)──▶ accepted + order (24 h) ──buyer confirms──▶ completed
   ├─ seller declines ──▶ rejected
   ├─ bidder withdraws ──▶ withdrawn
   ├─ clock passes ──▶ expired
   └─ accepted checkout cancelled/expired ──▶ cancelled / expired
```

- A collector may hold only one pending offer per work.
- Accepting requires the current owner's signature over `offerId`, `nftId`, seller key, and price.
- If an active listing exists, acceptance moves it to `pending_payment`. On completion or failure the listing resolves through the shared order path.
- Completing a sale declines all remaining pending offers on the work.

## 9. Orders, payment legs, and settlement

### 9.1 Order creation

`createOrder()` snapshots the seller and creator accounts, the work's royalty basis points, and any configured platform fee. `buildPaymentSplit()` calculates legs in integer base units:

- **Same party (creator is seller):** one seller leg for `price − fee`.
- **Secondary sale:** seller leg `price − royalty − fee`, creator royalty leg `royalty`, optional platform fee leg.
- The sum of legs always equals the order total.

The order stores the legs as JSON. A partial unique index permits only one `awaiting_payment` order per work.

### 9.2 Checkout

The checkout page:

1. Loads the order. Only the buyer or seller may view it.
2. Displays every leg, recipient, total, and deadline.
3. For a buyer, sends each leg sequentially through the wallet. Each returned transfer reference is persisted to local storage before the next leg starts.
4. After all legs are submitted, signs a settlement message naming the order, asset, total base units, and each leg's role, amount, recipient, reference, and status.
5. Posts proofs and signature to `/api/orders/[id]/confirm`.

If a leg fails, completed legs remain saved, and a retry sends only the remaining legs. If confirmation fails after all sends, the page offers confirmation retry without resending. Cancelling is only offered before any proof has been saved.

### 9.3 Confirmation

`confirmOrder()` verifies:

- The caller is the buyer; the order is `awaiting_payment` and not past deadline.
- Proof count, roles, amounts, normalized recipient addresses, non-empty references, and accepted wallet statuses (`completed`, `delivered`, `confirmed`, or `pending_confirmation`) match the order legs. Duplicate references within an order or across orders are rejected by `fm_payment_proofs`.
- The settlement signature recovers the buyer's public key over the exact proof list.
- The work is still owned by the order's seller.
- The seller's authorization exists (listing signature, buyout listing signature, or offer acceptance signature).

In one transactional batch, guarded throughout by the order still being `awaiting_payment` with an unexpired deadline, it transfers the work to the buyer, marks the listing sold, completes or rejects related offers, inserts the countersigned transfer, records the payment proof references, and appends a sale activity entry. The order status changes to `completed` as the final guarded statement; if the guard matched no row, no ownership or provenance write takes effect and the caller receives a conflict. It then creates notifications for seller, buyer, and a distinct creator royalty recipient.

## 10. Provenance certificates

See [PROVENANCE.md](PROVENANCE.md) for the canonical formats and schema. At the architecture level:

- `buildCertificate(nftId)` assembles the current subject, metadata, creator manifest and signature, transfer chain, and registry identity.
- The registry signs `franimint-registry:v1\n<canonical unsigned certificate>` with the configured secp256k1 key. The unsigned object includes the registry name, public key, and version, but omits the signature field.
- `verifyCertificateObject()` validates the registry key against the current environment/public key, verifies the registry signature, verifies the creator manifest, recomputes the metadata hash, checks manifest digests against master metadata, and verifies each transfer's registry countersignature.
- `verifyCertificateAgainstRegistry()` additionally compares current owner and metadata hash with the live database and reports `current`.

## 11. Maintenance

`runMaintenance()` is throttled to one run every eight seconds in process and called from read APIs and explicitly (`force`) before trade routes. It performs, in order:

1. Expire unpaid orders past their deadline and release their listings or offers.
2. Expire fixed-price listings past their end time.
3. Settle due auctions into an order or `ended_unsold`.
4. Expire stale pending offers.

This design avoids cron infrastructure for correctness while keeping state fresh. A production deployment at larger scale should move these transitions to a scheduled worker and make every transition idempotent; the conditional updates are already written for that.

## 12. Caching and performance

- Catalogue pages are dynamically rendered (`force-dynamic`) because they reflect live listings and viewer state. Turso queries are indexed and batched with `Promise.all` where independent.
- Media is immutable and cached for a year at the CDN edge.
- Client pages (studio, notifications, saved works) use SWR with 30-second refresh while visible and revalidation on focus.
- Activity and checkout pages refresh on slow intervals; checkout resumes from saved proofs rather than polling aggressively.
- Generative artwork is pure SVG with no network or image dependencies.

## 13. Failure modes and guarantees

| Failure | Behaviour |
| --- | --- |
| Wallet API unreachable | Balance reports unknown (`—`), not zero; sending fails with a clear network message. |
| `payments.send` returns `CERTIFICATION_UNCONFIRMED` | Treated as pending confirmation and recorded; never retried automatically. |
| Checkout interrupted mid-legs | Saved proofs allow resumption; completed legs are not resent. |
| Two buyers start checkout simultaneously | Unique active order index plus conditional listing update; one receives a conflict. |
| Auction settled twice concurrently | Conditional update from `active`; the loser exits without creating a second order. |
| Duplicate mint request | Deterministic token IDs and consumed draft return the original result. |
| Registry key rotated | New certificates verify under the new key; old certificates report a registry key mismatch. |
| Session expired | API returns 401; studio and trade flows prompt a fresh wallet challenge without moving funds. |
| Database outage | Pages return friendly error states; mutations fail closed. |
| Malformed certificate | Verifier returns structured errors and `valid: false`. |

These guarantees are covered by unit and integration tests where practical; see `tests/`.
