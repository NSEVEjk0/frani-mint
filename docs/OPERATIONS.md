# Operations runbook

This runbook covers the day-to-day operation of a Frani Mint deployment: health checks, routine maintenance, backups, key handling, and incident response.

## 1. Service map

| Component | Provider | Purpose | Failure impact |
| --- | --- | --- | --- |
| Web application | Vercel | Pages, API routes, Open Graph, media delivery | Site unavailable |
| Registry database | Turso (libSQL) | Accounts, catalogue, listings, orders, media, provenance | Reads fail; trades cannot complete |
| Wallet API / gateway | Unicity testnet2 | UCT balance, minting, transfers | Balance unknown; checkout and faucet unavailable |
| OpenRouter | Image generation API | Optional AI image generation | AI image option returns a clear error; other creation paths unaffected |
| Nostr relays | Unicity testnet2 defaults | Wallet identity and approvals for Sphere Connect | Sphere Connect unavailable; browser wallet path unaffected |

## 2. Health checks

```bash
curl -sf https://frani-mint.vercel.app/api/health | jq
```

Healthy response:

```json
{
  "status": "ok",
  "database": true,
  "registry": { "ok": true, "publicKey": "03…" },
  "latencyMs": 80
}
```

Interpretation:

- `database: false` or a 500: Turso credentials or network are failing. Check token expiry and database status.
- `registry.ok: false`: `REGISTRY_SIGNING_KEY` is missing or malformed. Mutations and certificates will fail; restore the variable immediately.
- High `latencyMs` (> 1500): inspect Turso region and Vercel function region; consider co-locating them.

Additional checks:

- `/api/registry` returns the expected public key.
- `/api/stats` returns counts consistent with the catalogue.
- Home, Explore, and a work page render.
- `/api/media/<known id>` returns `200` with immutable caching headers.

## 3. Routine operations

### Time-based transitions

Auctions close, orders expire, listings expire, and offers expire lazily whenever reads or trades occur. No cron job is required. If the deployment is completely idle, the first request after a gap performs the transitions.

To force settlement immediately (for example, after an incident), trigger a read of `/api/stats` or run a small script that calls `runMaintenance({ force: true })`.

### Database growth

- Images are content-addressed and deduplicated; repeated uploads of identical bytes share one row.
- `fm_activity` and `fm_notifications` grow with usage. Archive rows older than your retention window if needed; provenance (`fm_transfers`, `fm_nfts`) must not be pruned.
- `fm_auth_nonces` and draft tables are cleaned on new challenges and preparations.

### Monitoring recommended

- Uptime checks on `/` and `/api/health` every minute.
- Error-rate alert on 5xx responses and on `/api/orders/*/confirm` failures.
- Database storage threshold alerts.
- Balance of the official studio wallet if it is used for promotions or refunds.
- Daily count of `awaiting_payment` orders older than the deadline (should be zero after maintenance).

## 4. Backups and recovery

### Turso

Use Turso's point-in-time recovery or schedule `turso db dump` to object storage. Test restoration quarterly.

Minimum backup contents:

- The full libSQL database (all `fm_*` tables).
- `REGISTRY_SIGNING_KEY` and its public key, stored in a password manager separately from the database.
- `SEED_MNEMONIC` for the official studio, stored offline.
- Vercel environment configuration export.

### Recovery procedure

1. Create a new Turso database from the backup.
2. Update `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` in Vercel.
3. Confirm `/api/health` and `/api/registry` public key match.
4. Spot-check three works: detail page, certificate download, offline verification with the published key.
5. Check that `fm_auth_nonces` has no unexpectedly valid rows; sessions remain valid as long as `AUTH_SECRET` is unchanged.

If the registry key was lost but the database survived, generate a new key and deploy it. Existing certificates will fail the published-key check. Preserve the old public key in docs with a note that it is retired; do not silently replace the published key without communicating.

## 5. Key rotation

### Session secret (`AUTH_SECRET`)

Rotating `AUTH_SECRET` invalidates all sessions. Users will be prompted to sign a fresh challenge on their next action; no funds move and no data is lost. Procedure:

