# Roadmap

Frani Mint 1.0 delivers a complete Unicity-native collectibles studio and marketplace on testnet2. This roadmap records what is shipped, what comes next, and the principles that constrain future work.

## 1. Shipped in 1.0

### Identity and wallet

- Self-custodial browser wallets with password encryption and one-time recovery phrase backup.
- Sphere Connect for existing Unicity wallets, including signing, transfers, and testnet minting.
- Single-use signed challenges, HMAC sessions, CSRF protection, and origin checks.
- Correct L3 DIRECT address derivation matching the Sphere SDK.
- Testnet UCT faucet, accurate balance states, and non-retrying handling of uncertain sends.

### Catalogue and creation

- Collections with stories, categories, covers, marks, royalty terms, and public pages.
- Four-step creation wizard: collection, artwork, details, review and sign.
- Uploaded images with client compression, blur placeholders, and content-addressed storage.
- Deterministic generative studio with six series and six palettes; unique seeds and traits per edition.
- GPT Image 2 image generation through OpenRouter with wallet session requirements and hourly per-account and per-IP caps, plus externally hosted video/audio with posters.
- Numbered editions up to 50, custom traits, automatic generative traits, signed manifests, and countersigned mints.
- Collection trait facets, floor, volume, owners, listed counts, and activity.

### Trading

- Fixed-price listings with duration, cancellation, and lazy expiry.
- Timed auctions with reserve, buyout, minimum increment, anti-snipe extension, and automatic settlement.
- Offers with expiry, optional notes, seller accept/decline, and bidder withdrawal.
- Resumable checkout with explicit UCT payment legs, creator royalty splits, optional platform fee, settlement signatures, and proof verification.
- Studio dashboard for collection, listings, offers, orders, collections, and activity.
- Notifications for offers, bids, outbids, sales, royalties, auction results, follows, and expiries.
- Saved works for signed-in accounts and guests.

### Provenance and trust

- Creator-signed manifests and metadata digests.
- Registry countersignatures on every mint and ownership transfer.
- Downloadable `franimint-cert/1` certificates with embedded metadata and full transfer chain.
- Website verifier and standalone command-line verifier.
- Public registry key endpoint, health endpoint, and complete documentation.

### Agent access

- Machine-readable discovery manifest at `/api/agent` (`franimint-agent/1`) and plain-text guide at `/llms.txt`.
- Rendered `/agents` guide with quickstart, capabilities, endpoint map, and offline verification example.
- Agent-native `Agent assets` collection category for identities, capability packs, access rights, tool entitlements, data licenses, reputation badges, and service rights.
- Homepage agent section, announcement-bar and footer links, sitemap entry, and `docs/AGENTS.md`.

### Experience

- Sunlit cream gallery design system with warm paper surfaces, bronze and gold accents, watercolour aurora washes, and responsive layouts, accessibility, and reduced-motion support.
- Dynamic metadata, Open Graph images, sitemap, robots, and PWA manifest.
- Verified launch studio with three curated collections, sixteen works, and eleven listings.
- Automated test suite covering money, auth, minting, certificates, sales, offers, and auctions.

## 2. Next: production hardening

These items are priorities before any mainnet value or high public traffic.

1. **Independent payment verification.** Query the Unicity gateway or wallet API to verify the buyer's submitted transfers before transferring ownership. Reconcile partial or unconfirmed legs automatically and expose a manual review queue for mismatches.
2. **Threshold registry signing.** Move the registry key into a managed signer or multisig so no single environment variable can forge provenance. Publish a key rotation and retirement registry.
3. **Distributed rate limiting and quotas.** Edge limits on auth, media uploads, offers, and AI generation; per-account caps on pending offers, storage, and preparation calls.
4. **Moderation and reporting.** User reporting, operator takedown workflows that preserve certificate consistency, and a transparent policy for verified studios.
5. **Scheduled maintenance worker.** Move auction settlement, expiry, and notification dispatch to a cron/queue for deterministic behaviour at scale, while keeping the lazy path as a fallback.
6. **Observability.** Structured request logs, error tracking, metrics for order confirmation states, and alerting on stuck checkouts or failed registry signatures.
7. **Agent SDK and event feed.** Publish TypeScript and Python SDKs that wrap the challenge, manifest, listing, bid, and receipt signing flows, plus webhook notifications and a signed event feed so agents can react to new works, bids, and settlements without polling.

## 3. Product expansion

### Drops and timed releases

Collection-wide drops with mint phases, per-wallet limits, allowlists based on wallet activity, and a shared mint page. A drop can use fixed-price sales or a ranked auction.

### Creator tools

- Draft saving and scheduled publishing.
- Collection-level editing of royalty defaults with explicit snapshots on new works.
- Bulk minting and CSV trait import.
- Creator earnings dashboard with withdrawals history and royalty statements.
- Follow feed showing new releases from followed studios.

### Collector tools

- Portfolio valuation using floor prices and last sales.
- Collection completion badges and trait rarity exploration.
- Saved searches and alerts for new listings under a price.
- Public showcase pages for collectors.

### Trading depth

- Counter-offers on offers.
- Collection-level offers.
- Buy-now-with-offer bundles.
- Auction auto-extension configuration and reserve transparency options chosen by sellers.
- Second-chance offers to underbidders after a winner fails to pay.
- Gasless or sponsored transaction support if Unicity introduces native meta-transactions.

### Media and display

- Managed uploads for short video and audio with server transcoding and posters.
- 3D model previews (glTF/GLB) with a sandboxed viewer.
- IPFS pinning option for creators who want content-addressed external persistence.
- High-resolution downloads with provenance watermarking.

## 4. Unicity ecosystem integration

- **Native token standard:** if Unicity introduces a portable collectible token standard, map the registry to it while preserving certificate history and existing IDs.
- **Nametag resolution:** display primary Unicity nametags beside addresses and use them in Sphere Connect discovery.
- **Market module:** post signed collection drops and auctions to the Unicity Market bulletin board so agents and wallets outside Frani Mint can discover them.
- **Communications:** optional wallet DMs for offer conversations and auction reminders, respecting explicit user consent.
- **Identity bindings:** verify nametag ownership server-side and expose it on profiles.

## 5. Design and content

- Launch editorial essays and creator interviews alongside curated collections.
- Collections of curated external artists, onboarding workflow for guest curators.
- Localization for high-interest languages once copy stabilises.
- Additional generative series and color studies designed with contributing artists.
- Motion polish for collection transitions and lightbox viewing, all respecting reduced motion.

## 6. Explicit non-goals

- No custodial wallet, fiat on-ramp, or pooled customer funds.
- No fake activity, wash trading, or inflated statistics.
- No AI-generated artist personas presented as real people.
- No claim of an external audit, mainnet readiness, or financial return.
- No hidden fees; any future platform fee remains an explicit line item before payment.

## 7. How priorities are chosen

Work is ordered by the risk it removes and the certainty it adds. Payment verification and registry key custody come before growth features because they protect users. Creator and collector tools are chosen when they strengthen the record or the object rather than adding engagement mechanics. Anything that makes the provenance story harder to explain is rejected until it can be explained in plain language.
