import { ok, route } from "@/lib/server/http";
import { CERTIFICATE_VERSION, registryInfo } from "@/lib/server/signing";
import {
  APP_DESCRIPTION,
  APP_NAME,
  APP_URL,
  UCT_COIN_ID,
  UCT_DECIMALS,
  UCT_SYMBOL,
  UNICITY_NETWORK,
} from "@/lib/shared/constants";

export const dynamic = "force-dynamic";

/**
 * Machine-readable discovery manifest for agents and automated clients.
 * Public reads are unauthenticated; writes remain wallet-signed and non-custodial.
 */
export const GET = route(async () => {
  let registry: ReturnType<typeof registryInfo> | null = null;
  try {
    registry = registryInfo();
  } catch {
    registry = null;
  }

  return ok({
    schema: "franimint-agent/1",
    name: APP_NAME,
    description:
      "Frani Mint is a self-custodial studio and marketplace for digital collectibles on Unicity. Every work is a bearer object with permanent metadata, a creator-signed manifest, and a provenance certificate that can be verified offline with the public registry key.",
    url: APP_URL,
    network: {
      name: `Unicity ${UNICITY_NETWORK}`,
      network: UNICITY_NETWORK,
      settlement: UCT_SYMBOL,
      coinId: UCT_COIN_ID,
      decimals: UCT_DECIMALS,
      explorer: null,
    },
    registry: {
      endpoint: `${APP_URL}/api/registry`,
      publicKey: registry?.publicKey ?? null,
      certificateVersion: registry?.certificateVersion ?? CERTIFICATE_VERSION,
      registryVersion: registry?.version ?? "1.0",
    },
    capabilities: [
      "discover",
      "search",
      "read-certificates",
      "verify-certificates",
      "offline-verification",
      "marketplace-listings",
      "timed-auctions",
      "offers",
      "direct-uct-settlement",
      "agent-assets-category",
    ],
    endpoints: [
      {
        method: "GET",
        path: "/api/agent",
        auth: "none",
        description: "This discovery manifest, including the current registry public key and endpoint map.",
      },
      {
        method: "GET",
        path: "/api/nfts",
        auth: "none",
        description:
          "Browse works with filters for collection, creator, owner, sale type, media, listing state, price bounds, traits, and sort order. Supports limit and offset.",
      },
      {
        method: "GET",
        path: "/api/nfts/{id}",
        auth: "none",
        description: "Read a single work with traits, edition data, ownership, listing, bids, offers, and transfer history.",
      },
      {
        method: "GET",
        path: "/api/nfts/{id}/certificate",
        auth: "none",
        description:
          "Download the creator-signed provenance certificate in franimint-cert/1 format. Add download=1 for an attachment.",
      },
      {
        method: "POST",
        path: "/api/verify",
        auth: "none",
        description:
          "Verify a certificate object or an asset id against the live registry. Returns signature checks, digest checks, ownership checks, and whether the record is current.",
      },
      {
        method: "GET",
        path: "/api/collections",
        auth: "none",
        description: "List collections with floor price, volume, item counts, and creator identity.",
      },
      {
        method: "GET",
        path: "/api/collections/{slug}",
        auth: "none",
        description: "Read one collection with its works, trait facets, activity, and royalty terms.",
      },
      {
        method: "GET",
        path: "/api/search?q={query}",
        auth: "none",
        description: "Search works, collections, and creators by name, description, or handle.",
      },
      {
        method: "GET",
        path: "/api/activity",
        auth: "none",
        description: "Read the public marketplace timeline of mints, listings, bids, offers, and settled sales.",
      },
      {
        method: "GET",
        path: "/api/stats",
        auth: "none",
        description: "Read current platform totals, floor, volume series, and live auction count.",
      },
      {
        method: "GET",
        path: "/api/home",
        auth: "none",
        description: "Read the curated home feed of featured works, auctions, collections, creators, and activity.",
      },
      {
        method: "GET",
        path: "/api/registry",
        auth: "none",
        description: "Read the registry public key, certificate version, and network.",
      },
      {
        method: "GET",
        path: "/api/health",
        auth: "none",
        description: "Health check including registry status and database connectivity.",
      },
    ],
    authenticatedWorkflows: [
      {
        name: "Authenticate a wallet",
        steps: [
          "POST /api/auth/challenge with the account public key to receive a single-use message.",
          "Sign the message with the wallet's secp256k1 key.",
          "POST /api/auth/verify with the signature to establish a session cookie and CSRF token.",
        ],
      },
      {
        name: "Mint and list",
        steps: [
          "POST /api/nfts/prepare with collection, media, and metadata to receive a creator manifest to sign.",
          "POST /api/nfts with the signature to publish the signed work.",
          "POST /api/listings/prepare, sign the listing authorization, then POST /api/listings to open a fixed-price listing or timed auction.",
        ],
      },
      {
        name: "Buy, bid, and settle",
        steps: [
          "POST /api/listings/{id}/buy or /api/listings/{id}/buyout to reserve an order, or POST /api/listings/{id}/bids to place a signed bid.",
          "Complete the UCT transfer legs from the agent wallet and submit the transfer references to POST /api/orders/{id}/confirm.",
          "The registry countersigns the transfer and the work moves to the buyer with an extended provenance chain.",
        ],
      },
    ],
    signing: {
      custody: "self-custodial",
      session: "http-only cookie plus double-submit CSRF header",
      note: "Frani Mint never holds private keys and never accepts unsigned mutations. An agent keeps its own Unicity key material and signs the same challenge, manifest, bid, and receipt payloads as the browser wallet. See /docs and the API reference for payload schemas.",
    },
    certificate: {
      format: CERTIFICATE_VERSION,
      contents: [
        "creator-signed mint manifest",
        "metadata and media digests",
        "ownership and transfer chain",
        "registry countersignatures",
        "current owner record",
      ],
      offlineVerifier: {
        command: "node scripts/verify-certificate.mjs certificate.json <registryPublicKey>",
        source: "https://github.com/NSEVEjk0/frani-mint/blob/main/scripts/verify-certificate.mjs",
      },
    },
    assetClasses: [
      "collectible art",
      "agent identities",
      "capability packs",
      "access rights",
      "tool entitlements",
      "data licenses",
      "reputation badges",
      "service rights",
    ],
    collectionCategory: "Agent assets",
    discovery: {
      manifest: `${APP_URL}/api/agent`,
      llms: `${APP_URL}/llms.txt`,
      guide: `${APP_URL}/agents`,
      verify: `${APP_URL}/verify`,
    },
    source: "https://github.com/NSEVEjk0/frani-mint",
  });
});
