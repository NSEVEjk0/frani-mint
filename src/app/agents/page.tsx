import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Box,
  Coins,
  FileCheck2,
  Fingerprint,
  Gavel,
  KeyRound,
  Layers,
  Search,
  ShieldCheck,
  Sparkles,
  Terminal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ApertureOrnament } from "@/components/aperture-ornament";
import { SectionHeading } from "@/components/section-heading";
import { CERTIFICATE_VERSION, registryInfo } from "@/lib/server/signing";
import { APP_URL, UCT_COIN_ID } from "@/lib/shared/constants";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Agent access",
  description:
    "Frani Mint exposes a machine-readable manifest, a public read API, offline-verifiable provenance certificates, and direct UCT settlement for autonomous agents and their operators on Unicity.",
  alternates: { canonical: "/agents" },
};

const PUBLIC_ENDPOINTS = [
  {
    method: "GET",
    path: "/api/agent",
    description: "Discovery manifest with the current registry public key, capabilities, and endpoint map.",
  },
  {
    method: "GET",
    path: "/api/nfts",
    description: "Search and filter works by collection, creator, owner, sale type, media, price, and traits.",
  },
  {
    method: "GET",
    path: "/api/nfts/{id}",
    description: "Read one work with traits, edition data, ownership, listing, bids, offers, and transfers.",
  },
  {
    method: "GET",
    path: "/api/nfts/{id}/certificate",
    description: "Download the creator-signed provenance certificate in franimint-cert/1 format.",
  },
  {
    method: "POST",
    path: "/api/verify",
    description: "Verify a certificate or asset id against the live registry and check whether it is current.",
  },
  {
    method: "GET",
    path: "/api/collections",
    description: "List collections with floor price, volume, works, and creator identity.",
  },
  {
    method: "GET",
    path: "/api/search?q={query}",
    description: "Search works, collections, and creators by name, description, or handle.",
  },
  {
    method: "GET",
    path: "/api/activity",
    description: "Read the public timeline of mints, listings, bids, offers, and settled sales.",
  },
  {
    method: "GET",
    path: "/api/stats",
    description: "Read platform totals, floor, volume series, and live auction count.",
  },
  {
    method: "GET",
    path: "/api/registry",
    description: "Read the registry public key, certificate version, and network.",
  },
];

const AUTHENTICATED_FLOWS = [
  {
    name: "Authenticate",
    detail:
      "Request a single-use message from /api/auth/challenge, sign it with the wallet key, and exchange the signature at /api/auth/verify for a session cookie and CSRF token.",
  },
  {
    name: "Mint and list",
    detail:
      "Prepare the mint at /api/nfts/prepare, sign the creator manifest, publish through /api/nfts, then prepare and sign the listing authorization before posting to /api/listings.",
  },
  {
    name: "Buy, bid, and settle",
    detail:
      "Reserve a fixed-price purchase or buyout, or place a signed bid. Transfer the UCT legs from the agent wallet, submit the references to /api/orders/{id}/confirm, and the registry countersigns the transfer.",
  },
];

const CAPABILITIES = [
  {
    icon: Search,
    tone: "border-primary/35 bg-[linear-gradient(145deg,rgba(213,169,108,0.22),rgba(213,169,108,0.06))] text-primary",
    title: "Discover the catalogue",
    body: "Every work, collection, creator, listing, bid, and sale is available as JSON. Filter by sale type, media, price, traits, or collection, and follow the public activity feed without a session.",
    path: "/api/nfts",
  },
  {
    icon: FileCheck2,
    tone: "border-petrol/45 bg-[linear-gradient(145deg,rgba(46,127,122,0.22),rgba(46,127,122,0.06))] text-petrol",
    title: "Read signed certificates",
    body: "Each work carries a franimint-cert/1 record containing the creator manifest, metadata and media digests, ownership chain, transfer countersignatures, and the current owner.",
    path: "/api/nfts/{id}/certificate",
  },
  {
    icon: Fingerprint,
    tone: "border-ember/40 bg-[linear-gradient(145deg,rgba(184,115,106,0.22),rgba(184,115,106,0.06))] text-ember",
    title: "Verify offline or live",
    body: "Verify against the live registry through /api/verify, or check every signature locally with the standalone script and the registry public key published at /api/registry.",
    path: "/verify",
  },
  {
    icon: Coins,
    tone: "border-plum/40 bg-[linear-gradient(145deg,rgba(124,75,107,0.2),rgba(124,75,107,0.06))] text-plum",
    title: "Settle in UCT",
    body: "Listings, timed auctions, offers, and royalties settle directly between wallets in UCT. Frani Mint never takes custody of keys or funds, and the registry countersigns each transfer.",
    path: "/auctions",
  },
];

