import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Coins,
  Fingerprint,
  Gavel,
  KeyRound,
  Layers,
  ShieldCheck,
  Sparkles,
  Terminal,
  Timer,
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
import { ApertureOrnament } from "@/components/aperture-ornament";
import { formatUct, formatUctNumber } from "@/lib/shared/money";
import { compactNumber } from "@/lib/shared/format";
import { getSessionPubkey } from "@/lib/server/auth";
import { runMaintenance } from "@/lib/server/maintenance";
import { getHomeData } from "@/lib/server/stats";
import { APP_URL } from "@/lib/shared/constants";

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
  const heroIsLiveAuction = hero ? data.auctions.some((a) => a.id === hero.id) : false;
  const miniWork = second ?? third ?? null;
  const heroPriceHeading = heroListing
    ? heroIsAuction
      ? heroListing.highestBidPrice
        ? "Current bid"
        : "Starting bid"
      : "Price"
    : "Status";
  const heroPriceValue = heroListing
    ? formatUct(heroIsAuction ? heroListing.highestBidPrice ?? heroListing.price : heroListing.price)
    : hero
      ? "Unlisted"
      : "Opening soon";

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/30 to-transparent" />
        <div className="pointer-events-none absolute -left-40 top-10 h-[30rem] w-[30rem] rounded-full bg-petrol/[0.09] blur-3xl aurora-drift-b" />
        <div className="pointer-events-none absolute right-[-10%] top-[-6rem] h-[34rem] w-[34rem] rounded-full bg-plum/[0.12] blur-3xl aurora-drift-c" />
        <div className="pointer-events-none absolute left-1/3 top-1/2 h-[22rem] w-[22rem] rounded-full bg-champagne/[0.06] blur-3xl aurora-drift-a" />
        <div className="mx-auto max-w-7xl px-5 pb-16 pt-14 sm:px-8 sm:pb-24 sm:pt-20">
          <div className="grid items-center gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-12 xl:gap-16">
            <div className="animate-fade-up">
              <div className="mb-7 flex items-center gap-3">
                <span className="h-px w-10 bg-gradient-to-r from-primary via-ember/80 to-transparent" />
                <span className="h-1 w-1 rotate-45 bg-primary" />
                <span className="eyebrow text-primary/90">The collectibles marketplace for Unicity</span>
              </div>
              <h1 className="display text-[3.3rem] leading-[0.96] text-foreground sm:text-[4.6rem] lg:text-[3.5rem] xl:text-[4.4rem]">
                Art that carries
                <br />
                its own{" "}
                <span className="display-italic text-gradient text-[1.08em] leading-[0.9]">provenance</span>.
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

            {/* Hero gallery wall */}
            <div className="crop-marks relative w-full min-w-0 animate-fade-up p-2 [animation-delay:120ms] sm:p-3">
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-primary/[0.11]">
                <ApertureOrnament size={640} />
              </div>
              <div className="pointer-events-none absolute -left-16 top-1/4 h-64 w-64 rounded-full bg-petrol/[0.2] blur-3xl aurora-drift-b" />
              <div className="pointer-events-none absolute -right-16 bottom-6 h-72 w-72 rounded-full bg-ember/[0.2] blur-3xl aurora-drift-c" />
              <div className="pointer-events-none absolute -inset-4 rounded-[3rem] bg-[radial-gradient(circle_at_50%_40%,rgba(213,193,154,0.13),transparent_62%)] blur-2xl" />

              <div className="relative grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,0.66fr)]">
                {/* Main featured work, anchored to one side */}
                {hero ? (
                  <Link
                    href={`/asset/${hero.id}`}
                    className="gilded-frame group surface-elevated relative block min-w-0 self-start overflow-hidden rounded-[1.75rem] transition-transform duration-500 hover:-translate-y-1"
                  >
                    <div className="media-shell relative aspect-[4/5] overflow-hidden sm:aspect-[5/7]">
                      <div className="h-full w-full transition-transform duration-700 group-hover:scale-[1.03]">
                        <NftMedia nft={hero} priority />
                      </div>
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/25" />
                      <div
                        className="pointer-events-none absolute inset-0 opacity-60 mix-blend-screen"
                        style={{
                          background:
                            "radial-gradient(90% 65% at 18% 100%, rgb(var(--card-accent-soft, 240 226 196) / 0.24), transparent 68%)",
                        }}
                      />
                      <div className="absolute left-4 top-4 flex flex-wrap gap-2">
                        {heroIsLiveAuction ? (
                          <Badge variant="live" className="gap-1.5 border-ember/45 bg-[#1d110f]/65 px-2.5 text-[10px] uppercase tracking-[0.14em] text-ember-light backdrop-blur-md">
                            <span className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-ember-light" /> Live auction
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="border-white/20 bg-black/45 px-2.5 text-[10px] uppercase tracking-[0.14em] text-white/90 backdrop-blur-md">
                            Featured work
                          </Badge>
                        )}
                        <Badge variant="outline" className="border-white/20 bg-black/45 font-mono text-[10px] text-white/90 backdrop-blur-md">
                          {hero.editionSize > 1 ? `Edition ${hero.editionNumber} / ${hero.editionSize}` : "1 of 1"}
                        </Badge>
                      </div>
                      <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3 sm:inset-x-5 sm:bottom-5">
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-[#ecd2a0]">
                            {hero.collectionName}
                            {hero.collectionVerified ? <VerifiedSeal size={12} /> : null}
                          </p>
                          <h2 className="display mt-1.5 line-clamp-2 text-[1.6rem] leading-[1.04] text-white sm:text-[1.75rem] xl:text-[2.1rem]">
                            {hero.name}
                          </h2>
                          <p className="mt-2 flex items-center gap-2 text-xs text-white/80">
                            <Avatar name={hero.creatorName} src={hero.creatorAvatarUrl} seed={hero.creatorPubkey} size={20} />
                            <span className="truncate">{hero.creatorName}</span>
                            {hero.creatorVerified ? <VerifiedSeal size={12} /> : null}
                          </p>
                        </div>
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/25 bg-black/35 text-white backdrop-blur-md transition-colors group-hover:border-white/50 group-hover:bg-white group-hover:text-foreground">
                          <ArrowUpRight className="h-4 w-4" />
                        </span>
                      </div>
                    </div>
                  </Link>
                ) : (
                  <div className="gilded-frame surface-elevated relative min-w-0 self-start overflow-hidden rounded-[1.75rem]">
                    <div className="media-shell relative aspect-[4/5] overflow-hidden">
                      <GenerativeArt seed={42} style="meridian" palette="champagne" title="Meridian study" />
                    </div>
                    <div className="absolute inset-x-5 bottom-5 rounded-2xl border border-white/15 bg-black/55 p-4 backdrop-blur-xl">
                      <p className="eyebrow text-[#ecd2a0]">The first light</p>
                      <p className="display mt-1 text-3xl text-white">Meridian study</p>
                      <p className="mt-2 text-xs text-white/70">A generative work from the Frani Mint studio.</p>
                    </div>
                  </div>
                )}

                {/* Gallery dossier on the opposite side */}
                <div className="grid min-w-0 grid-cols-2 gap-3 sm:flex sm:flex-col">
                  <div className="surface relative col-span-2 overflow-hidden p-4 sm:col-span-1">
                    <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-primary/15 blur-2xl" />
                    <div className="relative flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
                      <div className="min-w-0">
                        <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                          {heroPriceHeading}
                        </p>
                        <p className="mt-1.5 whitespace-nowrap font-mono text-[1.5rem] font-medium leading-none text-foreground xl:text-[1.7rem]">
                          {heroPriceValue}
                        </p>
                      </div>
                      {heroListing?.expiresAt ? (
                        <div className="shrink-0 text-right">
                          <p className="flex items-center justify-end gap-1 text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
                            <Timer className="h-3 w-3" /> Ends in
                          </p>
                          <p className="mt-1 font-mono text-[11px] text-foreground">
                            <Countdown target={heroListing.expiresAt} />
                          </p>
                        </div>
                      ) : null}
                    </div>
                    <div className="relative mt-3 flex flex-wrap items-center gap-1.5">
                      {heroIsLiveAuction ? (
                        <Badge variant="live" className="gap-1.5">
                          <span className="status-dot animate-pulse-soft" /> Live auction
                        </Badge>
                      ) : heroListing ? (
                        <Badge variant="secondary">Fixed price</Badge>
                      ) : (
                        <Badge variant="muted">{hero ? "Not listed" : "Opening soon"}</Badge>
                      )}
                      {hero ? (
                        <Badge variant="outline" className="border-primary/25 text-[10px] text-primary/90">
                          {hero.editionSize > 1 ? `Edition ${hero.editionNumber} / ${hero.editionSize}` : "1 of 1"}
                        </Badge>
                      ) : null}
                    </div>
                    {hero ? (
                      <Link
                        href={`/asset/${hero.id}`}
                        className="relative mt-3.5 inline-flex items-center gap-1.5 text-xs font-medium text-primary transition-colors hover:text-foreground"
                      >
                        Open the work <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    ) : null}
                  </div>

                  {miniWork ? (
                    <Link
                      href={`/asset/${miniWork.id}`}
                      className="gilded-frame group surface-elevated relative col-span-2 flex min-h-0 flex-col overflow-hidden rounded-2xl transition-transform duration-500 hover:-translate-y-0.5 sm:col-span-1 sm:flex-1"
                    >
                      <div className="media-shell relative aspect-[16/9] w-full overflow-hidden sm:aspect-auto sm:min-h-0 sm:flex-1">
                        <div className="h-full w-full transition-transform duration-700 group-hover:scale-[1.04]">
                          <NftMedia nft={miniWork} />
                        </div>
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                        <span className="absolute left-3 top-3 rounded-full border border-white/20 bg-black/45 px-2 py-0.5 text-[9px] uppercase tracking-[0.14em] text-white/85 backdrop-blur-md">
                          Next on the wall
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center justify-between gap-2 p-3">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium text-foreground">{miniWork.name}</p>
                          <p className="mt-0.5 truncate text-[10px] text-muted-foreground">{miniWork.creatorName}</p>
                        </div>
                        <span className="shrink-0 font-mono text-[10px] text-primary">
                          {miniWork.listing
                            ? formatUct(miniWork.listing.highestBidPrice ?? miniWork.listing.price)
                            : "View"}
                        </span>
                      </div>
                    </Link>
                  ) : (
                    <div className="surface col-span-2 flex flex-col justify-center gap-2 p-4 sm:col-span-1 sm:flex-1">
                      <Sparkles className="h-4 w-4 text-primary" />
                      <p className="display text-lg leading-tight text-foreground">More work is on its way.</p>
                      <p className="text-[11px] leading-relaxed text-muted-foreground">
                        The first collection is being prepared for the gallery wall.
                      </p>
                    </div>
                  )}

                  <div className="surface col-span-2 flex items-center gap-2.5 px-3.5 py-3 sm:col-span-1 lg:hidden xl:flex">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-petrol/35 bg-petrol/[0.08] text-petrol">
                      <ShieldCheck className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-foreground">Registry countersigned</p>
                      <p className="truncate font-mono text-[9px] text-muted-foreground">
                        {hero ? `franimint-cert/1 · ${hero.metadataHash.slice(0, 12)}…` : "franimint-cert/1 · testnet2"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Metrics */}
        <div className="relative border-y border-primary/15 bg-[linear-gradient(90deg,rgba(124,75,107,0.09),rgba(255,253,248,0.68)_28%,rgba(255,253,248,0.68)_72%,rgba(46,127,122,0.1))] shadow-[inset_0_1px_0_rgba(255,255,255,0.7),inset_0_-1px_0_rgba(255,255,255,0.5)]">
          <div className="twill pointer-events-none absolute inset-0 opacity-70" />
          <div className="relative mx-auto grid max-w-7xl grid-cols-2 gap-y-8 px-5 py-10 sm:grid-cols-4 sm:px-8">
            {[
              { value: compactNumber(stats.works), label: "Signed works", note: "Every work is signed at mint on Unicity.", tone: "bg-primary shadow-[0_0_0_3px_rgba(124,83,41,0.14)]" },
              { value: compactNumber(stats.collections), label: "Collections", note: "Collections are curated and artist-led.", tone: "bg-petrol shadow-[0_0_0_3px_rgba(46,127,122,0.14)]" },
              { value: compactNumber(stats.creators), label: "Studios", note: "Independent studios are publishing here.", tone: "bg-ember shadow-[0_0_0_3px_rgba(184,115,106,0.16)]" },
              {
                value: stats.volume === "0" ? "0" : `${formatUctNumber(stats.volume, 2)}`,
                label: "UCT volume",
                note: "Total value settled directly in UCT to date.",
                tone: "bg-plum shadow-[0_0_0_3px_rgba(124,75,107,0.14)]",
              },
            ].map((metric, i) => (
              <div key={metric.label} className={i > 0 ? "sm:border-l sm:border-primary/15 sm:pl-8" : ""}>
                <p className="flex items-center gap-2.5">
                  <span className={`h-1.5 w-1.5 rounded-full ${metric.tone}`} />
                  <span className="editorial-number text-[2.4rem] leading-none text-foreground sm:text-[2.9rem]">
                    {metric.value}
                  </span>
                </p>
                <p className="mt-2.5 text-xs font-medium text-foreground/85">{metric.label}</p>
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
            title="Live auctions,"
            accent="settled on Unicity."
            description="Bid in real time with your Unicity wallet. When the final bid lands, the winner completes payment in UCT and the work transfers with a countersigned record."
            action={{ href: "/auctions", label: "View all auctions" }}
          />
          <div className="stagger grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.auctions.slice(0, 6).map((item, index) => (
              <NftCard key={item.id} nft={item} priority={index < 2} />
            ))}
            {data.auctions.length < 3 ? (
              <div className="surface gilded-frame relative flex flex-col justify-between overflow-hidden p-6">
                <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-plum/20 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-20 -left-16 h-48 w-48 rounded-full bg-petrol/15 blur-3xl" />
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
        <section className="relative border-t border-border/40">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_85%_10%,rgba(124,75,107,0.09),transparent_52%),radial-gradient(ellipse_at_10%_90%,rgba(46,127,122,0.07),transparent_50%)]" />
          <div className="relative mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
            <SectionHeading
              eyebrow="Curated and artist-led"
              title="Collections with"
              accent="a point of view."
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
            title="Pieces worth"
            accent="a closer look."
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
      <section
        className="relative border-t border-border/60 bg-[radial-gradient(ellipse_at_15%_10%,rgba(124,75,107,0.11),transparent_48%),radial-gradient(ellipse_at_88%_75%,rgba(46,127,122,0.1),transparent_50%),linear-gradient(180deg,rgba(255,253,248,0.62),rgba(235,228,214,0.7))]"
        id="how-it-works"
      >
        <div className="twill pointer-events-none absolute inset-0 opacity-60" />
        <div className="relative mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
          <div className="grid gap-14 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
            <div>
              <p className="mb-4 inline-flex items-center gap-2.5">
                <span className="h-px w-8 bg-gradient-to-r from-primary via-ember/80 to-petrol/85" />
                <span className="h-1 w-1 rotate-45 bg-primary/90" />
                <span className="eyebrow">The Frani Mint standard</span>
              </p>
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
                    tone: "border-primary/35 bg-[linear-gradient(145deg,rgba(213,169,108,0.22),rgba(213,169,108,0.06))] text-primary shadow-[0_10px_24px_-16px_rgba(124,83,41,0.5)]",
                    title: "Create with ownership built in",
                    body: "Mint single works or numbered editions with uploaded art, generative compositions, or AI-assisted images. Each token receives a unique metadata digest and a creator signature over the manifest.",
                  },
                  {
                    icon: Gavel,
                    tone: "border-ember/40 bg-[linear-gradient(145deg,rgba(184,115,106,0.22),rgba(184,115,106,0.06))] text-ember shadow-[0_10px_24px_-16px_rgba(184,115,106,0.55)]",
                    title: "Trade in the format that fits",
                    body: "List immediately at a fixed price, open a timed auction with an optional reserve and buyout, or invite offers from collectors. Every checkout spells out the exact UCT legs before anything is signed.",
                  },
                  {
                    icon: BadgeCheck,
                    tone: "border-petrol/45 bg-[linear-gradient(145deg,rgba(46,127,122,0.22),rgba(46,127,122,0.06))] text-petrol shadow-[0_10px_24px_-16px_rgba(46,127,122,0.5)]",
                    title: "Settle with verifiable provenance",
                    body: "The buyer signs the payment receipt, the seller's authorization remains attached, and the Frani Mint registry countersigns the transfer. Anyone can verify a certificate without trusting the website interface.",
                  },
                ].map((item) => (
                  <div key={item.title} className="flex gap-4">
                    <span className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border shadow-[inset_0_1px_0_rgba(255,255,255,0.55)] ${item.tone}`}>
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
              <div className="pointer-events-none absolute -inset-8 rounded-[2rem] bg-[radial-gradient(circle_at_30%_20%,rgba(213,193,154,0.12),transparent_55%),radial-gradient(circle_at_80%_80%,rgba(46,127,122,0.14),transparent_55%)] blur-2xl" />
              <div className="surface-elevated gilded-frame relative overflow-hidden rounded-[1.75rem] p-6 sm:p-8">
                <span aria-hidden="true" className="crop-marks-inset pointer-events-none absolute inset-0 rounded-[inherit]" />
                <div className="pointer-events-none absolute -bottom-24 -right-24 text-primary/[0.07]">
                  <ApertureOrnament size={320} spin={false} />
                </div>
                <div className="pointer-events-none absolute -left-20 -top-20 h-52 w-52 rounded-full bg-plum/15 blur-3xl" />
                <div className="relative flex items-center justify-between gap-4 border-b border-border/60 pb-5">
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
                <div className="relative mt-5 grid gap-4 sm:grid-cols-[152px_1fr]">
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
                <div className="relative mt-5 rounded-2xl border border-primary/20 bg-[linear-gradient(135deg,rgba(46,127,122,0.09),rgba(255,253,248,0.86)_46%,rgba(124,75,107,0.1))] p-4 font-mono text-[10.5px] leading-relaxed text-muted-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_12px_30px_-24px_rgba(58,40,18,0.35)]">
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

      {/* Agent access */}
      <section className="relative overflow-hidden border-t border-border/50">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_12%_18%,rgba(46,127,122,0.09),transparent_50%),radial-gradient(ellipse_at_88%_82%,rgba(124,75,107,0.1),transparent_50%)]" />
        <div className="relative mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
          <div className="grid gap-14 lg:grid-cols-[1.02fr_0.98fr] lg:items-center lg:gap-16">
            <div className="min-w-0">
              <p className="mb-4 inline-flex items-center gap-2.5">
                <span className="h-px w-8 bg-gradient-to-r from-primary via-ember/80 to-petrol/85" />
                <span className="h-1 w-1 rotate-45 bg-primary/90" />
                <span className="eyebrow">For the agentic internet</span>
              </p>
              <h2 className="display text-[2.2rem] leading-[1.06] text-foreground sm:text-[2.9rem]">
                Bearer collectibles that{" "}
                <span className="display-italic text-foil text-[1.08em] leading-[0.9]">software can verify</span>.
              </h2>
              <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-muted-foreground">
                Unicity is built for autonomous agents and the people who operate them. Every Frani Mint work exposes
                the same machine-readable record to a collector, a curator, or an agent: JSON discovery, a signed
                provenance certificate, an offline verifier, and wallet-native UCT settlement without a custodian.
              </p>
              <div className="mt-8 space-y-5">
                {[
                  {
                    icon: Layers,
                    tone: "border-primary/35 bg-[linear-gradient(145deg,rgba(213,169,108,0.22),rgba(213,169,108,0.06))] text-primary",
                    title: "A machine-readable catalogue and manifest",
                    body: "Every work, listing, bid, certificate, and platform statistic is available as JSON through a documented public API, indexed by /api/agent and /llms.txt.",
                  },
                  {
                    icon: Terminal,
                    tone: "border-petrol/45 bg-[linear-gradient(145deg,rgba(46,127,122,0.22),rgba(46,127,122,0.06))] text-petrol",
                    title: "Verification that does not need this website",
                    body: "A standalone script checks creator manifests, metadata and media digests, ownership transfers, and registry countersignatures against the published public key.",
                  },
                  {
                    icon: KeyRound,
                    tone: "border-ember/40 bg-[linear-gradient(145deg,rgba(184,115,106,0.22),rgba(184,115,106,0.06))] text-ember",
                    title: "Self-custodial signing for humans and agents",
                    body: "Agents hold their own Unicity key material and sign the same challenge, listing, bid, and payment receipt payloads as a browser wallet. No unsigned instruction is accepted.",
                  },
                ].map((item) => (
                  <div key={item.title} className="flex gap-4">
                    <span className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border shadow-[inset_0_1px_0_rgba(255,255,255,0.55)] ${item.tone}`}>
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
                <Button asChild className="gap-2">
                  <Link href="/agents">
                    Explore agent access <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild variant="outline" className="gap-2">
                  <a href="/api/agent" target="_blank" rel="noreferrer">
                    Open the manifest <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </Button>
              </div>
            </div>

            <div className="crop-marks relative mx-auto w-full min-w-0 max-w-[540px] p-3">
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-primary/[0.12]">
                <ApertureOrnament size={520} />
              </div>
              <div className="pointer-events-none absolute -right-16 top-6 h-56 w-56 rounded-full bg-plum/[0.18] blur-3xl aurora-drift-c" />
              <div className="pointer-events-none absolute -left-14 bottom-0 h-56 w-56 rounded-full bg-petrol/[0.16] blur-3xl aurora-drift-b" />
              <div className="gilded-frame surface-elevated relative overflow-hidden rounded-[1.75rem] p-5 sm:p-7">
                <div className="flex items-center justify-between gap-3 border-b border-border/70 pb-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/35 bg-[linear-gradient(145deg,rgba(247,234,210,0.95),rgba(228,201,156,0.8))] text-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
                      <Terminal className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-medium text-foreground">Agent access</p>
                      <p className="font-mono text-[10px] text-muted-foreground">GET /api/agent</p>
                    </div>
                  </div>
                  <Badge variant="success" className="gap-1.5">
                    <span className="status-dot" /> Public reads
                  </Badge>
                </div>
                <div className="mt-5 flex items-center gap-2 rounded-xl border border-primary/20 bg-[linear-gradient(135deg,rgba(46,127,122,0.09),rgba(255,253,248,0.88)_46%,rgba(124,75,107,0.09))] px-3.5 py-2.5 font-mono text-[11px] text-muted-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]">
                  <span className="text-primary">$</span>
                  <span className="truncate text-foreground/80">curl -s {APP_URL}/api/agent</span>
                </div>
                <pre className="mt-4 overflow-x-auto rounded-xl border border-border/70 bg-card/70 p-4 font-mono text-[11px] leading-[1.8] text-foreground/80">
                  <code>{`{
  "schema": "franimint-agent/1",
  "network": "testnet2",
  "settlement": "UCT",
  "capabilities": [
    "discover", "verify-certificates",
    "offline-verification", "agent-assets-category"
  ],
  "certificate": "franimint-cert/1"
}`}</code>
                </pre>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  <div className="rounded-xl border border-border/70 bg-background/45 px-3.5 py-3">
                    <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Discovery guide</p>
                    <Link href="/agents" className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] text-primary hover:text-foreground">
                      /agents <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  </div>
                  <div className="rounded-xl border border-border/70 bg-background/45 px-3.5 py-3">
                    <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Agent assets</p>
                    <Link href="/collections?category=Agent+assets" className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] text-primary hover:text-foreground">
                      Browse category <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  </div>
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
              title="Meet the artists"
              accent="shaping the catalogue."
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
                title="What is moving"
                accent="right now."
                description="Mints, listings, bids, offers, and settled sales appear here as they happen, so the rhythm of the marketplace stays visible."
                action={{ href: "/activity", label: "Open activity" }}
                className="mb-6"
              />
              <div className="surface p-4 sm:p-6">
                <ActivityFeed items={data.activity.slice(0, 8)} />
              </div>
            </div>
            <div className="flex flex-col justify-between gap-6">
              <div className="surface gilded-frame relative overflow-hidden p-7">
                <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-primary/15 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-24 -left-16 h-48 w-48 rounded-full bg-plum/20 blur-3xl" />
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
              <div className="surface relative flex items-center gap-4 overflow-hidden p-6">
                <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-petrol/15 blur-3xl" />
                <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-petrol/40 bg-[linear-gradient(145deg,rgba(46,127,122,0.22),rgba(46,127,122,0.05))] text-petrol shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_12px_28px_-18px_rgba(46,127,122,0.55)]">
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
          <div className="surface-elevated gilded-frame relative overflow-hidden rounded-[2rem] px-6 py-14 text-center sm:px-16 sm:py-20">
            <span aria-hidden="true" className="crop-marks-inset pointer-events-none absolute inset-0 rounded-[inherit]" />
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_18%_0%,rgba(213,169,108,0.3),transparent_48%),radial-gradient(ellipse_at_86%_18%,rgba(124,75,107,0.2),transparent_48%),radial-gradient(ellipse_at_78%_100%,rgba(46,127,122,0.2),transparent_52%),radial-gradient(ellipse_at_12%_92%,rgba(184,115,106,0.2),transparent_48%)]" />
            <div className="twill pointer-events-none absolute inset-0 opacity-70" />
            <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-primary/[0.14]">
              <ApertureOrnament size={620} />
            </div>
            <div className="pointer-events-none absolute inset-0 opacity-[0.5] [background-image:linear-gradient(to_right,rgba(133,96,50,0.16)_1px,transparent_1px),linear-gradient(to_bottom,rgba(133,96,50,0.16)_1px,transparent_1px)] [background-size:64px_64px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_72%)]" />
            <div className="relative">
              <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-primary/40 bg-[linear-gradient(145deg,rgba(247,234,210,0.95),rgba(228,201,156,0.85))] shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_18px_50px_-24px_rgba(124,83,41,0.6)]">
                <BrandMark size={40} className="text-primary" />
              </span>
              <p className="eyebrow mt-6">Open for artists and collectors</p>
              <h2 className="display mx-auto mt-4 max-w-2xl text-[2.4rem] leading-[1.06] text-foreground sm:text-[3.2rem]">
                Give your work the <span className="display-italic text-foil text-[1.08em] leading-[0.9]">room</span> and
                the record it deserves.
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