1. Generate a new secret.
2. Update the Vercel variable and trigger a redeploy.
3. Watch `/api/auth/verify` and `/api/auth/session` for elevated errors while clients re-authenticate.

### Registry key (`REGISTRY_SIGNING_KEY`)

1. Announce a rotation window and publish the new public key alongside the old one during transition.
2. Generate a new key, deploy it to production, and verify `/api/registry` returns the new public key.
3. Update README, docs, and any external references with the new key and a retirement note for the old key.
4. Explain in release notes that certificates issued before the rotation remain valid under the old key (embedded in each certificate) but will report a key mismatch against the current `/api/registry`.
5. Never rotate proactively without a backup of the old key; keeping the old public key documented preserves verifiability of historical certificates.

### Seed wallet (`SEED_MNEMONIC`)

The seed wallet is not used by runtime code. It can be imported into a standard Unicity wallet to manage the official studio and receive sale proceeds. The private key should be moved to hardware or offline storage and removed from runtime environments after seeding.

## 6. Incident response

### 6.1 Suspected registry key compromise

1. Rotate `REGISTRY_SIGNING_KEY` immediately and redeploy.
2. Publish a security notice with the old and new public keys and the time of rotation.
3. Review `fm_activity`, `fm_orders`, and `fm_transfers` for unauthorized writes in the preceding window.
4. If unauthorized ownership transfers occurred, freeze trading by disabling checkout routes (deploy a maintenance flag or roll back), reconcile from backups, and communicate affected works.
5. Preserve logs and database snapshots for forensics.

### 6.2 Turso outage or corruption

- If read-only: the site shows friendly error states; checkout and trade routes fail closed. Do not mint or accept offers manually.
- Restore from the most recent backup; reconcile orders created after the backup using browser-saved checkout proofs and wallet transaction history.
- Notify users if ownership records changed after the restore point.

### 6.3 Unicity wallet API outage

Symptoms: balances show `—`, faucet fails, checkout transfer fails with a network message. The registry remains available for browsing and certificates. No action is required beyond monitoring; advise users to retry when the network recovers. Do not treat unknown balances as zero.

### 6.4 Certificate verification failures

If `/verify` reports failures for all works:

1. Confirm `/api/registry` key equals the key in certificates.
2. Confirm `REGISTRY_SIGNING_KEY` matches that key and the deployment was not accidentally changed.
3. Confirm the schema and data were not altered by a migration.
4. If the key was changed unintentionally, restore the original key from the password manager; this immediately restores verification without changing data.

### 6.5 Abuse or malicious content

- Remove offending profiles, collections, or works with targeted SQL updates (set status or delete if no transfers exist). Prefer hiding over deleting works with transfers so certificates remain consistent.
- Revoke sessions by rotating `AUTH_SECRET` if credential compromise is suspected.
- Report illegal content through the appropriate channel and preserve evidence.

## 7. Release process

1. Work on a branch; run `npm run typecheck`, `npm test`, and `npm run build`.
2. Review changes to schema, signing, payment, and ownership logic with extra care.
3. Deploy a preview with an isolated database when changes touch schema or flows.
4. Run the post-deploy checklist in [DEPLOYMENT.md](DEPLOYMENT.md) on production.
5. Update `CHANGELOG.md` and tag the release.

## 8. Contacts and ownership

- **Operator:** CRYPTFRANI
- **Repository:** github.com/NSEVEjk0/frani-mint
- **Live deployment:** frani-mint.vercel.app
- **Registry public key:** `03a1303a5af93c09d43b5fec8d4cfaf10b5986c8f4312768c09d7591b5cf8f5da7`
- **Security reports:** GitHub private vulnerability reporting (see [SECURITY.md](../SECURITY.md))

Never share `AUTH_SECRET`, `REGISTRY_SIGNING_KEY`, `TURSO_AUTH_TOKEN`, or any recovery phrase in operational channels. Use a password manager for secrets and ticket references for incidents.
