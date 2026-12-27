import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Coins,
  Fingerprint,
  Gavel,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { NftMedia } from "@/components/nft-media";
import { NftCard } from "@/components/nft-card";
import { CollectionCard } from "@/components/collection-card";
import { CreatorCard } from "@/components/creator-card";
import { ActivityFeed } from "@/components/activity-feed";
import { SectionHeading } from "@/components/section-heading";
import { GenerativeArt } from "@/components/generative-art";
import { Countdown } from "@/components/countdown";
import { VerifiedSeal } from "@/components/verified-seal";
import { Avatar } from "@/components/avatar";
import { BrandMark } from "@/components/logo";
import { formatUct, formatUctNumber } from "@/lib/shared/money";
import { compactNumber } from "@/lib/shared/format";
import { getSessionPubkey } from "@/lib/server/auth";
import { runMaintenance } from "@/lib/server/maintenance";
import { getHomeData } from "@/lib/server/stats";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  await runMaintenance();
  let viewer: string | null = null;
  try {
    viewer = await getSessionPubkey();
  } catch {
    viewer = null;
  }
  const data = await getHomeData(viewer);
  const { stats } = data;
  const hero = data.featured[0] ?? null;
  const second = data.featured[1] ?? null;
  const third = data.featured[2] ?? null;
  const heroListing = hero?.listing;
  const heroIsAuction = heroListing?.saleType === "auction";

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/25 to-transparent" />
        <div className="mx-auto max-w-7xl px-5 pb-16 pt-14 sm:px-8 sm:pb-24 sm:pt-20">
          <div className="grid items-center gap-14 lg:grid-cols-[1.06fr_0.94fr] lg:gap-16">
            <div className="animate-fade-up">
              <div className="mb-7 flex items-center gap-3">
                <span className="h-px w-9 bg-primary/50" />
                <span className="eyebrow text-primary/85">The collectibles marketplace for Unicity</span>
              </div>
              <h1 className="display text-[3.3rem] leading-[0.96] text-foreground sm:text-[4.6rem] lg:text-[5.2rem]">
                Art that carries
                <br />
                its own{" "}
                <span className="display-italic text-gradient">provenance</span>.
              </h1>
              <p className="mt-7 max-w-xl text-[16px] leading-relaxed text-muted-foreground sm:text-[17px]">
                Frani Mint is a self-custodial studio and marketplace for digital collectibles on Unicity. Create
                editions with permanent metadata, collect work you believe in, and settle every sale in UCT with a
                provenance record anyone can verify.
              </p>
              <div className="mt-9 flex flex-wrap items-center gap-3">
                <Button asChild size="lg" className="gap-2">
                  <Link href="/explore">
                    Explore the collection <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="gap-2">
                  <Link href="/create">
                    Start creating <Sparkles className="h-4 w-4 text-primary" />
                  </Link>
                </Button>
              </div>
              <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-2">
                  <Wallet className="h-3.5 w-3.5 text-primary/80" /> Self-custodial Unicity wallet
                </span>
                <span className="inline-flex items-center gap-2">
                  <Coins className="h-3.5 w-3.5 text-primary/80" /> Direct UCT settlement
                </span>
                <span className="inline-flex items-center gap-2">
                  <Fingerprint className="h-3.5 w-3.5 text-primary/80" /> Signed provenance certificates
                </span>
              </div>
            </div>

            {/* Hero artwork composition */}
            <div className="relative mx-auto w-full max-w-[540px] animate-fade-up [animation-delay:120ms]">
              <div className="pointer-events-none absolute -left-16 -top-16 hidden text-primary/20 sm:block">
                <BrandMark size={150} />
              </div>
              <div className="pointer-events-none absolute -inset-10 rounded-full bg-primary/[0.055] blur-3xl" />

              {hero ? (
                <Link
                  href={`/asset/${hero.id}`}
                  className="group surface-elevated relative block overflow-hidden rounded-[1.75rem] transition-transform duration-500 hover:-translate-y-1"
                >
                  <div className="media-shell relative aspect-[4/5] overflow-hidden">
                    <div className="h-full w-full transition-transform duration-700 group-hover:scale-[1.03]">
                      <NftMedia nft={hero} priority />
                    </div>
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20" />
                    <div className="absolute left-5 top-5 flex flex-wrap gap-2">
                      {data.auctions.some((a) => a.id === hero.id) ? (
                        <Badge variant="live" className="glass-strong gap-1.5 border-primary/35 text-[10px] uppercase tracking-[0.16em]">
                          <span className="status-dot animate-pulse-soft" /> Live auction
                        </Badge>
                      ) : heroListing ? (
                        <Badge variant="secondary" className="glass-strong border-border/70 text-[10px] uppercase tracking-[0.16em]">
                          Featured work
                        </Badge>
                      ) : null}
                      {hero.editionSize > 1 ? (
                        <Badge variant="secondary" className="glass-strong border-border/70 font-mono text-[10px]">
                          Edition {hero.editionNumber} / {hero.editionSize}
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="glass-strong border-border/70 font-mono text-[10px]">
                          1 of 1
                        </Badge>
                      )}
                    </div>
                    <div className="absolute inset-x-5 bottom-5 flex items-end justify-between gap-4">
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-primary">
                          {hero.collectionName}
                          {hero.collectionVerified ? <VerifiedSeal size={12} /> : null}
                        </p>
                        <h2 className="display mt-1.5 line-clamp-2 text-[1.9rem] leading-[1.05] text-white sm:text-[2.15rem]">{hero.name}</h2>
                        <p className="mt-2 flex items-center gap-2 text-xs text-white/75">
                          <Avatar name={hero.creatorName} src={hero.creatorAvatarUrl} seed={hero.creatorPubkey} size={20} />
                          {hero.creatorName}
                          {hero.creatorVerified ? <VerifiedSeal size={12} /> : null}
                        </p>
                      </div>
                      <div className="shrink-0 rounded-2xl border border-white/10 bg-black/45 px-4 py-3 text-right backdrop-blur-xl">
                        <p className="text-[9px] uppercase tracking-[0.16em] text-white/60">
                          {heroListing
                            ? heroIsAuction
                              ? heroListing.highestBidPrice
                                ? "Current bid"
                                : "Starting bid"
                              : "Price"
                            : "Status"}
                        </p>
                        <p className="mt-0.5 font-mono text-lg text-white">
                          {heroListing
                            ? formatUct(heroIsAuction ? heroListing.highestBidPrice ?? heroListing.price : heroListing.price)
                            : "Unlisted"}
                        </p>
                        {heroListing?.expiresAt ? (
                          <p className="mt-0.5 text-[10px] text-white/60">
                            <Countdown target={heroListing.expiresAt} />
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </Link>
              ) : (
                <div className="surface-elevated relative overflow-hidden rounded-[1.75rem]">
                  <div className="media-shell aspect-[4/5] overflow-hidden">
                    <GenerativeArt seed={42} style="meridian" palette="champagne" title="Meridian study" />
                  </div>
                  <div className="absolute inset-x-5 bottom-5 rounded-2xl border border-white/10 bg-black/50 p-4 backdrop-blur-xl">
                    <p className="eyebrow text-primary">The first light</p>
                    <p className="display mt-1 text-3xl text-white">Meridian study</p>
                    <p className="mt-2 text-xs text-white/65">A generative work from the Frani Mint studio.</p>
                  </div>
                </div>
              )}

              {second ? (
                <Link
                  href={`/asset/${second.id}`}
                  className="surface-elevated absolute left-0 top-[44%] z-20 hidden w-36 -translate-x-8 -translate-y-1/2 overflow-hidden rounded-2xl transition-transform duration-500 hover:-translate-y-[53%] sm:block lg:-translate-x-12"
                >
                  <div className="media-shell aspect-square overflow-hidden">
                    <NftMedia nft={second} />
                  </div>
                  <div className="flex items-center justify-between gap-2 p-3">
                    <p className="truncate text-xs font-medium">{second.name}</p>
                    <span className="shrink-0 font-mono text-[10px] text-primary">
                      {second.listing ? formatUct(second.listing.price) : "View"}
                    </span>
                  </div>
                </Link>
              ) : null}

              {third ? (
                <div className="surface-elevated absolute -right-4 -top-8 hidden w-36 overflow-hidden rounded-2xl lg:block">
                  <div className="media-shell aspect-square overflow-hidden">
                    <NftMedia nft={third} />
                  </div>
                  <div className="px-3 py-2.5">
                    <p className="truncate text-[11px] font-medium">{third.name}</p>
                    <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">{third.creatorName}</p>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {/* Metrics */}
        <div className="border-y border-border/60 bg-card/25">
          <div className="mx-auto grid max-w-7xl grid-cols-2 gap-y-8 px-5 py-9 sm:grid-cols-4 sm:px-8">
            {[
              { value: compactNumber(stats.works), label: "Signed works", note: "Every work is signed at mint on Unicity." },
              { value: compactNumber(stats.collections), label: "Collections", note: "Collections are curated and artist-led." },
              { value: compactNumber(stats.creators), label: "Studios", note: "Independent studios are publishing here." },
              {
                value: stats.volume === "0" ? "0" : `${formatUctNumber(stats.volume, 2)}`,
                label: "UCT volume",
                note: "Total value settled directly in UCT to date.",
              },
            ].map((metric, i) => (
              <div key={metric.label} className={i > 0 ? "sm:border-l sm:border-border/60 sm:pl-8" : ""}>
                <p className="editorial-number text-[2rem] leading-none text-foreground sm:text-[2.4rem]">
                  {metric.value}
                </p>
                <p className="mt-2 text-xs font-medium text-foreground/85">{metric.label}</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">{metric.note}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Live auctions */}
      {data.auctions.length > 0 ? (
        <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
          <SectionHeading
            eyebrow="On the block"
            title="Live auctions, settled on Unicity."
            description="Bid in real time with your Unicity wallet. When the final bid lands, the winner completes payment in UCT and the work transfers with a countersigned record."
            action={{ href: "/auctions", label: "View all auctions" }}
          />
          <div className="stagger grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.auctions.slice(0, 6).map((item, index) => (
              <NftCard key={item.id} nft={item} priority={index < 2} />
            ))}
            {data.auctions.length < 3 ? (
              <div className="surface relative flex flex-col justify-between overflow-hidden p-6">
                <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-primary/10 blur-3xl" />
                <div>
                  <Badge variant="outline" className="border-primary/25 text-primary/85">Auction notes</Badge>
                  <h3 className="display mt-4 text-3xl leading-tight text-foreground">How a Frani Mint auction settles.</h3>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    Bidding is signed by your wallet and costs nothing until you win. Bids in the final five minutes
                    extend the clock by five minutes, and the winning collector has twenty-four hours to complete
                    payment in UCT.
                  </p>
                </div>
                <div className="mt-6 space-y-2.5 border-t border-border/60 pt-4 text-xs text-muted-foreground">
                  <p className="flex items-center gap-2"><span className="status-dot" /> Reserve and buyout supported.</p>
                  <p className="flex items-center gap-2"><span className="status-dot" /> Creator royalties paid at settlement.</p>
                  <Link href="/auctions" className="inline-flex items-center gap-1.5 pt-1 text-sm font-medium text-primary hover:text-foreground">
                    Read the auction overview <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* Collections */}
      {data.collections.length > 0 ? (
        <section className="border-t border-border/50">
          <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
            <SectionHeading
              eyebrow="Curated and artist-led"
              title="Collections with a point of view."
              description="Each collection is a distinct body of work with its own creator, royalty terms, and trait structure. Browse the floors, follow the studios, and collect from the worlds that speak to you."
              action={{ href: "/collections", label: "Browse collections" }}
            />
            <div className="stagger grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {data.collections.slice(0, 6).map((collection) => (
                <CollectionCard key={collection.id} collection={collection} />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* Selected works */}
      <section className="border-t border-border/50">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
          <SectionHeading
            eyebrow="Selected works"
            title="Pieces worth a closer look."
            description="Freshly minted works and quiet favorites from across the marketplace. Every listing opens into full trait metadata, provenance, and a direct path to the artist."
            action={{ href: "/explore", label: "Explore all works" }}
          />
          {data.recent.length > 0 ? (
            <div className="stagger grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {data.recent.slice(0, 8).map((nft, i) => (
                <NftCard key={nft.id} nft={nft} priority={i < 4} />
              ))}
            </div>
          ) : (
            <div className="rounded-3xl border border-dashed border-border/70 bg-card/40 px-8 py-16 text-center">
              <p className="display text-2xl text-foreground">The gallery is opening.</p>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                The first works are being minted now. Create a piece or follow the studio to see new releases as they arrive.
              </p>
              <Button asChild className="mt-6 gap-2">
                <Link href="/create">Mint the first work <ArrowRight className="h-4 w-4" /></Link>
              </Button>
            </div>
          )}
        </div>
      </section>

      {/* How it works / provenance */}
      <section className="border-t border-border/50 bg-[#0c0b09]/70" id="how-it-works">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
          <div className="grid gap-14 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
            <div>
              <p className="eyebrow mb-4">The Frani Mint standard</p>
              <h2 className="display text-[2.3rem] leading-[1.06] text-foreground sm:text-[3.1rem]">
                A marketplace built for work that should outlast the feed.
              </h2>
              <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-muted-foreground">
                Collectibles deserve more than a transaction hash and a thumbnail. Frani Mint pairs the Unicity wallet
                with a signed registry record, so every piece carries its creator, edition, metadata, and complete chain
                of ownership wherever it goes.
              </p>
              <div className="mt-9 space-y-6">
                {[
                  {
                    icon: Sparkles,
                    title: "Create with ownership built in",
                    body: "Mint single works or numbered editions with uploaded art, generative compositions, or AI-assisted images. Each token receives a unique metadata digest and a creator signature over the manifest.",
                  },
                  {
                    icon: Gavel,
                    title: "Trade in the format that fits",
                    body: "List immediately at a fixed price, open a timed auction with an optional reserve and buyout, or invite offers from collectors. Every checkout spells out the exact UCT legs before anything is signed.",
                  },
                  {
                    icon: BadgeCheck,
                    title: "Settle with verifiable provenance",
                    body: "The buyer signs the payment receipt, the seller's authorization remains attached, and the Frani Mint registry countersigns the transfer. Anyone can verify a certificate without trusting the website interface.",
                  },
                ].map((item) => (
                  <div key={item.title} className="flex gap-4">
                    <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/[0.08] text-primary">
                      <item.icon className="h-4 w-4" />
                    </span>
                    <div>
                      <h3 className="text-[15px] font-medium text-foreground">{item.title}</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-9 flex flex-wrap gap-3">
                <Button asChild variant="outline" className="gap-2">
                  <Link href="/docs#provenance">Read the provenance model <ArrowUpRight className="h-3.5 w-3.5" /></Link>
                </Button>
                <Button asChild variant="ghost" className="gap-2">
                  <Link href="/verify">Verify a certificate <Fingerprint className="h-3.5 w-3.5" /></Link>
                </Button>
              </div>
            </div>

            <div className="relative">
              <div className="pointer-events-none absolute -inset-8 rounded-[2rem] bg-primary/[0.04] blur-2xl" />
              <div className="surface-elevated relative overflow-hidden rounded-[1.75rem] p-6 sm:p-8">
                <div className="flex items-center justify-between gap-4 border-b border-border/60 pb-5">
                  <div className="flex items-center gap-3">
                    <BrandMark size={34} className="text-primary" />
                    <div>
                      <p className="text-sm font-medium text-foreground">Provenance certificate</p>
                      <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">franimint-cert/1 · testnet2</p>
                    </div>
                  </div>
                  <Badge variant={hero ? "success" : "muted"} className="gap-1.5">
                    <ShieldCheck className="h-3 w-3" /> {hero ? "Registry signed" : "Sample layout"}
                  </Badge>
                </div>
                <div className="mt-5 grid gap-4 sm:grid-cols-[152px_1fr]">
                  <div className="media-shell aspect-square overflow-hidden rounded-2xl border border-border/70">
                    <GenerativeArt seed={(hero?.artSeed ?? 2317) + 11} style={hero?.artStyle ?? "aperture"} palette={hero?.artPalette ?? "champagne"} title={hero?.name ?? "Certificate study"} />
                  </div>
                  <div className="space-y-3 text-xs">
                    <div className="flex items-start justify-between gap-4 border-b border-border/50 pb-2.5">
                      <span className="text-muted-foreground">Work</span>
                      <span className="text-right font-medium text-foreground">{hero?.name ?? "Meridian study"}</span>
                    </div>
                    <div className="flex items-start justify-between gap-4 border-b border-border/50 pb-2.5">
                      <span className="text-muted-foreground">Creator signature</span>
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-primary">
                        <BadgeCheck className="h-3 w-3" /> {hero ? "verified" : "after first mint"}
                      </span>
                    </div>
                    <div className="flex items-start justify-between gap-4 border-b border-border/50 pb-2.5">
                      <span className="text-muted-foreground">Metadata digest</span>
                      <span className="truncate font-mono text-[11px] text-foreground">
                        {hero ? `${hero.metadataHash.slice(0, 18)}…` : "Awaiting the first mint"}
                      </span>
                    </div>
                    <div className="flex items-start justify-between gap-4 border-b border-border/50 pb-2.5">
                      <span className="text-muted-foreground">Ownership chain</span>
                      <span className="font-mono text-[11px] text-foreground">{hero ? "mint → current" : "awaiting first mint"}</span>
                    </div>
                    <div className="flex items-start justify-between gap-4">
                      <span className="text-muted-foreground">Settlement</span>
                      <span className="font-mono text-[11px] text-foreground">UCT · testnet2</span>
                    </div>
                  </div>
                </div>
                <div className="mt-5 rounded-2xl border border-border/60 bg-background/50 p-4 font-mono text-[10.5px] leading-relaxed text-muted-foreground">
                  <p className="text-primary/90">franimint-cert/1 · Unicity testnet2</p>
                  <p className="mt-1 flex items-center gap-2">
                    <span className="text-foreground/70">creator</span>{" "}
                    <span className="truncate">{hero ? `${hero.creatorAddress.slice(0, 44)}…` : "No creator minted yet"}</span>
                  </p>
                  <p className="mt-2 text-foreground/60">
                    Verified offline with the registry public key published at /api/registry.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Creators */}
      {data.creators.length >= 3 ? (
        <section className="border-t border-border/50">
          <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
            <SectionHeading
              eyebrow="The studios"
              title="Meet the artists shaping the catalogue."
              description="Independent creators building bodies of work on Unicity. Follow a studio to keep its releases close, or open its profile to read the story behind the practice."
              action={{ href: "/creators", label: "View all creators" }}
            />
            <div className="stagger grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {data.creators.map((creator) => (
                <CreatorCard key={creator.chainPubkey} creator={creator} />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* Activity + trust */}
      <section className="border-t border-border/50">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
          <div className="grid gap-12 lg:grid-cols-[1.15fr_0.85fr]">
            <div>
              <SectionHeading
                eyebrow="Live from the market"
                title="What is moving right now."
                description="Mints, listings, bids, offers, and settled sales appear here as they happen, so the rhythm of the marketplace stays visible."
                action={{ href: "/activity", label: "Open activity" }}
                className="mb-6"
              />
              <div className="surface p-4 sm:p-6">
                <ActivityFeed items={data.activity.slice(0, 8)} />
              </div>
            </div>
            <div className="flex flex-col justify-between gap-6">
              <div className="surface relative overflow-hidden p-7">
                <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-primary/10 blur-3xl" />
                <p className="eyebrow mb-4">The Unicity advantage</p>
                <h3 className="display text-3xl leading-tight text-foreground">
                  Your keys. Your work. Your record.
                </h3>
                <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                  Every wallet on Frani Mint is self-custodial. The browser holds your encrypted key material, while
                  ownership, listings, and provenance live in a shared registry that any collector can inspect.
                </p>
                <div className="mt-6 space-y-3 text-sm">
                  {[
                    "Real UCT transfers for every sale and royalty split.",
                    "Creator royalties paid in the same checkout, not promised later.",
                    "Cryptographically signed sign-in and creation manifests.",
                    "Downloadable certificate verification with a public registry key.",
                  ].map((line) => (
                    <div key={line} className="flex items-start gap-2.5 text-muted-foreground">
                      <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span className="leading-relaxed">{line}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="surface flex items-center gap-4 p-6">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-border/70 bg-background/50 text-primary">
                  <Fingerprint className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">Already holding a certificate?</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Drop in a certificate file or an asset ID to verify its signatures and ownership history.
                  </p>
                  <Link href="/verify" className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary hover:text-foreground">
                    Verify now <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t border-border/50">
        <div className="relative mx-auto max-w-7xl overflow-hidden px-5 py-20 sm:px-8 sm:py-28">
          <div className="surface-elevated relative overflow-hidden rounded-[2rem] px-6 py-14 text-center sm:px-16 sm:py-20">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(213,193,154,0.13),transparent_62%)]" />
            <div className="pointer-events-none absolute inset-0 opacity-[0.18] [background-image:linear-gradient(to_right,rgba(213,193,154,0.18)_1px,transparent_1px),linear-gradient(to_bottom,rgba(213,193,154,0.18)_1px,transparent_1px)] [background-size:64px_64px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_72%)]" />
            <div className="relative">
              <BrandMark size={46} className="mx-auto text-primary" />
              <p className="eyebrow mt-6">Open for artists and collectors</p>
              <h2 className="display mx-auto mt-4 max-w-2xl text-[2.4rem] leading-[1.06] text-foreground sm:text-[3.2rem]">
                Give your work the room and the record it deserves.
              </h2>
              <p className="mx-auto mt-5 max-w-xl text-[15px] leading-relaxed text-muted-foreground">
                Set up a Unicity wallet in under a minute, publish a collection, and meet collectors who care about
                where a piece came from. No application form, no listing approval, no hidden middleman.
              </p>
              <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
                <Button asChild size="lg" className="gap-2">
                  <Link href="/create">Create a work <ArrowRight className="h-4 w-4" /></Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link href="/explore">Browse the marketplace</Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
