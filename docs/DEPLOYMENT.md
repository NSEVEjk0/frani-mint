# Deployment guide

Frani Mint deploys as a standard Next.js 16 application on Vercel with a Turso (libSQL) registry. This guide covers provisioning, environment configuration, seeding, verification, custom domains, and rollback.

## 1. Prerequisites

- A Vercel account and CLI (`npm i -g vercel` or `npx vercel`)
- A Turso database and auth token
- Node.js 22 locally
- A Git repository (GitHub recommended)
- Optional: a custom domain

## 2. Create the Turso database

```bash
turso auth login
turso db create frani-mint
turso db show frani-mint --url
turso db tokens create frani-mint
```

Record the URL (`libsql://…`) and token. The schema is created automatically by the application and seed script; no manual migration is required.

The schema uses `fm_`-prefixed tables so the database can be shared with other applications safely. `RESET_FM=1 npm run seed` deletes only `fm_*` tables.

## 3. Generate application secrets

```bash
openssl rand -hex 32   # AUTH_SECRET
openssl rand -hex 32   # REGISTRY_SIGNING_KEY
```

Generate the registry key **once** and keep it stable. It creates the public key published at `/api/registry`; rotating it invalidates existing certificates' registry verification. Back up the key in your password manager.

For the official launch studio, generate a wallet recovery phrase (12 or 24 words) with a trusted wallet or the project tooling and store it offline. Set it as `SEED_MNEMONIC` only while seeding.

## 4. Configure environment variables

Set these in Vercel Project Settings → Environment Variables for Production (and Preview if desired):

| Name | Value |
| --- | --- |
| `TURSO_DATABASE_URL` | `libsql://…` |
| `TURSO_AUTH_TOKEN` | Turso token |
| `AUTH_SECRET` | 64 hex chars |
| `REGISTRY_SIGNING_KEY` | 64 hex chars |
| `NEXT_PUBLIC_APP_URL` | `https://frani-mint.vercel.app` or your custom origin |
| `PLATFORM_FEE_BPS` | `0` |
| `PLATFORM_FEE_ADDRESS` | leave unset while fee is 0 |
| `NEXT_PUBLIC_UNICITY_ORACLE_KEY` | optional; defaults to the public testnet2 key |
| `OPENROUTER_API_KEY` | required for AI image generation |
| `OPENROUTER_IMAGE_QUALITY` | optional; defaults to `low` |

With the Vercel CLI:

```bash
vercel link
vercel env add AUTH_SECRET production
vercel env add REGISTRY_SIGNING_KEY production
vercel env add NEXT_PUBLIC_APP_URL production
vercel env add PLATFORM_FEE_BPS production
# TURSO_DATABASE_URL and TURSO_AUTH_TOKEN may already exist from provisioning.
```

The CLI prompts for values or reads them from standard input. Never commit `.env.local`.

## 5. Build and test locally

```bash
npm ci
npm run typecheck
npm test
npm run build
```

For a local preview against production-like environment:

```bash
vercel env pull .env.local --environment=production
npm run build
npm run start
```

If `.env.local` already holds local values, pull into a separate file or edit carefully; `vercel env pull` overwrites the file.

## 6. Seed launch content

Seed against the same database and registry key that production will use:

```bash
# Ensure .env.local contains the production Turso credentials,
# REGISTRY_SIGNING_KEY, and SEED_MNEMONIC.
RESET_FM=1 npm run seed
```

The script:

1. Verifies the registry key and official wallet.
2. Creates the verified **Frani Mint** studio (`@frani-studio`).
3. Publishes three verified collections: `Meridian Studies`, `Aperture Portraits`, and `Signal & Stone`.
4. Mints sixteen signed master works across thirty-six tokens with custom and generated traits.
5. Creates nine fixed-price listings and two timed auctions.
6. Verifies every master certificate against the live registry.

`RESET_FM=1` is destructive to existing `fm_*` data. Do not run it after real users have started trading unless you intend to wipe the testnet registry.

## 7. Deploy to Vercel

```bash
vercel --prod
```