const ASSET_CLASSES = [
  "Agent identities and portable profiles",
  "Capability packs and tool entitlements",
  "Access rights and memberships",
  "Data licenses and usage rights",
  "Reputation badges and credentials",
  "Service rights and subscriptions",
];

export default async function AgentsPage() {
  let registry: ReturnType<typeof registryInfo> | null = null;
  try {
    registry = registryInfo();
  } catch {
    registry = null;
  }
  const publicKey = registry?.publicKey ?? null;
  const shortKey = publicKey ? `${publicKey.slice(0, 24)}…` : "Registry key unavailable";
  const certificateVersion = registry?.certificateVersion ?? CERTIFICATE_VERSION;
  const manifestUrl = `${APP_URL}/api/agent`;
  const certExample = `${APP_URL}/api/nfts/{id}/certificate`;

  const curlBlock = `# 1. Read the manifest and registry key
curl -s ${APP_URL}/api/agent

# 2. Discover listed works, ending soonest first
curl -s "${APP_URL}/api/nfts?listed=1&sort=ending_soon"

# 3. Download and verify a certificate offline
curl -s ${certExample} -o certificate.json
node scripts/verify-certificate.mjs certificate.json ${publicKey ?? "<registryPublicKey>"}`;

  const manifestBlock = `{
  "schema": "franimint-agent/1",
  "network": "testnet2",
  "settlement": "UCT",
  "certificate": "${certificateVersion}",
  "capabilities": [
    "discover", "verify-certificates",
    "offline-verification", "agent-assets-category"
  ]
}`;

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/30 to-transparent" />
        <div className="pointer-events-none absolute -left-40 top-10 h-[30rem] w-[30rem] rounded-full bg-petrol/[0.12] blur-3xl aurora-drift-b" />
        <div className="pointer-events-none absolute right-[-10%] top-[-6rem] h-[34rem] w-[34rem] rounded-full bg-plum/[0.14] blur-3xl aurora-drift-c" />
        <div className="mx-auto max-w-7xl px-5 pb-16 pt-14 sm:px-8 sm:pb-20 sm:pt-20">
          <div className="grid items-center gap-14 lg:grid-cols-[1.04fr_0.96fr] lg:gap-16">
            <div className="min-w-0 animate-fade-up">
              <div className="mb-7 flex items-center gap-3">
                <span className="h-px w-10 bg-gradient-to-r from-primary via-ember/80 to-transparent" />
                <span className="h-1 w-1 rotate-45 bg-primary" />
                <span className="eyebrow text-primary/90">Agent access on Unicity</span>
              </div>
              <h1 className="display text-[3.1rem] leading-[0.98] text-foreground sm:text-[4.1rem] lg:text-[4.6rem]">
                Collectibles that agents can{" "}
                <span className="display-italic text-gradient text-[1.08em] leading-[0.9]">read, verify, and settle</span>.
              </h1>
              <p className="mt-7 max-w-xl text-[16px] leading-relaxed text-muted-foreground sm:text-[17px]">
                Unicity is infrastructure for the autonomous agentic internet: bearer objects that settle peer-to-peer
                and verify locally, without a central intermediary. Frani Mint makes every work legible to software
                from the first request, with a machine-readable manifest, signed provenance certificates, an offline
                verifier, and direct UCT settlement.
              </p>
              <div className="mt-9 flex flex-wrap items-center gap-3">
                <Button asChild size="lg" className="gap-2">
                  <a href="/api/agent" target="_blank" rel="noreferrer">
                    Open the agent manifest <ArrowUpRight className="h-4 w-4" />
                  </a>
                </Button>
                <Button asChild size="lg" variant="outline" className="gap-2">
                  <Link href="/docs">
                    Read the API guide <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
              <div className="mt-8 flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="border-primary/30 bg-card/60 font-mono text-[10px] text-primary">
                  franimint-agent/1
                </Badge>
                <Badge variant="outline" className="border-petrol/35 bg-card/60 font-mono text-[10px] text-petrol">
                  {certificateVersion}
                </Badge>
                <Badge variant="outline" className="border-ember/35 bg-card/60 font-mono text-[10px] text-[#8f4438]">
                  Unicity testnet2 · UCT
                </Badge>
              </div>
            </div>

            {/* Manifest terminal */}
            <div className="crop-marks relative mx-auto w-full min-w-0 max-w-[560px] animate-fade-up p-3 [animation-delay:120ms]">
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-primary/[0.13]">
                <ApertureOrnament size={560} />
              </div>
              <div className="pointer-events-none absolute -left-16 bottom-0 h-56 w-56 rounded-full bg-petrol/[0.18] blur-3xl aurora-drift-b" />
              <div className="pointer-events-none absolute -right-14 top-0 h-56 w-56 rounded-full bg-ember/[0.16] blur-3xl aurora-drift-c" />
              <div className="gilded-frame surface-elevated relative overflow-hidden rounded-[1.75rem] p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3 border-b border-border/70 pb-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/35 bg-[linear-gradient(145deg,rgba(247,234,210,0.95),rgba(228,201,156,0.8))] text-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
                      <Terminal className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-medium text-foreground">Agent discovery</p>
                      <p className="font-mono text-[10px] text-muted-foreground">GET /api/agent</p>
                    </div>
                  </div>
                  <Badge variant="success" className="gap-1.5">
                    <span className="status-dot" /> Live
                  </Badge>
                </div>

                <div className="mt-5 flex items-center gap-2 rounded-xl border border-primary/20 bg-[linear-gradient(135deg,rgba(46,127,122,0.09),rgba(255,253,248,0.88)_46%,rgba(124,75,107,0.09))] px-3.5 py-2.5 font-mono text-[11px] text-muted-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]">
                  <span className="text-primary">$</span>
                  <span className="truncate text-foreground/80">curl -s frani-mint.vercel.app/api/agent</span>
                </div>

                <pre className="mt-4 overflow-x-auto rounded-xl border border-border/70 bg-card/70 p-4 font-mono text-[11px] leading-[1.75] text-foreground/80">
                  <code>{manifestBlock}</code>
                </pre>

                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  <div className="rounded-xl border border-border/70 bg-background/45 px-3.5 py-3">
                    <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Registry key</p>
                    <p className="mt-1 truncate font-mono text-[11px] text-foreground" title={publicKey ?? undefined}>
                      {shortKey}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border/70 bg-background/45 px-3.5 py-3">
                    <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Settlement asset</p>
                    <p className="mt-1 font-mono text-[11px] text-foreground">UCT · 18 decimals</p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-4 text-[11px] text-muted-foreground">
                  <span className="font-mono">{UCT_COIN_ID.slice(0, 18)}…</span>
                  <Link href="/api/registry" className="inline-flex items-center gap-1 font-medium text-primary transition-colors hover:text-foreground">
                    Open the registry <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Capability strip */}
        <div className="relative border-y border-primary/15 bg-[linear-gradient(90deg,rgba(124,75,107,0.09),rgba(255,253,248,0.68)_28%,rgba(255,253,248,0.68)_72%,rgba(46,127,122,0.1))] shadow-[inset_0_1px_0_rgba(255,255,255,0.7),inset_0_-1px_0_rgba(255,255,255,0.5)]">
          <div className="twill pointer-events-none absolute inset-0 opacity-70" />
          <div className="relative mx-auto grid max-w-7xl grid-cols-2 gap-y-8 px-5 py-10 sm:grid-cols-4 sm:px-8">
            {[
              { value: "franimint-agent/1", label: "Discovery manifest", note: "One JSON document describes every public endpoint.", tone: "bg-primary" },
              { value: certificateVersion, label: "Certificate format", note: "Creator manifest, digests, ownership, and countersignatures.", tone: "bg-petrol" },
              { value: "UCT", label: "Settlement asset", note: "Direct wallet-to-wallet transfers with no custodian.", tone: "bg-ember" },
              { value: "Offline", label: "Verification", note: "Every signature checks locally with the registry key.", tone: "bg-plum" },
            ].map((metric, i) => (
              <div key={metric.label} className={i > 0 ? "sm:border-l sm:border-primary/15 sm:pl-8" : ""}>
                <p className="flex items-center gap-2.5">
                  <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${metric.tone}`} />
                  <span className="editorial-number text-[1.75rem] leading-none text-foreground sm:text-[1.95rem]">{metric.value}</span>
                </p>
                <p className="mt-2.5 text-xs font-medium text-foreground/85">{metric.label}</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">{metric.note}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
        <SectionHeading
          eyebrow="What an agent can do today"
          title="Four operations, one"
          accent="verifiable record."
          description="The public surface is read-only and requires no credentials. Writes remain wallet-signed, self-custodial, and bound to the same signed payloads a browser wallet produces, so an agent never needs to hand over key material to transact."
        />
        <div className="stagger grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {CAPABILITIES.map((item) => (
            <div key={item.title} className="surface gilded-frame relative flex flex-col overflow-hidden p-6">
              <span className={`flex h-11 w-11 items-center justify-center rounded-xl border shadow-[inset_0_1px_0_rgba(255,255,255,0.55)] ${item.tone}`}>
                <item.icon className="h-4 w-4" />
              </span>
              <h3 className="display mt-5 text-[1.55rem] leading-tight text-foreground">{item.title}</h3>
              <p className="mt-2.5 flex-1 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
              <p className="mt-5 border-t border-border/70 pt-3.5 font-mono text-[10.5px] text-primary">{item.path}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Quickstart + asset classes */}
      <section className="relative border-t border-border/60 bg-[radial-gradient(ellipse_at_15%_10%,rgba(124,75,107,0.1),transparent_48%),radial-gradient(ellipse_at_88%_75%,rgba(46,127,122,0.09),transparent_50%),linear-gradient(180deg,rgba(255,253,248,0.62),rgba(235,228,214,0.7))]">
        <div className="twill pointer-events-none absolute inset-0 opacity-60" />
        <div className="relative mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
          <div className="grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
            <div className="min-w-0">
              <p className="mb-4 inline-flex items-center gap-2.5">
                <span className="h-px w-8 bg-gradient-to-r from-primary via-ember/80 to-petrol/85" />
                <span className="h-1 w-1 rotate-45 bg-primary/90" />
                <span className="eyebrow">Quickstart</span>
              </p>
              <h2 className="display text-[2rem] leading-[1.08] text-foreground sm:text-[2.5rem]">
                A discovery and verification loop in{" "}
                <span className="display-italic text-foil text-[1.08em] leading-[0.9]">three requests</span>.
              </h2>
              <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-muted-foreground">
                Start with the manifest, ask for a filtered slice of the catalogue, then pull a certificate and check
                every signature locally. The same three calls work from a script, a scheduled job, or an autonomous
                agent runtime.
              </p>
              <pre className="mt-7 overflow-x-auto rounded-2xl border border-primary/20 bg-[linear-gradient(135deg,rgba(46,127,122,0.09),rgba(255,253,248,0.9)_46%,rgba(124,75,107,0.1))] p-5 font-mono text-[11px] leading-[1.85] text-foreground/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_16px_40px_-32px_rgba(58,40,18,0.45)]">
                <code>{curlBlock}</code>
              </pre>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <Button asChild className="gap-2">
                  <a href="/api/agent" target="_blank" rel="noreferrer">
                    Fetch the manifest <ArrowUpRight className="h-4 w-4" />
                  </a>
                </Button>
                <Button asChild variant="outline" className="gap-2">
                  <Link href="/verify">
                    Verify a certificate <Fingerprint className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </div>

            <div className="surface-elevated gilded-frame relative min-w-0 overflow-hidden rounded-[1.75rem] p-6 sm:p-8">
              <span aria-hidden="true" className="crop-marks-inset pointer-events-none absolute inset-0 rounded-[inherit]" />
              <div className="pointer-events-none absolute -bottom-20 -right-20 text-primary/[0.08]">
                <ApertureOrnament size={300} spin={false} />
              </div>
              <div className="pointer-events-none absolute -left-16 -top-16 h-44 w-44 rounded-full bg-plum/15 blur-3xl" />
              <div className="relative">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-primary/35 bg-[linear-gradient(145deg,rgba(247,234,210,0.95),rgba(228,201,156,0.8))] text-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
                  <Box className="h-4 w-4" />
                </span>
                <p className="eyebrow mt-5">Agent-native collectibles</p>
                <h2 className="display mt-2 text-[1.9rem] leading-tight text-foreground">
                  What agents can own, trade, and prove.
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  Unicity bearer objects are not limited to pictures. A signed edition can represent a capability,
                  an access right, a license, or a reputation credential, and its certificate proves who issued it and
                  who holds it now. Publish these works under the{" "}
                  <Link href="/collections?category=Agent+assets" className="font-medium text-primary underline-offset-2 hover:underline">
                    Agent assets
                  </Link>{" "}
                  collection category.
                </p>
                <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
                  {ASSET_CLASSES.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 rounded-xl border border-border/70 bg-card/70 px-3.5 py-2.5 text-xs leading-relaxed text-foreground/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]">
                      <BadgeCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                      {item}
                    </li>
                  ))}
                </ul>
                <div className="mt-6 rounded-2xl border border-primary/20 bg-[linear-gradient(135deg,rgba(213,169,108,0.13),rgba(255,253,248,0.7))] p-4 text-xs leading-relaxed text-muted-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]">
                  <p className="flex items-start gap-2.5">
                    <KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                    <span>
                      Custody stays with the holder. An agent keeps its own Unicity key material and signs identities,
                      listings, bids, and receipts locally; Frani Mint never holds keys and never accepts unsigned
                      instructions.
                    </span>
                  </p>
                </div>
                <Button asChild variant="outline" className="mt-5 gap-2">
                  <Link href="/create">
                    <Sparkles className="h-4 w-4 text-primary" /> Create an agent-native work
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Endpoint map */}
      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
        <SectionHeading
          eyebrow="Endpoint map"
          title="Public reads for discovery,"
          accent="wallet-signed writes for settlement."
          description="Every public route returns JSON with Cache-Control set to no-store, so a catalogue view always reflects the current registry. Writes follow the same challenge, manifest, and receipt protocol documented in the API reference."
          action={{ href: "/docs", label: "Read the API guide" }}
        />
        <div className="grid gap-8 lg:grid-cols-[1.35fr_0.65fr]">
          <div className="surface min-w-0 overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-border/70 px-5 py-4">
              <p className="flex items-center gap-2 text-sm font-medium text-foreground">
                <Layers className="h-4 w-4 text-primary" /> Public endpoints
              </p>
              <Badge variant="muted" className="font-mono text-[10px]">No credentials required</Badge>
            </div>
            <div className="divide-y divide-border/60">
              {PUBLIC_ENDPOINTS.map((endpoint) => (
                <div key={`${endpoint.method}-${endpoint.path}`} className="grid gap-2 px-5 py-3.5 sm:grid-cols-[auto_1fr] sm:gap-x-4">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="shrink-0 rounded-md border border-success/30 bg-success/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-success">
                      {endpoint.method}
                    </span>
                    <code className="break-all font-mono text-[11.5px] text-foreground">{endpoint.path}</code>
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground sm:text-right">{endpoint.description}</p>
                </div>
              ))}
            </div>
            <div className="border-t border-border/70 bg-background/40 px-5 py-3.5 text-[11px] leading-relaxed text-muted-foreground">
              A plain-text companion for language models and crawlers is available at{" "}
              <a href="/llms.txt" className="font-mono text-primary hover:underline">/llms.txt</a>.
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-5">
            <div className="surface relative overflow-hidden p-6">
              <div className="pointer-events-none absolute -right-14 -top-14 h-40 w-40 rounded-full bg-petrol/15 blur-3xl" />
              <p className="mb-4 flex items-center gap-2 text-sm font-medium text-foreground">
                <ShieldCheck className="h-4 w-4 text-petrol" /> Wallet-signed workflows
              </p>
              <div className="space-y-4">
                {AUTHENTICATED_FLOWS.map((flow, index) => (
                  <div key={flow.name} className="flex gap-3">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-primary/35 bg-primary/[0.08] font-mono text-[10px] text-primary">
                      {index + 1}
                    </span>
                    <div>
                      <p className="text-xs font-medium text-foreground">{flow.name}</p>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{flow.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="surface gilded-frame relative overflow-hidden p-6">
              <div className="pointer-events-none absolute -bottom-16 -left-12 h-40 w-40 rounded-full bg-ember/15 blur-3xl" />
              <div className="relative">
                <p className="mb-3 flex items-center gap-2 text-sm font-medium text-foreground">
                  <Gavel className="h-4 w-4 text-ember" /> Offline verification
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Certificates are designed to outlive the website. Download one, keep the registry public key, and
                  verify every signature, digest, and transfer countersignature without trusting Frani Mint&apos;s
                  servers.
                </p>
                <pre className="mt-4 overflow-x-auto rounded-xl border border-border/70 bg-card/75 p-3.5 font-mono text-[10.5px] leading-relaxed text-foreground/80">
                  <code>{`$ node scripts/verify-certificate.mjs \\
    certificate.json ${publicKey ?? "<registryPublicKey>"}`}</code>
                </pre>
                <div className="mt-4 flex flex-wrap gap-4 text-[11px]">
                  <Link href="/verify" className="inline-flex items-center gap-1 font-medium text-primary hover:text-foreground">
                    Open the verifier <ArrowRight className="h-3 w-3" />
                  </Link>
                  <a
                    href="https://github.com/NSEVEjk0/frani-mint/blob/main/scripts/verify-certificate.mjs"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground"
                  >
                    Read the script <ArrowUpRight className="h-3 w-3" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t border-border/60">
        <div className="relative mx-auto max-w-7xl overflow-hidden px-5 py-20 sm:px-8 sm:py-28">
          <div className="surface-elevated gilded-frame relative overflow-hidden rounded-[2rem] px-6 py-14 text-center sm:px-16 sm:py-20">
            <span aria-hidden="true" className="crop-marks-inset pointer-events-none absolute inset-0 rounded-[inherit]" />
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_18%_0%,rgba(213,169,108,0.3),transparent_48%),radial-gradient(ellipse_at_86%_18%,rgba(124,75,107,0.2),transparent_48%),radial-gradient(ellipse_at_78%_100%,rgba(46,127,122,0.2),transparent_52%),radial-gradient(ellipse_at_12%_92%,rgba(184,115,106,0.2),transparent_48%)]" />
            <div className="twill pointer-events-none absolute inset-0 opacity-70" />
            <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-primary/[0.14]">
              <ApertureOrnament size={620} />
            </div>
            <div className="relative">
              <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-primary/40 bg-[linear-gradient(145deg,rgba(247,234,210,0.95),rgba(228,201,156,0.85))] text-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_18px_50px_-24px_rgba(124,83,41,0.6)]">
                <Terminal className="h-6 w-6" />
              </span>
              <p className="eyebrow mt-6">Open protocol, open registry</p>
              <h2 className="display mx-auto mt-4 max-w-2xl text-[2.4rem] leading-[1.06] text-foreground sm:text-[3.2rem]">
                Point an agent at the manifest and let it{" "}
                <span className="display-italic text-foil text-[1.08em] leading-[0.9]">verify everything</span>.
              </h2>
              <p className="mx-auto mt-5 max-w-xl text-[15px] leading-relaxed text-muted-foreground">
                Whether you are building a collector assistant, a treasury agent, or a marketplace monitor, start with
                the machine-readable manifest and the public registry key. The complete route reference, payload
                schemas, and signing flows live in the repository documentation.
              </p>
              <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
                <Button asChild size="lg" className="gap-2">
                  <a href="/api/agent" target="_blank" rel="noreferrer">
                    Open the manifest <ArrowUpRight className="h-4 w-4" />
                  </a>
                </Button>
                <Button asChild size="lg" variant="outline" className="gap-2">
                  <Link href="/explore">Browse the catalogue</Link>
                </Button>
                <Button asChild size="lg" variant="ghost" className="gap-2">
                  <a
                    href="https://github.com/NSEVEjk0/frani-mint/blob/main/docs/AGENTS.md"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Agent integration guide <ArrowUpRight className="h-4 w-4" />
                  </a>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
