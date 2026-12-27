# Security model

Frani Mint handles creator identity, collectible ownership, and UCT settlement flows on Unicity testnet2. This document states the threat model, the controls in place, the trust boundaries that remain, and how to report an issue.

## 1. Scope and assumptions

- The service runs on Unicity **testnet2**. Testnet UCT has no monetary value.
- Users control their own Unicity keys. The server never receives a mnemonic, private key, or wallet password.
- The ownership ledger is a server-operated libSQL registry, not a layer-one token standard. Certificates make it auditable and tamper-evident, but the operator still controls writes.
- The registry signing key is held in deployment environment variables. It cannot move user funds; it countersigns mints and transfers for provenance.
- Third-party infrastructure (Vercel, Turso, Unicity wallet API/gateway, OpenRouter) is trusted for availability and for its own integrity. A full compromise of Turso or the deployment environment would allow registry tampering within the limits described below.

## 2. Assets to protect

| Asset | Impact if compromised |
| --- | --- |
| User mnemonic / private key | Complete loss of wallet funds and collectibles. |
| Wallet password | Decrypts the local browser wallet record. |
| Session signing secret (`AUTH_SECRET`) | Attacker could forge sessions for arbitrary accounts. |
| Registry signing key (`REGISTRY_SIGNING_KEY`) | Attacker could forge provenance certificates and countersignatures. Cannot move wallet funds. |
| Registry database | Ownership records, listings, offers, orders, and profiles could be altered. |
| Seed launch wallet (`SEED_MNEMONIC`) | Controls the official Frani Mint studio and its payout address. |
| User-generated media | Could host malicious content or exhaust storage if validation fails. |
| Creator/collector privacy | Public keys and public profile fields are intentionally public; checkout proofs are visible only to buyer and seller. |

## 3. Authentication and session controls

- **Wallet challenge:** sign-in issues a random 192-bit nonce bound to chain key, DIRECT address, origin, issue time, and expiry (five minutes). The message is stored server-side and must match byte-for-byte at verification.
- **Signature verification:** the server recovers the secp256k1 public key from the signature and requires exact equality with the claimed chain key. It does not trust a client-supplied identity.
- **Single-use nonces:** consumption uses an atomic `UPDATE ... WHERE consumed_at IS NULL`; the affected-row count determines success.
- **Address validation:** DIRECT addresses must be `DIRECT://` plus 76 hex characters, start with two zero bytes, and carry a valid four-byte SHA-256 checksum. Canonical casing is enforced; the prefix is never lowercased.
- **Sessions:** HMAC-SHA256 signed payload with issue and expiry timestamps (30 days), `HttpOnly`, `SameSite=Lax`, `Secure` in production, scoped to `/`. Signature comparison is timing-safe.
- **CSRF:** every authenticated mutation requires a double-submit `fm_csrf` cookie and matching `x-fm-csrf` header; public sign-in, logout, and verification endpoints do not accept session-authenticated state changes. The session cookie alone is insufficient for any trade or profile change.
- **Origin check:** browser-originated mutations verify the `Origin` header against the configured app URL and request host.
- **Authorization:** every ownership and role check is enforced server-side from the authenticated public key. UI gating is convenience only.
- **Identifiers:** body identifiers are validated with strict prefix and length rules (`nft_`, `col_`, `lst_`, `off_`, `ord_`, `drf_`, `lsd_`). Path parameters are always passed through parameterized queries; unknown or malformed path values return not-found responses.

## 4. Cryptographic controls

- **Wallet and registry signatures:** secp256k1 with low-S, Bitcoin-style message prefix, via the Sphere SDK. Signature length, recovery byte, and expected public key are validated.
- **Certificate hashing:** SHA-256 over canonical JSON with lexicographically sorted keys.
- **Media addressing:** content-addressed by SHA-256 of the bytes; the ID doubles as the media digest.
- **Session and CSRF randomness:** Node `crypto.randomBytes`; nonces are 24 bytes; CSRF tokens are 24 bytes base64url.
- **Secret generation:** 32-byte hex values (`openssl rand -hex 32`). Production fails closed when `AUTH_SECRET` or `REGISTRY_SIGNING_KEY` is absent.
- **Local wallet encryption:** browser wallets are encrypted by the Sphere SDK using the user's password. The plaintext mnemonic exists only while the wallet is unlocked and during the one-time backup display. Locking a wallet also signs the browser out of its server session; unlocking re-authenticates with a fresh challenge.