Or connect the GitHub repository in Vercel Project Settings and push to the production branch. The build runs `next build` with Turbopack and produces dynamic route handlers and server-rendered pages.

After deployment:

```bash
curl -s https://frani-mint.vercel.app/api/health
curl -s https://frani-mint.vercel.app/api/registry
```

Expected health response: `status: "ok"`, `database: true`, `registry.ok: true`, and a public key matching the one derived from your `REGISTRY_SIGNING_KEY`.

## 8. Post-deploy verification

1. **Home page:** featured work, live auctions, collections, and selected works load with seeded content.
2. **Registry:** `/api/registry` public key matches the seeding environment. Compare it with `/api/nfts/<id>/certificate` for a seeded work.
3. **Certificate verifier:** open `/verify?nft=<seeded id>` and confirm all four checks pass.
4. **Wallet flow:** in a throwaway browser profile, create a wallet, confirm the recovery phrase, finish onboarding, and confirm the balance reads zero or the faucet adds 100 test UCT.
5. **Trading flow:** start or accept a checkout, complete a real testnet UCT transfer, confirm ownership moves and the certificate shows two transfers.
6. **Open Graph:** request `/api/og?title=Test&subtitle=Preview` and confirm a 1200×630 PNG renders.
7. **Sitemap and robots:** `/sitemap.xml` includes collections and works; `/robots.txt` blocks private routes.

## 9. Custom domain

1. Add the domain in Vercel Project Settings → Domains.
2. Configure the DNS records Vercel provides.
3. Update `NEXT_PUBLIC_APP_URL` to the canonical `https://` origin, then redeploy so metadata, sign-in origins, sitemap, and Open Graph use it.
4. Update the DApp metadata URL in `src/lib/client/connect.ts` if you want Sphere Connect to display the new origin; it reads `NEXT_PUBLIC_APP_URL`.
5. Re-run the post-deploy checks.

Sign-in challenges embed the origin from the request. A domain change mid-session does not invalidate existing cookies, but new challenges will use the new origin.

## 10. Environment promotion and previews

- **Preview deployments:** give them their own `NEXT_PUBLIC_APP_URL` matching the preview URL, or sign-in origins will be emitted with the production URL. Preview environments should use a separate Turso database or be read-only against production; never point untrusted preview branches at the production registry.
- **Production only secrets:** `REGISTRY_SIGNING_KEY` should be scoped to Production. A preview using a different key would generate certificates that fail production verification.
- **Database branches:** Turso database branching is a convenient way to give previews isolated data.

## 11. Upgrades and rollbacks

- **Application rollback:** Vercel retains previous deployments. Promote a prior deployment from the dashboard or run `vercel rollback`.
- **Schema changes:** add idempotent `CREATE TABLE IF NOT EXISTS` / `ALTER TABLE` migrations in `src/lib/server/db.ts`. The schema bootstrap runs lazily on first query per process. Because production and previews may run different code concurrently, migrations must be backward-compatible.
- **Registry key rotation:** if the key must change, generate the new key, deploy with it, and announce that previous certificates verify under the old published key. The certificate embeds its signing key, so old certificates remain internally consistent but will report a key mismatch against `/api/registry`. There is no automatic re-signing of historical records.
- **Media format changes:** media IDs are content hashes and immutable; do not mutate stored bytes in place.

## 12. Production checklist

- [ ] Turso database created and backed up.
- [ ] Vercel production variables set for all required keys.
- [ ] `AUTH_SECRET` and `REGISTRY_SIGNING_KEY` generated with strong randomness and stored in a password manager.
- [ ] Seed wallet recovery phrase stored offline; `.secrets/` excluded from Git.
- [ ] `npm test`, `npm run typecheck`, `npm run build` pass on the deployed commit.
- [ ] Health, registry, certificate verification, wallet creation, faucet, listing, and real testnet checkout verified.
- [ ] Custom domain and `NEXT_PUBLIC_APP_URL` aligned if used.
- [ ] Preview environments isolated from the production registry.
- [ ] README, docs, terms, and privacy updated with the live URL and registry key.
