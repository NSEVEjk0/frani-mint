# API reference

The Frani Mint API is a set of JSON route handlers under `/api`. Public reads require no credentials. Authenticated mutations require a valid session cookie and a matching `x-fm-csrf` header; public exceptions are listed below. All responses include `Cache-Control: no-store` unless noted.

## Authentication and conventions

### Session cookies

| Cookie | Attributes | Purpose |
| --- | --- | --- |
| `fm_session` | `HttpOnly`, `SameSite=Lax`, `Secure` in production, 30 days | Signed session token containing the account chain public key. |
| `fm_csrf` | readable by JavaScript, `SameSite=Lax`, 30 days | Double-submit CSRF token. |

Every authenticated mutating request must send `x-fm-csrf` with the value of `fm_csrf`; `/api/auth/challenge`, `/api/auth/verify`, `/api/auth/logout`, and `/api/verify` are public or pre-session endpoints and do not require the token. `/api/image` requires a signed-in session and the CSRF header. Browser requests additionally send an `Origin` header that must match the configured app origin or request host.

### Error format

```json
{
  "error": "A human-readable explanation of what went wrong.",
  "code": "MACHINE_CODE"
}
```

Common status codes and codes:

| Status | Code | Meaning |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR`, `BAD_REQUEST`, `INVALID_SIGNATURE`, `PROOF_MISMATCH`, `PROOF_AMOUNT`, `PROOF_RECIPIENT`, `PROOF_REFERENCE`, `PROOF_STATUS`, `PROOF_DUPLICATE`, `BID_TOO_LOW`, `BID_MEETS_BUYOUT` | Invalid input or malformed signed payload. |
| 401 | `UNAUTHENTICATED`, `SESSION_EXPIRED`, `INVALID_SIGNATURE`, `CHALLENGE_*` | Missing or invalid session, or failed challenge verification. |
| 403 | `FORBIDDEN`, `CSRF_FAILED`, `ORIGIN_MISMATCH` | Authenticated but not allowed, or security token mismatch. |
| 404 | `NOT_FOUND` | Resource does not exist. |
| 409 | `CONFLICT`, `LISTING_EXISTS`, `ORDER_IN_PROGRESS`, `OFFER_EXISTS`, `AUCTION_CLAIMED`, `OWNER_CHANGED`, `MISSING_AUTHORIZATION`, `PROOF_REUSED`, `BID_CONFLICT`, `ORDER_EXPIRED`, `ORDER_CANCELLED`, `ORDER_COMPLETED`, `ORDER_CONFLICT`, `LISTING_NOT_ACTIVE` | State conflict or concurrent claim. |
| 500 | `INTERNAL_ERROR` | Unexpected server failure. Logged server-side. |

### Monetary values

All whole-UCT fields accept decimal strings up to six decimal places (`"25"`, `"12.5"`, `"0.000001"`). Base-unit fields are unsigned integers representing 18-decimal smallest units (`"25000000000000000000"`). All calculations use integer arithmetic.

### Pagination

List routes accept `limit` and `offset`; each endpoint clamps `limit` to an explicit maximum (60 for activity/listings, 100 for works and collections). Responses return `{ items, total, limit, offset, hasMore }` where applicable.

---

## Auth

### `POST /api/auth/challenge`

Public. Creates a one-time sign-in challenge.

Request:

```json
{
  "chainPubkey": "03…64 hex…",
  "directAddress": "DIRECT://…76 hex…",
  "nametag": "optional"
}
```

Response `200`:

```json
{
  "nonce": "48 hex chars",
  "message": "Frani Mint requests a signature to sign in.\n\nOrigin: …",
  "issuedAt": "2026-12-27T09:00:00.000Z",
  "expiresAt": "2026-12-27T09:05:00.000Z"
}
```

Errors: `400 INVALID_PUBKEY`, `400 INVALID_ADDRESS`, `400 VALIDATION_ERROR`.

The DIRECT address must pass format and four-byte checksum validation.

### `POST /api/auth/verify`

Public. Verifies the signed challenge, consumes it, upserts the account, and sets cookies.

Request:

```json
{
  "message": "<exact challenge message>",
  "signature": "<130-char hex v+r+s>",
  "chainPubkey": "03…",
  "directAddress": "DIRECT://…",
  "nametag": "optional"
}
```

Response `200`:

```json
{
  "account": { "…AccountPublic" : "…" },
  "csrfToken": "…"
}
```

Also sets `fm_session` and `fm_csrf`. Errors: `401 CHALLENGE_NOT_FOUND`, `CHALLENGE_USED`, `CHALLENGE_EXPIRED`, `CHALLENGE_MISMATCH`, `INVALID_SIGNATURE`; `400 VALIDATION_ERROR`.

### `GET /api/auth/session`

Returns the current account or `null`, and re-issues the CSRF cookie if it is missing.

```json
{ "account": { "…" } | null, "csrfToken": "…" | null }
```

### `POST /api/auth/logout`

Clears both cookies. Does not require CSRF. Response: `{ "ok": true }`.

---

## Accounts

### `GET /api/accounts/me`

Requires session. Returns `{ "account": AccountPublic }`.

### `PATCH /api/accounts/me`

Requires session + CSRF. Updates profile.

Request:

```json
{
  "displayName": "Avery Quinn",
  "handle": "avery-quinn",
  "bio": "…≤280 chars…",
  "avatarMediaId": "64-hex or null (omit to keep)",
  "bannerMediaId": "64-hex or null (omit to keep)",
  "website": "https://… or null",
  "xHandle": "handle or null"
}
```

Response: `{ "account": AccountPublic }`. Marks the account onboarded. Errors: `409 HANDLE_TAKEN`, `400 HANDLE_UNAVAILABLE`, `400 VALIDATION_ERROR`.

### `GET /api/accounts/[handle]`

Public. Returns the full profile, statistics, collections, and whether the viewer follows the creator.

```json
{
  "profile": {
    "chainPubkey": "…",
    "directAddress": "DIRECT://…",
    "handle": "…",
    "displayName": "…",
    "bio": "…",
    "avatarUrl": "/api/media/…",
    "bannerUrl": null,
    "website": "…",
    "xHandle": null,
    "verified": true,
    "onboarded": true,
    "createdAt": "…",
    "stats": { "created": 2, "collected": 1, "listed": 0, "sales": 1, "volume": "25", "followers": 0, "following": 0 },
    "isFollowing": false,
    "isSelf": false,
    "collections": [ "…CollectionCard…" ]
  }
}
```

### `POST /api/accounts/[handle]/follow`

Requires session + CSRF. Toggles follow and returns `{ "following": true|false, "followers": 3 }`. Creates a notification on follow. Errors: `400 SELF_FOLLOW`, `404 NOT_FOUND`.

---

## Media

### `POST /api/media`

Requires session + CSRF. Uploads a compressed image.

Request:

```json
{
  "dataUrl": "data:image/webp;base64,…",
  "width": 1400,
  "height": 1400,
  "blurDataUrl": "data:image/jpeg;base64,…"
}
```

Allowed MIME types: `image/jpeg`, `image/png`, `image/webp`; bytes must match the declared type. Max decoded size 3 MB. Deduplicated by SHA-256.

Response `201`:

```json
{
  "id": "64-hex sha256",
  "url": "/api/media/<id>",
  "mime": "image/webp",
  "size": 184320,
  "width": 1400,
  "height": 1400,
  "blurDataUrl": "…"
}
```

### `GET /api/media/[id]`

Public. Returns the binary image with `Content-Type`, `ETag`, `Cache-Control: public, max-age=31536000, immutable`, `X-Content-Type-Options: nosniff`, and `Content-Security-Policy: default-src 'none'; sandbox`. Returns plain 404 for unknown or malformed IDs.

---

## Collections

### `GET /api/collections`

Public. Query: `q`, `category`, `creator` (public key), `sort` (`volume` | `items` | `floor` | `new`), `limit`.

Query `limit` is clamped to 60–100. Response: `{ "collections": CollectionCard[] }` where each card includes `stats: { items, owners, listed, floorPrice, volume, bestOffer, royaltyBps }`.

### `POST /api/collections`

Requires session + CSRF. Creates a collection.

```json
{
  "name": "Quiet Machines",
  "description": "…≤1000 chars…",
  "category": "Generative",
  "royaltyBps": 750,
  "avatarMediaId": "optional 64-hex",
  "coverMediaId": "optional 64-hex",
  "website": "optional https URL",
  "xHandle": "optional handle"
}
```

`category` must be one of: `Art`, `Generative`, `Photography`, `Illustration`, `Music`, `Moving Image`, `Collectibles`, `Experimental`. `royaltyBps` is `0–1500`. Slugs are generated from the name and made unique. Response `201`: `{ "collection": CollectionCard }`.

### `GET /api/collections/[slug]`

Public. Returns `{ "collection": CollectionDetail }`, including aggregated trait facets and `isFollowingCreator`.

### `PATCH /api/collections/[slug]`

Requires session + CSRF; only the collection creator. Accepts any subset of the create fields. Omitted media IDs leave the existing image unchanged; `null` clears. Response: `{ "collection": CollectionCard }`.

---

## Works (NFTs)

### `GET /api/nfts`

Public. Returns paginated `NftCardData`.

Query parameters:

| Parameter | Meaning |
| --- | --- |
| `q` | Search title, description, collection, creator handle/name, owner handle/name. |
| `collection` | Collection slug. |
| `creator` / `owner` | Public key. |
| `sale` | `fixed` or `auction`. |
| `listed=1` / `unlisted=1` / `sold=1` | Listing or prior-sale filters. |
| `media` | `image`, `generative`, `ai`, `video`, `audio`. |
| `min` / `max` | Price bounds in whole UCT. |
| `featured=1` | Only featured works. |
| `trait` (repeatable) | `TraitType:Value`. Multiple values for the same type are OR; different types are AND. |
| `id` / `ids` (repeatable or comma-separated) | Restrict to IDs (used by saved works). |
| `sort` | `newest`, `oldest`, `price_asc`, `price_desc`, `ending_soon`, `recently_sold`, `featured`. |
| `limit`, `offset` | Pagination (max 100). |
| `includeReserved=1` | Include `pending_payment` listings (used by studio views). |

Response: `{ items: NftCardData[], total, limit, offset, hasMore }`.

When authenticated, `isFavorite` reflects the viewer's saved works.

### `POST /api/nfts/prepare`

Requires session + CSRF. Validates a mint and creates a signable draft.

```json
{
  "collectionId": "col_…",
  "name": "Lumen Index No. 1",
  "description": "…≤2000 chars…",
  "editionSize": 2,
  "mediaType": "generative",
  "mediaId": null,
  "animationUrl": null,
  "posterMediaId": null,
  "artSeed": 1098210247,
  "artStyle": "aperture",
  "artPalette": "champagne",
  "traits": [{ "traitType": "Theme", "value": "Attention" }],
  "royaltyBps": 750
}
```

Rules:

- `collectionId` must belong to the authenticated creator.
- `image` and `ai` require `mediaId`.
- `generative` requires `artSeed`, `artStyle`, and `artPalette`.
- `video` and `audio` require `animationUrl` (`http`/`https`).
- At most 12 traits; trait names must be unique (case-insensitive).
- `royaltyBps` is optional and defaults to the collection value (`0–1500`).

Response `201`:

```json
{
  "draftId": "drf_…",
  "message": "Frani Mint creation authorization v1\n…",
  "expiresAt": "…",
  "mediaHash": "…",
  "metadataHash": "…",
  "collection": { "id": "col_…", "slug": "…", "name": "…" }
}
```

Drafts expire after 15 minutes.

### `POST /api/nfts`

Requires session + CSRF. Mints from a signed draft.

```json
{ "draftId": "drf_…", "signature": "<130-char hex>" }
```

Response `201`:

```json
{
  "nfts": [ "…NftCardData for every copy…" ],
  "collectionSlug": "quiet-machines",
  "draftId": "drf_…"
}
```

Replaying a completed draft returns the stored result. Errors: `400 MINT_DRAFT_EXPIRED`, `INVALID_SIGNATURE`, `403 FORBIDDEN`.

### `GET /api/nfts/[id]`

Public. Returns `{ "nft": NftDetail }`: card data, collection card, creator and owner accounts, bids, offers (pending and accepted), listing history, activity, transfers, related works, and certificate availability.

### `POST /api/nfts/[id]/favorite`

Requires session + CSRF. Toggles a favourite. Response: `{ "favorited": boolean, "count": number }`.

### `GET /api/nfts/[id]/certificate`

Public. Returns the signed certificate JSON. Add `?download=1` for `Content-Disposition: attachment`. See [PROVENANCE.md](PROVENANCE.md).

---

## Listings and auctions

### `POST /api/listings/prepare`

Requires session + CSRF. Creates a signable listing draft for a work the caller owns and that has no active listing or order.

```json
{
  "nftId": "nft_…",
  "saleType": "fixed",
  "price": "25",
  "durationHours": 168,
  "reservePrice": null,
  "buyoutPrice": null,
  "minIncrement": null
}
```

- Fixed listings: `durationHours` `0` means until sold; otherwise hours up to 720.
- Auctions: `durationHours` between 1 and 336; `reservePrice ≥ price`; `buyoutPrice ≥ reserve ?? price`; increment defaults to 5% of start, minimum 0.01 UCT.
- `reservePrice`, `buyoutPrice`, and `minIncrement` are rejected for fixed listings.

Response `201`:

```json
{
  "draftId": "lsd_…",
  "listingId": "lst_…",
  "message": "Frani Mint listing authorization v1\n…",
  "listedAt": "…",
  "expiresAt": "…" | null,
  "saleType": "fixed",
  "price": "25",
  "reservePrice": null,
  "buyoutPrice": null,
  "minIncrement": null
}
```

### `POST /api/listings`

Requires session + CSRF. Publishes a signed draft.

```json
{ "draftId": "lsd_…", "signature": "<130-char hex>" }
```

Response `201`: `{ "listing": ListingPublic, "nft": NftCardData }`. Public listing projections expose `hasReserve` rather than the reserve amount; the signed draft returned by prepare is visible only to the seller. Errors: `409 LISTING_EXISTS`, `ORDER_IN_PROGRESS`, `400 INVALID_SIGNATURE`, `LISTING_DRAFT_EXPIRED`.

### `GET /api/listings`

Public. Lists active listing cards with pagination. Query: `sale=fixed|auction`, `q`, `limit`, `offset`.

### `GET /api/listings/[id]`

Public. Returns `{ listing, nft, bids }` and runs time-based maintenance first. Auction listings expose `hasReserve` and `reserveMet`, never the private reserve amount itself.

### `PATCH /api/listings/[id]`

Requires session + CSRF; seller only. Body: `{ "action": "cancel" }`.

Cancels an active listing. Changing price is intentionally not supported in place because the listing terms are signed; cancel and create a new signed listing instead. Returning `update_price` yields `400 BAD_REQUEST` with that guidance.

Response: `{ "ok": true }`.

### `POST /api/listings/[id]/buy`

Requires session + CSRF. Starts a twenty-minute checkout for an active fixed-price listing.

Response `201`: `{ "order": OrderPublic }`. Errors: `409 LISTING_NOT_ACTIVE`, `LISTING_EXPIRED`, `LISTING_CLAIMED`, `ORDER_IN_PROGRESS`; `400 OWN_ITEM`.

### `POST /api/listings/[id]/buyout`

Requires session + CSRF. Starts a twenty-minute checkout at an auction's buyout price and ends the auction. Response `201`: `{ "order": OrderPublic }`. Errors: `400 NO_BUYOUT`, `400 OWN_ITEM`, `409 AUCTION_NOT_ACTIVE`, `AUCTION_ENDED`, `AUCTION_CLAIMED`.

### `GET /api/listings/[id]/bids`

Public. Returns `{ "bids": BidPublic[] }`, newest first.

### `POST /api/listings/[id]/bids`

Requires session + CSRF. Places a signed bid.

```json
{
  "amount": "12",
  "signature": "<signature over buildBidMessage>"
}
```

Signature message:

```text
Frani Mint auction bid v1
Listing: <listingId>
Bidder: <chainPubkey>
Amount: <amount> UCT
A winning bid authorizes the settlement of this auction at or above the reserve price.
```

Response `201`: `{ "listing": ListingPublic, "nft": NftCardData }`.

Errors: `409 AUCTION_NOT_ACTIVE`, `AUCTION_ENDED`, `BID_CONFLICT` (another bid or state change landed first); `400 OWN_ITEM`, `INVALID_SIGNATURE`, `BID_TOO_LOW`, `BID_MEETS_BUYOUT`.

---

## Offers

### `GET /api/offers`

Requires session. Returns `{ "received": OfferWithNft[], "sent": OfferWithNft[] }`, newest first, capped at 80 entries per direction. Offers include their NFT card for display.

### `POST /api/offers`

Requires session + CSRF.

```json
{
  "nftId": "nft_…",
  "price": "18",
  "expiresInHours": 72,
  "message": "Optional note up to 280 characters."
}
```

`expiresInHours` must be `24`, `72`, or `168`. One pending offer per bidder per work.

Response `201`: `{ "offer": OfferPublic }`. Creates a notification for the owner. Errors: `400 OWN_ITEM`, `409 OFFER_EXISTS`.

### `PATCH /api/offers/[id]`

Requires session + CSRF.

```json
{ "action": "accept" | "reject" | "withdraw", "signature": "<required for accept>" }
```

- `accept`: owner only. Signature covers:

  ```text
  Frani Mint offer acceptance v1
  Offer: <offerId>
  Asset: <nftId>
  Seller: <sellerPubkey>
  Price: <price> UCT
  Accepting this offer authorizes a transfer of the asset to the bidder once payment settles.
  ```

  Creates a 24-hour order, reserves an active listing if present, notifies the bidder, and returns `{ offer, order }`.
- `reject`: owner only. Notifies the bidder. Returns `{ offer }`.
- `withdraw`: bidder only. Returns `{ offer }`.

Errors: `403 FORBIDDEN`, `409 OFFER_NOT_PENDING`, `OFFER_EXPIRED`, `ITEM_UNAVAILABLE`, `ORDER_IN_PROGRESS`, `LISTING_CHANGED`, `400 INVALID_SIGNATURE`. A concurrent withdrawal, decline, or expiry is detected before acceptance is recorded; the attempted order and listing reservation are unwound.

---

## Orders and checkout

### `GET /api/orders/[id]`

Requires session; only buyer or seller. Runs maintenance, then returns `{ "order": OrderPublic }` with legs, payment deadline, status, role, and the NFT card. Errors: `403 FORBIDDEN`, `404 NOT_FOUND`.

### `POST /api/orders/[id]/confirm`

Requires session + CSRF; buyer only.

```json
{
  "legs": [
    {
      "role": "seller",
      "amountBase": "25000000000000000000",
      "recipientAddress": "DIRECT://…",
      "transferId": "…",
      "status": "delivered"
    }
  ],
  "signature": "<130-char hex over buildOrderSettlementMessage>"
}
```

Settlement message:

```text
Frani Mint payment settlement v1
Order: <orderId>
Asset: <nftId>
Price Base Units: <priceBase>
Payment Legs: <role>:<amountBase>:<recipientAddress>:<transferId>:<status>|<...>
This signature confirms that the buyer submitted the listed UCT transfers for this order.
```

Proof statuses must be wallet outcomes (`completed`, `delivered`, or `confirmed`) or the SDK’s `pending_confirmation` state for a certified-but-unconfirmed transfer. Pending confirmation is recorded without retrying so a buyer is never double-charged. Each transfer reference is recorded in `fm_payment_proofs` and cannot be reused across legs or orders. Response `200`: `{ "order": OrderPublic }` with `status: "completed"`.

Errors: `400 PROOF_MISMATCH`, `PROOF_AMOUNT`, `PROOF_RECIPIENT`, `PROOF_REFERENCE`, `PROOF_STATUS`, `PROOF_DUPLICATE`, `INVALID_SIGNATURE`; `409 ORDER_NOT_OPEN`, `ORDER_EXPIRED`, `ORDER_CANCELLED`, `ORDER_COMPLETED`, `ORDER_CONFLICT`, `PROOF_REUSED`, `OWNER_CHANGED`, `MISSING_AUTHORIZATION`.

### `POST /api/orders/[id]/cancel`

Requires session + CSRF; buyer only. Cancels an `awaiting_payment` order and releases the listing or offer. Response `200`: `{ "order": OrderPublic }`. Only meaningful before proofs are sent; the UI hides it once a transfer has been submitted.

---

## Studio, activity, notifications, stats

### `GET /api/studio`

Requires session. Returns `{ "studio": StudioData }` with account, dashboard statistics, owned works, listings (with linked order where relevant), received and sent offers, orders, collections, personal activity, favourites, and notifications.

### `GET /api/activity`

Public. Query: repeated `type` filters, `actor` public key, `nft`, `collection`, `limit` (max 60), `offset`.

Response: `{ items: ActivityItem[], total, limit, offset, hasMore }`.

### `GET /api/notifications`

Requires session. Returns `{ notifications: NotificationItem[], unread: number }`, newest first (max 50).

### `PATCH /api/notifications`

Requires session + CSRF. Request body `{ "id": "ntf_…" }` marks one notification read; an empty body marks all read. Response: `{ "ok": true }`.

### `GET /api/stats`

Public. Returns `{ "stats": PlatformStats }` including counts, 7-day and 30-day volume, 14-day volume series, floor, and live listings/auctions.

### `GET /api/home`

Public. Aggregates home page data: stats, featured works, live auctions, top collections, creators, recent activity, and recent works.

### `GET /api/search`

Public. Query `q` (max 80). Returns `{ nfts: NftCardData[], collections: CollectionCard[], accounts: AccountLite[] }`.

---

## Verification and infrastructure

### `POST /api/verify`

Public. Verifies a certificate object or the current certificate for an asset. Does not require CSRF because it is read-only.

```json
{ "nftId": "nft_…" }
```

or

```json
{ "certificate": { "version": "franimint-cert/1", "…": "…" } }
```

Response: `VerifyResult`:

```json
{
  "valid": true,
  "registryValid": true,
  "creatorSignatureValid": true,
  "hashesValid": true,
  "current": true,
  "errors": [],
  "certificate": { "…": "…" },
  "subject": { "…": "…" }
}
```

`valid` indicates cryptographic and structural integrity. `current` indicates that the certificate's owner and metadata digest match the live registry; an authentic historical certificate can be `valid: true, current: false`.

### `GET /api/registry`

Public. Returns registry metadata:

```json
{
  "name": "Frani Mint Registry",
  "publicKey": "03…",
  "network": "testnet2",
  "version": "1.0",
  "certificateVersion": "franimint-cert/1"
}
```

### `GET /api/agent`

Public. Returns the machine-readable agent discovery manifest (`franimint-agent/1`): schema version, network and UCT coin details, registry public key and endpoint, capability list, public endpoint map, wallet-signed workflows, certificate format, offline verifier command, agent asset classes, and canonical discovery links. Agents should fetch this manifest at session start instead of hard-coding endpoint metadata.

### `GET /llms.txt`

Public, static plain-text discovery document for language models and crawlers. Summarizes the product, canonical links, network details, certificate verification, agent-native asset classes, and current limitations.

### `GET /api/health`

Public. Checks database connectivity and registry key availability.

```json
{
  "status": "ok",
  "service": "frani-mint",
  "network": "testnet2",
  "database": true,
  "registry": { "ok": true, "publicKey": "03…" },
  "latencyMs": 42,
  "time": "…"
}
```

### `POST /api/image`

Authenticated image generation through OpenRouter using `openai/gpt-image-2` at low quality, square 1:1, WebP output. Requires a signed-in wallet session. Request: `{ "prompt": "..." }` up to 1,000 characters. Response: `{ "image": "data:image/webp;base64,...", "model": "openai/gpt-image-2", "quality": "low", "costUsd": 0.006 }`.

The route applies hourly caps of 25 generations per account and 60 per IP address, logs the model and cost to `fm_image_generations`, and returns clear errors for missing configuration (`503`), exhausted OpenRouter credit (`503`), moderation rejections (`400`), rate limits (`429`), and upstream timeouts (`504`). `OPENROUTER_API_KEY` must be set on the server; it is never exposed to the browser. `OPENROUTER_IMAGE_QUALITY` may be set to `auto` instead of the default `low`.

### `GET /api/og`

Edge-rendered Open Graph image. Query: `kind`, `title`, `subtitle`, `meta`. Returns a 1200×630 PNG with the Frani Mint identity, title, and metadata. Used by page metadata and share previews.

---

## Outbound messages signed by wallets

| Action | Message | Signer |
| --- | --- | --- |
| Sign-in | `buildAuthMessage` (origin, network, address, key, nonce, issued/expiry) | Account key |
| Mint | `buildMintMessage` (draft, creator, collection, title, edition size, media hash, metadata hash, created at) | Creator |
| Listing | `buildListingMessage` (listing, asset, seller, sale type, price, reserve, buyout, increment, dates) | Seller |
| Bid | `buildBidMessage` (listing, bidder, amount) | Bidder |
| Offer acceptance | `buildOfferAcceptMessage` (offer, asset, seller, price) | Seller |
| Settlement | `buildOrderSettlementMessage` (order, asset, price base units, every proof leg) | Buyer |

Builders live in `src/lib/shared/messages.ts`, so browser and server always produce identical text.
