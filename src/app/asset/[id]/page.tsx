import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Box,
  Download,
  ExternalLink,
  FileCheck2,
  Fingerprint,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { CSSProperties } from "react";
import { NftMedia } from "@/components/nft-media";
import { NftCard } from "@/components/nft-card";
import { AssetTradePanel } from "@/components/asset-trade-panel";
import { OfferList } from "@/components/offer-list";
import { ActivityFeed } from "@/components/activity-feed";
import { Avatar } from "@/components/avatar";
import { VerifiedSeal } from "@/components/verified-seal";
import { ShareButton } from "@/components/share-button";
import { AssetFavoriteButton } from "@/components/asset-favorite-button";
import { SectionHeading } from "@/components/section-heading";
import { ApertureOrnament } from "@/components/aperture-ornament";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getNftDetail } from "@/lib/server/nfts";
import { getSessionPubkey } from "@/lib/server/auth";
import { runMaintenance } from "@/lib/server/maintenance";
import { formatUct } from "@/lib/shared/money";
import { formatDate, shortAddress, truncate } from "@/lib/shared/format";
import { paletteAccent } from "@/lib/shared/generative";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Params = Promise<{ id: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const nft = await getNftDetail(id);
  if (!nft) return { title: "Work not found" };
  const description = nft.description
    ? truncate(nft.description, 155)
    : `${nft.name}, a ${nft.editionSize > 1 ? `numbered edition` : "one-of-one"} work by ${nft.creatorName} on Frani Mint.`;
  const og = `/api/og?kind=${encodeURIComponent(nft.collectionName)}&title=${encodeURIComponent(nft.name)}&subtitle=${encodeURIComponent(description)}&meta=${encodeURIComponent(`${nft.editionSize > 1 ? `Edition ${nft.editionNumber} of ${nft.editionSize}` : "1 of 1"} · by ${nft.creatorName}`)}`;
  return {
    title: `${nft.name} by ${nft.creatorName}`,
    description,
    alternates: { canonical: `/asset/${nft.id}` },
    openGraph: {
      title: `${nft.name} · Frani Mint`,
      description,
      images: [{ url: og, width: 1200, height: 630, alt: nft.name }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${nft.name} · Frani Mint`,
      description,
      images: [og],
    },
  };
}

const MEDIA_LABEL: Record<string, string> = {
  image: "Digital image",
  ai: "AI-assisted image",
  generative: "Generative artwork",
  video: "Moving image",
  audio: "Audio work",
};

export default async function AssetPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  await runMaintenance();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  let viewer: string | null = null;
  try {
    viewer = await getSessionPubkey();
  } catch {
    viewer = null;
  }
  const nft = await getNftDetail(id, viewer);
  if (!nft) notFound();

  const showBids = nft.bids.length > 0 || nft.listing?.saleType === "auction" || nft.listingHistory.some((l) => l.saleType === "auction");
  const tabRaw = first(sp.tab);
  const tab = ["details", "offers", "provenance", "activity", "bids"].includes(tabRaw) && (tabRaw !== "bids" || showBids) ? tabRaw : "details";
  const isOwner = Boolean(viewer && viewer === nft.ownerPubkey);
  const isCreator = Boolean(viewer && viewer === nft.creatorPubkey);
  const offerViewerRole: "owner" | "bidder" | "none" = isOwner
    ? "owner"
    : viewer && nft.offers.some((o) => o.bidderPubkey === viewer)
      ? "bidder"
      : "none";
  const latestTransfer = nft.transfers[nft.transfers.length - 1];
  const accent = paletteAccent(nft.artPalette);
  const accentStyle = {
    "--card-accent": accent.accent,
    "--card-accent-2": accent.accent2,
    "--card-accent-soft": accent.soft,
  } as CSSProperties;

  function tabHref(next: string) {
    return next === "details" ? `/asset/${id}` : `/asset/${id}?tab=${next}`;
  }

  return (
    <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-12">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <nav className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground" aria-label="Breadcrumb">
          <Link href="/explore" className="inline-flex items-center gap-1 transition-colors hover:text-foreground">
            <ArrowLeft className="h-3.5 w-3.5" /> Explore
          </Link>
          <span className="opacity-40">/</span>
          <Link href={`/collections/${nft.collectionSlug}`} className="transition-colors hover:text-foreground">
            {nft.collectionName}
          </Link>
          <span className="opacity-40">/</span>
          <span className="truncate text-foreground/80">{nft.name}</span>
        </nav>
        <div className="flex items-center gap-2">
          <AssetFavoriteButton nftId={nft.id} initialFavorite={Boolean(nft.isFavorite)} />
          <ShareButton title={`${nft.name} on Frani Mint`} text={nft.description || undefined} iconOnly />
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <Link href={`/verify?nft=${nft.id}`}>
              <FileCheck2 className="h-3.5 w-3.5" /> Verify
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.08fr_0.92fr] lg:gap-12">
        {/* Artwork */}
        <div className="min-w-0" style={accentStyle}>
          <div className="relative">
            <div
              className="pointer-events-none absolute -inset-6 rounded-[2.5rem] opacity-70 blur-3xl"
              style={{
                background:
                  "radial-gradient(circle at 25% 20%, rgb(var(--card-accent) / 0.22), transparent 55%), radial-gradient(circle at 80% 85%, rgb(var(--card-accent-2) / 0.18), transparent 55%)",
              }}
            />
            <div className="pointer-events-none absolute -right-10 -top-10 hidden text-primary/[0.14] sm:block">
              <ApertureOrnament size={220} spin={false} />
            </div>
            <div className="gilded-frame group relative rounded-[1.75rem]">
              <div className="media-shell relative aspect-square overflow-hidden rounded-[1.75rem] border border-border/70">
                <NftMedia nft={nft} controls fit="contain" priority />
                <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/40 to-transparent" />
                <div
                  className="pointer-events-none absolute inset-0 mix-blend-screen opacity-60"
                  style={{
                    background:
                      "radial-gradient(80% 60% at 15% 100%, rgb(var(--card-accent-soft) / 0.22), transparent 68%)",
                  }}
                />
                <div className="absolute left-4 top-4 flex flex-wrap gap-2">
                  <Badge
                    variant="outline"
                    className="border-white/20 bg-[#120e0a]/55 text-[10px] uppercase tracking-[0.14em] text-white/90 backdrop-blur-md"
                  >
                    {MEDIA_LABEL[nft.mediaType] ?? "Digital work"}
                  </Badge>
                  {nft.editionSize > 1 ? (
                    <Badge
                      variant="outline"
                      className="border-[rgb(var(--card-accent-soft)/0.45)] bg-[#120e0a]/55 font-mono text-[10px] text-[rgb(var(--card-accent-soft))] backdrop-blur-md"
                    >
                      Edition {nft.editionNumber} / {nft.editionSize}
                    </Badge>
                  ) : (
                    <Badge
                      variant="outline"
                      className="border-[rgb(var(--card-accent-soft)/0.45)] bg-[#120e0a]/55 font-mono text-[10px] text-[rgb(var(--card-accent-soft))] backdrop-blur-md"
                    >
                      1 of 1
                    </Badge>
                  )}
                </div>
                <div className="absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/15 bg-black/50 px-3 py-1.5 text-[10px] text-white/75 backdrop-blur-md">
                  <ShieldCheck className="h-3 w-3 text-[rgb(var(--card-accent-soft))]" /> Signed registry record · {nft.tokenId.slice(0, 12)}…
                </div>
              </div>
            </div>
          </div>

          <div
            className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4"
          >
            {[
              { label: "Edition", value: nft.editionSize > 1 ? `${nft.editionNumber} of ${nft.editionSize}` : "Unique", tone: "before:bg-primary" },
              { label: "Minted", value: formatDate(nft.mintedAt), tone: "before:bg-petrol" },
              { label: "Royalty", value: `${nft.royaltyBps / 100}%`, tone: "before:bg-ember" },
              { label: "Media", value: nft.mediaType === "generative" ? "Generative" : nft.mediaType === "ai" ? "AI-assisted" : nft.mediaType === "video" ? "Video" : nft.mediaType === "audio" ? "Audio" : "Image", tone: "before:bg-plum" },
            ].map((item) => (
              <div
                key={item.label}
                className={`relative overflow-hidden rounded-xl border border-border/70 bg-[linear-gradient(165deg,rgba(255,253,248,0.95),rgba(246,240,229,0.9))] px-3.5 py-3 shadow-[0_10px_30px_-24px_rgba(58,40,18,0.4)] before:absolute before:inset-x-0 before:top-0 before:h-px before:opacity-80 ${item.tone}`}
              >
                <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{item.label}</p>
                <p className="mt-1 font-mono text-xs text-foreground">{item.value}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Details + trade */}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/collections/${nft.collectionSlug}`}
              className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-primary/90 transition-colors hover:text-primary"
            >
              {nft.collectionName} {nft.collectionVerified ? <VerifiedSeal size={13} /> : null}
            </Link>
            {nft.collectionVerified ? <Badge variant="outline" className="border-primary/25 py-0 text-[10px] text-primary/80">Curated</Badge> : null}
          </div>
          <h1 className="display mt-3 text-[2.5rem] leading-[1.02] text-foreground sm:text-[3.2rem]">{nft.name}</h1>

          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link href={`/creators/${nft.creatorHandle}`} className="group flex items-center gap-2.5">
              <Avatar name={nft.creatorName} src={nft.creatorAvatarUrl} seed={nft.creatorPubkey} size={38} />
              <span>
                <span className="block text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Created by</span>
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground group-hover:text-primary">
                  {nft.creatorName} {nft.creatorVerified ? <VerifiedSeal size={13} /> : null}
                </span>
              </span>
            </Link>
            <Link href={`/creators/${nft.ownerHandle}`} className="group flex items-center gap-2.5">
              <Avatar name={nft.ownerName} src={nft.ownerAvatarUrl} seed={nft.ownerPubkey} size={38} />
              <span>
                <span className="block text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Owned by</span>
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground group-hover:text-primary">
                  {nft.ownerName} {nft.ownerVerified ? <VerifiedSeal size={13} /> : null}
                </span>
              </span>
            </Link>
          </div>

          {nft.description ? (
            <p className="mt-5 text-[15px] leading-relaxed text-muted-foreground">{nft.description}</p>
          ) : null}

          {nft.traits.length > 0 ? (
            <div className="mt-5 flex flex-wrap gap-1.5">
              {nft.traits.slice(0, 6).map((trait) => (
                <span key={trait.traitType} className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-card/45 px-2.5 py-1 text-[11px]">
                  <span className="text-muted-foreground">{trait.traitType}</span>
                  <span className="text-foreground">{trait.value}</span>
                </span>
              ))}
              {nft.traits.length > 6 ? (
                <Link href={tabHref("details")} className="inline-flex items-center rounded-full border border-border/70 px-2.5 py-1 text-[11px] text-muted-foreground hover:text-foreground">
                  +{nft.traits.length - 6} more
                </Link>
              ) : null}
            </div>
          ) : null}

          <div className="mt-6">
            <AssetTradePanel nft={nft} />
          </div>

          {nft.creator.bio ? (
            <div className="mt-5 rounded-2xl border border-border/60 bg-card/35 p-4">
              <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">About the creator</p>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{nft.creator.bio}</p>
              <Link href={`/creators/${nft.creatorHandle}`} className="mt-2 inline-flex items-center gap-1 text-xs text-primary hover:text-foreground">
                Visit the studio <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          ) : null}
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-12 flex flex-wrap items-center gap-1.5 border-b border-border/60 pb-3">
        {[
          { key: "details", label: "Details" },
          ...(showBids ? [{ key: "bids", label: `Bids · ${nft.bids.length}` }] : []),
          { key: "offers", label: `Offers · ${nft.offers.length}` },
          { key: "provenance", label: "Provenance" },
          { key: "activity", label: "Activity" },
        ].map((item) => (
          <Link key={item.key} href={tabHref(item.key)} className={cn("chip px-4 py-2 text-[13px]", tab === item.key && "chip-active")}>
            {item.label}
          </Link>
        ))}
      </div>

      <div className="mt-8">
        {tab === "details" ? (
          <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="surface p-6 sm:p-8">
              <p className="eyebrow mb-4">The work</p>
              <h2 className="display text-3xl text-foreground">{nft.name}</h2>
              <p className="mt-4 whitespace-pre-line text-[15px] leading-[1.85] text-muted-foreground">
                {nft.description || "The creator has not added a longer description for this work. Its traits, edition details, and signed metadata remain available in the records below."}
              </p>

              {nft.traits.length > 0 ? (
                <div className="mt-8">
                  <p className="eyebrow mb-3">Properties</p>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {nft.traits.map((trait) => (
                      <Link
                        key={trait.traitType}
                        href={`/collections/${nft.collectionSlug}?trait=${encodeURIComponent(`${trait.traitType}:${trait.value}`)}`}
                        className="group rounded-xl border border-border/60 bg-background/35 px-3.5 py-3 transition-colors hover:border-primary/35"
                      >
                        <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{trait.traitType}</p>
                        <p className="mt-1 text-sm text-foreground group-hover:text-primary">{trait.value}</p>
                      </Link>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            <div className="space-y-5">
              <div className="surface p-6">
                <p className="eyebrow mb-4">Registry record</p>
                <dl className="space-y-3 text-sm">
                  {[
                    ["Collection", nft.collectionName],
                    ["Token ID", nft.tokenId],
                    ["Edition", nft.editionSize > 1 ? `${nft.editionNumber} of ${nft.editionSize}` : "1 of 1"],
                    ["Minted", formatDate(nft.mintedAt)],
                    ["Creator address", shortAddress(nft.creatorAddress, 12, 8)],
                    ["Owner address", shortAddress(nft.ownerAddress, 12, 8)],
                    ["Creator royalty", `${nft.royaltyBps / 100}%`],
                    ["Media hash", `${nft.mediaHash.slice(0, 18)}…`],
                    ["Metadata hash", `${nft.metadataHash.slice(0, 18)}…`],
                  ].map(([label, value]) => (
                    <div key={label} className="flex items-start justify-between gap-4 border-b border-border/50 pb-2.5 last:border-0 last:pb-0">
                      <dt className="shrink-0 text-muted-foreground">{label}</dt>
                      <dd className="min-w-0 break-all text-right font-mono text-[11px] text-foreground">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="surface p-6">
                <p className="mb-4 flex items-center gap-2 text-sm font-medium text-foreground">
                  <Fingerprint className="h-4 w-4 text-primary" /> Signed provenance
                </p>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  This work carries a creator-signed manifest and a registry countersignature over its metadata digest
                  and every ownership transfer. Download the certificate and verify it independently against the public
                  registry key.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button asChild size="sm" variant="outline" className="gap-1.5">
                    <a href={`/api/nfts/${nft.id}/certificate?download=1`}>
                      <Download className="h-3.5 w-3.5" /> Download certificate
                    </a>
                  </Button>
                  <Button asChild size="sm" variant="ghost" className="gap-1.5">
                    <Link href={`/verify?nft=${nft.id}`}>
                      <FileCheck2 className="h-3.5 w-3.5" /> Verify now
                    </Link>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {tab === "bids" ? (
          <div className="surface p-5 sm:p-7">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-foreground">Bid history for {nft.name}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {nft.listing?.saleType === "auction" && nft.listing.status === "active"
                    ? `Live auction · minimum next bid ${formatUct(nft.listing.minNextBid ?? nft.listing.price)}${nft.listing.hasReserve ? (nft.listing.reserveMet ? " · reserve met" : " · reserve not yet met") : " · no reserve"}.`
                    : "Every bid signed by a collector for this work, newest first."}
                </p>
              </div>
              <span className="text-xs text-muted-foreground">{nft.bids.length} bid{nft.bids.length === 1 ? "" : "s"}</span>
            </div>
            {nft.bids.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border/70 px-5 py-10 text-center text-sm text-muted-foreground">
                {nft.listing?.saleType === "auction" && nft.listing.status === "active"
                  ? `No bids have been placed yet. The starting bid is ${formatUct(nft.listing.price)}.`
                  : "No bids were recorded for this auction."}
              </div>
            ) : (
              <div className="divide-y divide-border/60">
                {nft.bids.map((bid) => {
                  const leading = bid.id === nft.listing?.highestBidId;
                  return (
                    <div key={bid.id} className="flex items-center justify-between gap-4 py-3.5">
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar name={bid.bidderName || bid.bidderHandle || "Collector"} src={bid.bidderAvatarUrl} seed={bid.bidderPubkey} size={32} />
                        <div className="min-w-0">
                          <Link href={`/creators/${bid.bidderHandle ?? ""}`} className="text-sm font-medium text-foreground hover:text-primary">
                            {bid.bidderName || (bid.bidderHandle ? `@${bid.bidderHandle}` : shortAddress(bid.bidderAddress, 8, 6))}
                          </Link>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">{formatDate(bid.createdAt)}</p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {leading ? <Badge variant="live" className="gap-1.5"><span className="status-dot" /> Leading</Badge> : null}
                        <span className="font-mono text-sm text-foreground">{formatUct(bid.amount)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : null}

        {tab === "offers" ? (
          <div className="surface p-5 sm:p-7">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-foreground">Offers on {nft.name}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {isOwner
                    ? "Review offers from collectors. Accepting one creates a 24-hour checkout at the offered price."
                    : "Pending and accepted offers are visible to everyone. The owner can accept an offer at any time."}
                </p>
              </div>
              {offerViewerRole === "bidder" ? (
                <Badge variant="outline">One of these offers is yours</Badge>
              ) : null}
            </div>
            <OfferList offers={nft.offers} viewerRole={offerViewerRole} nftId={nft.id} />
          </div>
        ) : null}

        {tab === "provenance" ? (
          <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr]">
            <div className="surface p-6 sm:p-8">
              <p className="eyebrow mb-4">Ownership chain</p>
              <h2 className="display text-3xl text-foreground">See every hand the work has passed through.</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                Each entry below is recorded in the Frani Mint registry and countersigned. The first entry is the mint;
                later entries represent settled sales, each carrying the buyer&apos;s payment confirmation and the
                seller&apos;s authorization.
              </p>
              <div className="mt-8 space-y-0">
                {nft.transfers.map((transfer, index) => (
                  <div key={transfer.id} className="relative flex gap-4 pb-7 last:pb-0">
                    {index < nft.transfers.length - 1 ? (
                      <span className="absolute left-[15px] top-8 h-[calc(100%-1rem)] w-px bg-border" aria-hidden="true" />
                    ) : null}
                    <span className={cn(
                      "relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border",
                      index === nft.transfers.length - 1
                        ? "border-primary/45 bg-primary/15 text-primary"
                        : "border-border/80 bg-secondary text-muted-foreground"
                    )}>
                      {index === 0 ? <Sparkles className="h-3.5 w-3.5" /> : <Box className="h-3.5 w-3.5" />}
                    </span>
                    <div className="min-w-0 flex-1 rounded-xl border border-border/60 bg-background/35 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-medium text-foreground">
                            {transfer.fromPubkey ? (
                              <>
                                {transfer.fromHandle ? `@${transfer.fromHandle}` : shortAddress(transfer.fromAddress, 8, 6)}{" "}
                                <span className="text-muted-foreground">transferred to</span>{" "}
                                {transfer.toHandle ? `@${transfer.toHandle}` : shortAddress(transfer.toAddress, 8, 6)}
                              </>
                            ) : (
                              <>
                                Minted to {transfer.toHandle ? `@${transfer.toHandle}` : shortAddress(transfer.toAddress, 8, 6)}
                              </>
                            )}
                          </p>
                          <p className="mt-1 text-[11px] text-muted-foreground">
                            {formatDate(transfer.createdAt)} · ref <span className="font-mono">{transfer.txRef.slice(0, 16)}…</span>
                          </p>
                        </div>
                        {transfer.price ? (
                          <Badge variant="secondary" className="font-mono">{formatUct(transfer.price)}</Badge>
                        ) : (
                          <Badge variant="muted">Primary mint</Badge>
                        )}
                      </div>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {transfer.fromPubkey ? (
                          <Badge variant="outline" className="gap-1 text-[10px]"><BadgeCheck className="h-3 w-3 text-primary" /> Seller authorization</Badge>
                        ) : null}
                        {transfer.fromPubkey ? (
                          <Badge variant="outline" className="gap-1 text-[10px]"><BadgeCheck className="h-3 w-3 text-primary" /> Buyer receipt</Badge>
                        ) : (
                          <Badge variant="outline" className="gap-1 text-[10px]"><BadgeCheck className="h-3 w-3 text-primary" /> Creator manifest</Badge>
                        )}
                        <Badge variant="outline" className="gap-1 text-[10px]"><BadgeCheck className="h-3 w-3 text-primary" /> Registry countersignature</Badge>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-5">
              <div className="surface p-6">
                <p className="eyebrow mb-4">Current record</p>
                <dl className="space-y-3 text-sm">
                  {[
                    ["Current owner", `@${nft.ownerHandle}`],
                    ["Owner address", shortAddress(nft.ownerAddress, 12, 8)],
                    ["Latest transfer", latestTransfer ? formatDate(latestTransfer.createdAt) : "—"],
                    ["Latest reference", latestTransfer ? `${latestTransfer.txRef.slice(0, 20)}…` : "—"],
                    ["Creator manifest", "Signed"],
                    ["Metadata digest", `${nft.metadataHash.slice(0, 20)}…`],
                  ].map(([label, value]) => (
                    <div key={label} className="flex items-start justify-between gap-4 border-b border-border/50 pb-2.5 last:border-0 last:pb-0">
                      <dt className="shrink-0 text-muted-foreground">{label}</dt>
                      <dd className="min-w-0 break-all text-right font-mono text-[11px] text-foreground">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div className="surface p-6">
                <p className="mb-3 flex items-center gap-2 text-sm font-medium text-foreground">
                  <ShieldCheck className="h-4 w-4 text-primary" /> Certificate
                </p>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  The certificate packages the work&apos;s metadata, creator signature, full transfer history, and the
                  registry countersignature into one JSON document. Verification checks the registry signature, creator manifest,
                  metadata and media digests, transfer countersignatures, and live registry match.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button asChild size="sm" className="gap-1.5">
                    <a href={`/api/nfts/${nft.id}/certificate?download=1`}>
                      <Download className="h-3.5 w-3.5" /> Download JSON
                    </a>
                  </Button>
                  <Button asChild size="sm" variant="outline" className="gap-1.5">
                    <a href={`/api/nfts/${nft.id}/certificate`} target="_blank" rel="noreferrer">
                      <ExternalLink className="h-3.5 w-3.5" /> View raw
                    </a>
                  </Button>
                  <Button asChild size="sm" variant="ghost" className="gap-1.5">
                    <Link href={`/verify?nft=${nft.id}`}>
                      <FileCheck2 className="h-3.5 w-3.5" /> Verify
                    </Link>
                  </Button>
                </div>
              </div>
              {isCreator ? (
                <div className="surface p-6 text-xs leading-relaxed text-muted-foreground">
                  You created this work. Its metadata and mint manifest are permanent, while its ownership record
                  continues to grow each time a collector settles a sale.
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {tab === "activity" ? (
          <div className="surface p-5 sm:p-7">
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-foreground">Activity for {nft.name}</p>
              <span className="text-xs text-muted-foreground">Mints, listings, bids, offers, and settled sales.</span>
            </div>
            <ActivityFeed items={nft.activity} />
          </div>
        ) : null}
      </div>

      {nft.related.length > 0 ? (
        <section className="mt-20 border-t border-border/60 pt-14">
          <SectionHeading
            eyebrow="From the same collection"
            title="More works to explore."
            description={`Continue through ${nft.collectionName}, or open the collection page to see every trait and listing together.`}
            action={{ href: `/collections/${nft.collectionSlug}`, label: "View collection" }}
          />
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {nft.related.map((item) => (
              <NftCard key={item.id} nft={item} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
