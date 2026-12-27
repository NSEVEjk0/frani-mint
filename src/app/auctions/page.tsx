import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Gavel, Timer } from "lucide-react";
import { NftCard } from "@/components/nft-card";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { formatUct } from "@/lib/shared/money";
import { getSessionPubkey } from "@/lib/server/auth";
import { listNftCards } from "@/lib/server/nfts";
import { getPlatformStats } from "@/lib/server/stats";
import { runMaintenance } from "@/lib/server/maintenance";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Live auctions",
  description:
    "Bid on timed auctions at Frani Mint. Every auction settles on Unicity with real UCT transfers, anti-snipe extensions, and a signed ownership record.",
};

export default async function AuctionsPage() {
  await runMaintenance();
  let viewer: string | null = null;
  try {
    viewer = await getSessionPubkey();
  } catch {
    viewer = null;
  }
  const [active, stats] = await Promise.all([
    listNftCards({ sale: "auction", sort: "ending_soon", limit: 36, viewerPubkey: viewer }),
    getPlatformStats(),
  ]);
  const auctions = active.items.filter((item) => item.listing?.status === "active");
  const leadingBid = auctions.reduce<{ value: string | null; name: string }>((best, item) => {
    const value = item.listing?.highestBidPrice ?? item.listing?.price ?? null;
    if (!value) return best;
    if (!best.value) return { value, name: item.name };
    return Number(value) > Number(best.value) ? { value, name: item.name } : best;
  }, { value: null, name: "" });

  return (
    <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
      <div className="mb-10 grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
        <div>
          <p className="mb-4 inline-flex items-center gap-2.5">
            <span className="h-px w-8 bg-gradient-to-r from-primary via-ember-light/80 to-petrol-light/70" />
            <span className="h-1 w-1 rotate-45 bg-ember-light/90" />
            <span className="eyebrow">Live auctions</span>
          </p>
          <h1 className="display text-[2.5rem] leading-[1.04] text-foreground sm:text-[3.5rem]">
            Bid on timed auctions that
            <br className="hidden sm:block" />{" "}
            <span className="display-italic text-foil text-[1.08em] leading-[0.9]">settle honestly</span> on Unicity.
          </h1>
          <p className="mt-5 max-w-2xl text-[15px] leading-relaxed text-muted-foreground sm:text-base">
            Timed auctions give scarce work room to find its price. Place a bid with your Unicity wallet, watch rivals
            answer, and settle the final sale in UCT the moment the clock runs out. Bids in the last five minutes extend
            the auction by five minutes, so the work is never won by a refresh.
          </p>
        </div>
        <div className="relative flex flex-wrap gap-x-8 gap-y-4 overflow-hidden rounded-2xl border border-ember/25 bg-[linear-gradient(140deg,rgba(184,115,106,0.12),rgba(11,9,8,0.35)_50%,rgba(213,193,154,0.08))] px-6 py-5 shadow-[inset_0_1px_0_rgba(255,246,228,0.08)] lg:shrink-0">
          <div className="twill pointer-events-none absolute inset-0 opacity-70" />
          {[
            ["Live lots", String(stats.liveAuctions), "bg-ember-light"],
            ["Works total", String(stats.works), "bg-primary"],
            ["Largest bid", leadingBid.value ? formatUct(leadingBid.value) : "—", "bg-petrol-light"],
          ].map(([label, value, tone]) => (
            <div key={label} className="relative min-w-[74px]">
              <p className="flex items-center gap-2">
                <span className={`h-1.5 w-1.5 rounded-full ${tone}`} />
                <span className="editorial-number text-[1.85rem] leading-none text-foreground">{value}</span>
              </p>
              <p className="mt-1.5 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
            </div>
          ))}
        </div>
      </div>

      {auctions.length === 0 ? (
        <EmptyState
          icon={<Gavel className="h-6 w-6" />}
          title="No auctions are live right now."
          body="When a creator opens a timed auction it will appear here with live bidding, a countdown, and reserve status. In the meantime, browse fixed-price works or start an auction from your studio."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button asChild variant="outline"><Link href="/explore">Browse fixed-price works</Link></Button>
              <Button asChild className="gap-2"><Link href="/create">Create and auction a work <ArrowRight className="h-4 w-4" /></Link></Button>
            </div>
          }
        />
      ) : (
        <>
          <div className="stagger grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {auctions.map((nft, index) => (
              <NftCard key={nft.id} nft={nft} priority={index < 4} compact={auctions.length > 9} />
            ))}
            {auctions.length < 3 ? (
              <div className="surface gilded-frame relative flex flex-col justify-between overflow-hidden p-6">
                <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-ember/20 blur-3xl" />
                <div>
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/25 bg-primary/[0.08] text-primary">
                    <Gavel className="h-4 w-4" />
                  </span>
                  <h2 className="display mt-5 text-3xl leading-tight text-foreground">Put a work on the clock.</h2>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    Collectors can open a timed auction from their studio with a starting bid, a private reserve, an
                    optional buyout, and a minimum increment. Bids settle in UCT through the same signed checkout used
                    across the marketplace.
                  </p>
                </div>
                <div className="mt-6 flex flex-wrap gap-2 border-t border-border/60 pt-4">
                  <Button asChild size="sm" className="gap-1.5">
                    <Link href="/create">Create and list a work <ArrowRight className="h-3.5 w-3.5" /></Link>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link href="/docs#auctions">Read the rules</Link>
                  </Button>
                </div>
              </div>
            ) : null}
          </div>

          <div className="surface relative mt-16 grid gap-5 overflow-hidden p-6 sm:p-8 lg:grid-cols-3">
            {[
              {
                icon: Timer,
                title: "Anti-snipe extension",
                body: "Any bid placed inside the final five minutes adds five minutes to the clock. Real collectors get a fair chance to answer, and the final price reflects real demand.",
              },
              {
                icon: Gavel,
                title: "Reserve and buyout",
                body: "Creators can set a private reserve so a work never sells below their floor, and an optional buyout price for collectors who want to secure the piece immediately.",
              },
              {
                icon: ArrowRight,
                title: "Settlement in UCT",
                body: "The winner receives 24 hours to complete payment in UCT. Creator royalties and seller proceeds are settled in the same checkout, and ownership transfers with a countersigned record.",
              },
            ].map((item) => (
              <div key={item.title}>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/25 bg-primary/[0.08] text-primary">
                  <item.icon className="h-4 w-4" />
                </span>
                <h2 className="mt-4 text-[15px] font-medium text-foreground">{item.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