## 5. Transaction and payment safety

- **Exact leg verification:** settlement confirmation requires proofs that match the order's leg roles, base-unit amounts, and recipient addresses. Statuses must be in an allow-list; failed transfers are rejected.
- **Settlement signature:** the buyer signs the exact order ID, asset ID, price, and each leg's role, amount, recipient, reference, and status. Proofs cannot be swapped between orders.
- **Final statuses and unique references:** wallet outcomes (`completed`, `delivered`, `confirmed`, and the SDK’s indeterminate `pending_confirmation` state) are accepted; `pending_confirmation` is never retried automatically. Every transfer reference is stored in `fm_payment_proofs` with a unique constraint so one reference cannot settle multiple legs or orders.
- **No automatic retries of uncertain sends:** `CERTIFICATION_UNCONFIRMED` is recorded as pending confirmation and never retried automatically, preventing double payment.
- **Resumable checkout:** each submitted transfer reference is stored locally before the next leg begins. Retries send only missing legs. Confirmation retries do not resend funds.
- **Concurrency:** a partial unique index allows one active order per work, one active/pending listing per work, and one pending offer per bidder per work. Confirmation, release, bidding, and auction settlement use guarded compare-and-swap conditions; losing requests roll back cleanly or are unwound and return conflicts.
- **Seller authorization:** confirmation requires a signature covering the sale terms (listing authorization or offer acceptance). If the authorization is missing, the sale fails closed.
- **Ownership recheck:** confirmation verifies the seller still owns the work before transferring.
- **Price and arithmetic:** integer 18-decimal math; no floating point in settlement. Royalty and fee caps prevent over-allocation.
- **What is not independently verified:** the server trusts the buyer's submitted transfer references and signature. It does not query Unicity for each transaction. This is appropriate for testnet demonstration; mainnet value requires server-side transaction verification and reconciliation before ownership transfer.

## 6. Input validation and content safety

- **Schema validation:** every write uses Zod schemas with length, enum, range, URL-scheme, regex, and cross-field rules.
- **Media validation:** public uploads accept JPEG, PNG, or WebP only; declared MIME must match magic bytes; decoded size is capped at 3 MB; SVG is not accepted from public uploads. Responses set `Content-Type`, `X-Content-Type-Options: nosniff`, and `Content-Security-Policy: default-src 'none'; sandbox`, and are served from a separate immutable URL with no HTML interpretation.
- **Output encoding:** React escapes rendered content. No `dangerouslySetInnerHTML` is used for user content; the only such use is the static JSON-LD organization block.
- **External URLs:** website and animation links must be `http` or `https`; video/audio render in native media elements and are not embedded as HTML.
- **SQL:** all queries use parameter binding. Dynamic placeholders are generated from bounded arrays of identifiers or validated values.
- **ID formats:** route and body IDs must match tight prefixes and lengths (`nft_`, `col_`, `lst_`, `off_`, `ord_`, `drf_`, `lsd_`).
- **AI prompts:** bounded at 1,000 characters, sent to OpenRouter (GPT Image 2) only for signed-in wallet sessions, with provider safety filtering enabled and hourly per-account and per-IP generation caps. Users are warned not to include sensitive information.
- **Generative rendering:** output is deterministic SVG generated from numeric seeds and allow-listed styles/palettes; no user markup enters the SVG.

## 7. Secret and data handling

- Secrets live in environment variables (`.env.local` locally, Vercel Environment Variables in production). `.env*` is git-ignored except `.env.example`; `.secrets/` is ignored.
- The Unicity testnet2 oracle key is explicitly public and safe in the browser bundle. No other key is exposed through `NEXT_PUBLIC_*`.
- Recovery phrases are displayed only in memory, never logged or transmitted. The seed wallet recovery phrase is held offline by the operator in `.secrets/seed-wallet.json` (mode 0600) and as `SEED_MNEMONIC` for seeding only.
- Payment references are visible only to the order's buyer and seller through authenticated order reads. Public activity does not expose payment proof references.
- No third-party analytics or advertising scripts are loaded. Standard Vercel and Turso operational logs apply.

