import { APP_NAME, APP_TAGLINE, APP_URL, UCT_COIN_ID } from "@/lib/shared/constants";

export const dynamic = "force-static";

/**
 * Plain-text discovery document for language models and autonomous agents.
 * Mirrors the JSON manifest at /api/agent in a compact, readable form.
 */
export function GET() {
  const body = `# ${APP_NAME}

> ${APP_TAGLINE} Frani Mint is a self-custodial studio and marketplace for digital collectibles on Unicity, built for collectors and autonomous agents. Every work is a bearer object with permanent metadata, a creator-signed manifest, and a provenance certificate that anyone can verify offline.

## Agent access

- Agent manifest: ${APP_URL}/api/agent
- Agent guide: ${APP_URL}/agents
- API documentation: ${APP_URL}/docs
- Offline certificate verifier: ${APP_URL}/verify
- Registry public key: ${APP_URL}/api/registry
- Live catalogue: ${APP_URL}/api/nfts
- Collections: ${APP_URL}/api/collections
- Search: ${APP_URL}/api/search?q={query}
- Activity: ${APP_URL}/api/activity
- Platform statistics: ${APP_URL}/api/stats
- Health: ${APP_URL}/api/health

## Network and settlement

- Network: Unicity testnet2
- Settlement asset: UCT (18 decimals)
- Coin id: ${UCT_COIN_ID}
- Custody: self-custodial; Frani Mint never holds private keys.

## Provenance

- Certificate format: franimint-cert/1
- Certificates are served at ${APP_URL}/api/nfts/{id}/certificate
- Certificates can be verified against the live registry with POST ${APP_URL}/api/verify
- Offline verification: node scripts/verify-certificate.mjs certificate.json <registryPublicKey>

## Agent-native assets

Creators can publish work in the "Agent assets" collection category, including agent identities, capability packs, access rights, tool entitlements, data licenses, reputation badges, and service rights. Every listing, auction, offer, and sale settles directly in UCT and extends a countersigned ownership record.

## Limitations

Public reads require no authentication. Mutations require a Unicity wallet signature, a session cookie, and a CSRF header. A dedicated agent SDK is on the roadmap; until then, agents sign the documented challenge and receipt payloads directly.
`;
  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
