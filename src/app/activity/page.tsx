import type { Metadata } from "next";
import Link from "next/link";
import { Activity as ActivityIcon, ArrowRight, Fingerprint, Gavel, ShieldCheck } from "lucide-react";
import { ActivityFeed } from "@/components/activity-feed";
import { AutoRefresh } from "@/components/auto-refresh";
import { EmptyState } from "@/components/empty-state";
import { Pagination } from "@/components/pagination";
import { Button } from "@/components/ui/button";
import { listActivity } from "@/lib/server/activity";
import { getPlatformStats } from "@/lib/server/stats";
import { runMaintenance } from "@/lib/server/maintenance";
import { formatUct } from "@/lib/shared/money";
import { compactNumber } from "@/lib/shared/format";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Marketplace activity",
  description:
    "Follow mints, listings, bids, offers, auctions, and settled UCT sales as they happen on Frani Mint.",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const FILTERS = [
  { key: "all", label: "Everything", types: [] as string[] },
  { key: "sales", label: "Sales", types: ["sale", "purchase"] },
  { key: "listings", label: "Listings", types: ["list", "cancel", "listing_expired", "auction_ended"] },
  { key: "offers", label: "Offers", types: ["offer", "offer_accepted", "offer_rejected"] },
  { key: "bids", label: "Bids", types: ["bid"] },
  { key: "mints", label: "Mints", types: ["mint", "collection"] },
] as const;

const PAGE_SIZE = 30;

export default async function ActivityPage({ searchParams }: { searchParams: SearchParams }) {
  await runMaintenance();
  const sp = await searchParams;
  const rawType = Array.isArray(sp.type) ? sp.type[0] : sp.type;
  const filter = FILTERS.find((f) => f.key === rawType) ?? FILTERS[0];
  const rawOffset = Number(Array.isArray(sp.offset) ? sp.offset[0] : sp.offset ?? 0);
  const offset = Number.isFinite(rawOffset) ? Math.max(0, rawOffset) : 0;

  const [activity, stats] = await Promise.all([
    listActivity({
      types: filter.types.length ? [...filter.types] : undefined,
      limit: PAGE_SIZE,
      offset,
    }),
    getPlatformStats(),
  ]);

  function buildHref(nextOffset: number) {
    const q = new URLSearchParams();
    if (filter.key !== "all") q.set("type", filter.key);
    if (nextOffset > 0) q.set("offset", String(nextOffset));
    const text = q.toString();
    return text ? `/activity?${text}` : "/activity";
  }

  return (
    <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
      <AutoRefresh />
      <div className="mb-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="mb-4 inline-flex items-center gap-2.5">
            <span className="h-px w-8 bg-gradient-to-r from-primary via-ember-light/80 to-petrol-light/70" />
            <span className="h-1 w-1 rotate-45 bg-petrol-light/90" />
            <span className="eyebrow">Activity</span>
          </p>
          <h1 className="display text-[2.5rem] leading-[1.04] text-foreground sm:text-[3.5rem]">
            Follow the market,
            <br className="hidden sm:block" />{" "}
            <span className="display-italic text-foil text-[1.08em] leading-[0.9]">as it happens</span>.
          </h1>
          <p className="mt-5 text-[15px] leading-relaxed text-muted-foreground sm:text-base">
            Every mint, listing, bid, offer, auction result, and settled sale is written to the registry with its actor
            and asset. Follow the feed to see what collectors are watching and which works are moving.
          </p>
        </div>
        <div className="relative flex flex-wrap gap-x-8 gap-y-4 overflow-hidden rounded-2xl border border-petrol/30 bg-[linear-gradient(140deg,rgba(46,127,122,0.12),rgba(11,9,8,0.35)_50%,rgba(124,75,107,0.1))] px-6 py-5 shadow-[inset_0_1px_0_rgba(255,246,228,0.08)] lg:shrink-0">
          <div className="twill pointer-events-none absolute inset-0 opacity-70" />
          {[
            ["Sales", compactNumber(stats.sales), "bg-primary"],
            ["Volume", formatUct(stats.volume), "bg-petrol-light"],
            ["Live listings", compactNumber(stats.activeListings), "bg-plum-light"],
          ].map(([label, value, tone]) => (
            <div key={label} className="relative min-w-[76px]">
              <p className="flex items-center gap-2">
                <span className={`h-1.5 w-1.5 rounded-full ${tone}`} />
                <span className="editorial-number text-[1.65rem] leading-none text-foreground">{value}</span>
              </p>
              <p className="mt-1.5 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
        <div>
          <div className="no-scrollbar mb-5 flex items-center gap-1.5 overflow-x-auto">
            {FILTERS.map((item) => (
              <Link
                key={item.key}
                href={item.key === "all" ? "/activity" : `/activity?type=${item.key}`}
                className={cn("chip shrink-0 px-4 py-2 text-[13px]", filter.key === item.key && "chip-active")}
              >
                {item.label}
              </Link>
            ))}
            <span className="ml-auto hidden shrink-0 text-xs text-muted-foreground sm:block">
              {activity.total} record{activity.total === 1 ? "" : "s"}
            </span>
          </div>

          {activity.items.length === 0 ? (
            <EmptyState
              icon={<ActivityIcon className="h-6 w-6" />}
              title="No activity in this view yet."
              body="When collectors and creators begin minting, listing, bidding, and settling sales, every event will appear here with enough context to follow the story."
              action={
                <Button asChild className="gap-2">
                  <Link href="/explore">Explore works <ArrowRight className="h-4 w-4" /></Link>
                </Button>
              }
            />
          ) : (
            <div className="surface p-5 sm:p-7">
              <ActivityFeed items={activity.items} />
              <Pagination total={activity.total} limit={PAGE_SIZE} offset={offset} buildHref={buildHref} itemLabel="records" />
            </div>
          )}
        </div>

        <aside className="space-y-5">
          <div className="surface p-5">
            <p className="eyebrow mb-3">Reading the feed</p>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Activity is the public timeline of the registry. Each entry links to the work or collection it concerns,
              and the underlying transfer remains inspectable through the certificate on the work page.
            </p>
          </div>
          <div className="surface p-5">
            <p className="mb-3 flex items-center gap-2 text-sm font-medium text-foreground">
              <ShieldCheck className="h-4 w-4 text-primary" /> Trust the record, not the feed
            </p>
            <p className="text-sm leading-relaxed text-muted-foreground">
              The feed is a convenience view. Ownership, signatures, and the complete transfer chain live in each
              work&apos;s certificate, which can be verified independently against the registry public key.
            </p>
            <div className="mt-4 space-y-2">
              <Link href="/verify" className="flex items-center justify-between rounded-xl border border-border/70 px-3.5 py-2.5 text-xs text-foreground transition-colors hover:border-primary/35">
                <span className="inline-flex items-center gap-2"><Fingerprint className="h-3.5 w-3.5 text-primary" /> Verify a certificate</span>
                <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
              </Link>
              <Link href="/auctions" className="flex items-center justify-between rounded-xl border border-border/70 px-3.5 py-2.5 text-xs text-foreground transition-colors hover:border-primary/35">
                <span className="inline-flex items-center gap-2"><Gavel className="h-3.5 w-3.5 text-primary" /> Live auctions</span>
                <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
              </Link>
            </div>
          </div>
          <div className="surface p-5">
            <p className="eyebrow mb-3">Settlement note</p>
            <p className="text-[11.5px] leading-relaxed text-muted-foreground">
              All sales settle on Unicity testnet2 in testnet UCT. Testnet currency carries no monetary value and exists
              to exercise the full wallet, registry, and provenance flow.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