## 8. Rate limiting and abuse

Current controls are intentionally lightweight for a testnet launch: bounded payloads (3 MB media, 2,000-char descriptions, 12 traits, 60–100 item list caps), request timeouts on outbound calls, and per-account uniqueness rules. There is no distributed rate limiter on auth, uploads, or offers.

Recommended before any high-traffic or mainnet deployment:

- Edge rate limiting on `/api/auth/challenge`, `/api/auth/verify`, `/api/media`, `/api/offers`, `/api/image`, and `/api/nfts/prepare`.
- Per-account quotas for pending offers, active listings, and media storage.
- Moderation tooling for reported content and collection verification.
- A global circuit breaker for OpenRouter image generation and outbound wallet RPC calls.

## 9. Known limitations

Stated plainly so users and reviewers can evaluate the system honestly:

1. **Testnet only.** No real monetary value is at stake.
2. **Server-side ownership registry.** Not a layer-one NFT standard; operator can write the ledger. Registry countersignatures make unauthorized changes detectable to anyone holding a previously issued certificate, but they do not prevent them.
3. **Single registry key.** No multisig, threshold signing, or hardware module. Key rotation invalidates older certificates' registry check.
4. **Payment evidence is client-reported.** Transfer references and final statuses are supplied by the buyer's browser. The registry rejects duplicate references and non-final statuses, but it cannot prove that a reference corresponds to a real UCT transfer without querying Unicity. A malicious buyer could submit fabricated final references; the seller receives UCT directly in their wallet and can verify, but the registry would mark ownership transferred. Mainnet must verify transfers independently before ownership changes.
5. **No third-party audit.** The code and tests are open for review; no external security firm has audited this deployment.
6. **Browser wallet storage.** Local encryption depends on the user's password strength and device security. Anyone with access to an unlocked session or the recovery phrase controls the wallet.
7. **Lazy maintenance.** Expiry and auction settlement occur on read or trade requests, not via a dedicated scheduler. A dormant deployment performs transitions when next visited.
8. **External media.** Linked video or audio can disappear or be swapped by the host. The certificate records a hash of the URL, not the content.
9. **AI-generated imagery.** Outputs depend on a community network and may vary in quality or availability. Creators review images before minting.

## 10. Secure deployment checklist

- [ ] Generate fresh `AUTH_SECRET` and `REGISTRY_SIGNING_KEY` with `openssl rand -hex 32`.
- [ ] Set them only in Vercel Production (and Preview if used), never in the repository.
- [ ] Publish the registry public key at `/api/registry` and compare it in certificates.
- [ ] Use a dedicated Turso database and token with least privilege.
- [ ] Keep `SEED_MNEMONIC` offline after seeding; back up `.secrets/seed-wallet.json` securely.
- [ ] Confirm HTTPS and HSTS on the deployment domain.
- [ ] Restrict who can read Vercel environment variables and Turso credentials.
- [ ] Run `npm test`, `npm run typecheck`, and `npm run build` before deployment.
- [ ] Verify `/api/health`, `/api/registry`, a minted certificate at `/verify`, and a real testnet checkout in a staging wallet.
- [ ] Review [docs/OPERATIONS.md](docs/OPERATIONS.md) for incident and rotation procedures.

## 11. Reporting a security issue

Please report suspected vulnerabilities privately by opening a GitHub security advisory on [NSEVEjk0/frani-mint](https://github.com/NSEVEjk0/frani-mint/security/advisories/new) or by contacting the maintainer through the repository profile. Include the affected route or file, reproduction steps, and potential impact. Do not publicly disclose an exploitable issue until a fix is available. Do not include real recovery phrases or private keys in any report; use throwaway testnet wallets.

We aim to acknowledge reports within a few days and to publish a fix or mitigation as quickly as the severity warrants. This project does not currently operate a paid bug bounty.
