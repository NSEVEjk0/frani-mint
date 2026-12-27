import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Compass, SearchX } from "lucide-react";
import { NftCard } from "@/components/nft-card";
import { ExploreControls, type ExploreFilters } from "@/components/explore-controls";
import { Pagination } from "@/components/pagination";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { getSessionPubkey } from "@/lib/server/auth";
import { listNftCards } from "@/lib/server/nfts";
import { listCollectionCards } from "@/lib/server/collections";
import { getPlatformStats } from "@/lib/server/stats";
import { runMaintenance } from "@/lib/server/maintenance";
import { compactNumber } from "@/lib/shared/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Explore works",
  description:
    "Browse every digital work on Frani Mint: fixed-price listings, live auctions, generative editions, and recently settled sales on Unicity.",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

const SORTS = new Set(["newest", "oldest", "price_asc", "price_desc", "ending_soon", "recently_sold"]);
const MEDIA = new Set(["image", "generative", "ai", "video", "audio"]);
const TABS = new Set(["all", "fixed", "auction", "sold"]);
const PAGE_SIZE = 24;

export default async function ExplorePage({ searchParams }: { searchParams: SearchParams }) {
  await runMaintenance();
  const params = await searchParams;
  const q = first(params.q).slice(0, 80);
  const tabRaw = first(params.tab);
  const tab = (TABS.has(tabRaw) ? tabRaw : "all") as ExploreFilters["tab"];
  const sortRaw = first(params.sort);
  const sort = SORTS.has(sortRaw) ? sortRaw : tab === "sold" ? "recently_sold" : "newest";
  const collection = first(params.collection).slice(0, 80);
  const mediaRaw = first(params.media);
  const media = MEDIA.has(mediaRaw) ? mediaRaw : "";
  const min = first(params.min).replace(/[^\d.]/g, "").slice(0, 12);
  const max = first(params.max).replace(/[^\d.]/g, "").slice(0, 12);
  const offsetRaw = Number(first(params.offset) || "0");
  const offset = Number.isFinite(offsetRaw) ? Math.max(0, Math.floor(offsetRaw)) : 0;

  let viewer: string | null = null;
  try {
    viewer = await getSessionPubkey();
  } catch {
    viewer = null;
  }

  const [result, collections, stats] = await Promise.all([
    listNftCards({
      q: q || undefined,
      collectionSlug: collection || undefined,
      sale: tab === "fixed" ? "fixed" : tab === "auction" ? "auction" : undefined,
      sold: tab === "sold" ? true : undefined,
      mediaType: media || undefined,
      minPrice: min || undefined,
      maxPrice: max || undefined,
      sort: sort as "newest" | "oldest" | "price_asc" | "price_desc" | "ending_soon" | "recently_sold",
      limit: PAGE_SIZE,
      offset,
      viewerPubkey: viewer,
    }),
    listCollectionCards({ sort: "new", limit: 100 }),
    getPlatformStats(),
  ]);

  const initialFilters: ExploreFilters = { q, tab, sort, collection, media, min, max };

  function buildHref(nextOffset: number): string {
    const query = new URLSearchParams();
    if (q) query.set("q", q);
    if (tab !== "all") query.set("tab", tab);
    if (sort !== "newest") query.set("sort", sort);
    if (collection) query.set("collection", collection);
    if (media) query.set("media", media);
    if (min) query.set("min", min);
    if (max) query.set("max", max);
    if (nextOffset > 0) query.set("offset", String(nextOffset));
    const text = query.toString();
    return text ? `/explore?${text}` : "/explore";
  }

  const hasFilters = Boolean(q || tab !== "all" || collection || media || min || max);

  return (
    <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
      <div className="mb-10 grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
        <div>
          <p className="mb-4 inline-flex items-center gap-2.5">
            <span className="h-px w-8 bg-gradient-to-r from-primary via-ember-light/80 to-petrol-light/70" />
            <span className="h-1 w-1 rotate-45 bg-primary/90" />
            <span className="eyebrow">Explore the marketplace</span>
          </p>
          <h1 className="display text-[2.6rem] leading-[1.03] text-foreground sm:text-[3.4rem]">
            Explore a marketplace where
            <br className="hidden sm:block" /> every work{" "}
            <span className="display-italic text-foil text-[1.08em] leading-[0.9]">carries its own record</span>.
          </h1>
          <p className="mt-5 max-w-2xl text-[15px] leading-relaxed text-muted-foreground sm:text-base">
            Discover single editions, generative series, moving image, and audio from creators across Unicity. Filter
            by collection, medium, and price, or step into a live auction and place a bid backed by your wallet.
          </p>
        </div>
        <div className="relative flex flex-wrap gap-x-8 gap-y-4 overflow-hidden rounded-2xl border border-primary/20 bg-[linear-gradient(140deg,rgba(213,193,154,0.09),rgba(124,75,107,0.09)_48%,rgba(46,127,122,0.09))] px-6 py-5 shadow-[inset_0_1px_0_rgba(255,246,228,0.08)] lg:shrink-0">
          <div className="twill pointer-events-none absolute inset-0 opacity-70" />
          {[
            ["Works", compactNumber(stats.works), "bg-primary"],
            ["For sale", compactNumber(stats.activeListings), "bg-petrol-light"],
            ["Auctions", compactNumber(stats.liveAuctions), "bg-ember-light"],
            ["Sales", compactNumber(stats.sales), "bg-plum-light"],
          ].map(([label, value, tone]) => (
            <div key={label} className="relative min-w-[64px]">
              <p className="flex items-center gap-2">
                <span className={`h-1.5 w-1.5 rounded-full ${tone}`} />
                <span className="editorial-number text-[1.85rem] leading-none text-foreground">{value}</span>
              </p>
              <p className="mt-1.5 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
            </div>
          ))}
        </div>
      </div>

      <ExploreControls
        initial={initialFilters}
        collections={collections.map((c) => ({ slug: c.slug, name: c.name }))}
        total={result.total}
      />

      <div className="mt-8">
        {result.items.length === 0 ? (
          <EmptyState
            icon={hasFilters ? <SearchX className="h-6 w-6" /> : <Compass className="h-6 w-6" />}
            title={hasFilters ? "No works match those filters." : "The marketplace is waiting for its first work."}
            body={
              hasFilters
                ? "Try removing a filter or searching for a shorter phrase. You can also browse every collection to find a different direction."
                : "Create a collection and mint a piece to open the floor. New works appear here immediately after they are signed and published."
            }
            action={
              hasFilters ? (
                <Button asChild variant="outline" className="gap-2">
                  <Link href="/explore">Reset filters</Link>
                </Button>
              ) : (
                <Button asChild className="gap-2">
                  <Link href="/create">Create a work <ArrowRight className="h-4 w-4" /></Link>
                </Button>
              )
            }
          />
        ) : (
          <>
            <div className="stagger grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {result.items.map((nft, index) => (
                <NftCard
                  key={nft.id}
                  nft={nft}
                  priority={index < 4}
                  compact={result.items.length > 12}
                />
              ))}
            </div>
            <Pagination
              total={result.total}
              limit={PAGE_SIZE}
              offset={offset}
              buildHref={buildHref}
            />
          </>
        )}
      </div>

      <div className="mt-16 flex flex-col items-start justify-between gap-5 rounded-3xl border border-border/70 bg-card/40 p-6 sm:flex-row sm:items-center sm:p-8">
        <div>
          <p className="eyebrow mb-2">Looking for a specific studio?</p>
          <p className="display text-2xl text-foreground sm:text-3xl">Every collection tells a longer story.</p>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
            Open a collection to read its full description, filter by traits, inspect the royalty terms, and see every
            work in the series beside the activity that shaped it.
          </p>
        </div>
        <Button asChild variant="outline" className="shrink-0 gap-2">
          <Link href="/collections">Browse collections <ArrowRight className="h-4 w-4" /></Link>
        </Button>
      </div>
    </div>
  );
}
