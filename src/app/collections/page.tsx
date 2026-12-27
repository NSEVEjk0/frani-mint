import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CollectionCard } from "@/components/collection-card";
import { CreatorCard } from "@/components/creator-card";
import { SectionHeading } from "@/components/section-heading";
import { EmptyState } from "@/components/empty-state";
import { COLLECTION_CATEGORIES } from "@/lib/shared/constants";
import { listCollectionCards } from "@/lib/server/collections";
import { listTopCreators } from "@/lib/server/accounts";
import { runMaintenance } from "@/lib/server/maintenance";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Collections",
  description:
    "Explore curated and artist-led collections on Frani Mint. Compare floors, volume, work counts, and royalty terms before choosing what to collect.",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const SORTS = [
  { value: "volume", label: "Volume" },
  { value: "items", label: "Works" },
  { value: "floor", label: "Floor" },
  { value: "new", label: "Newest" },
] as const;

export default async function CollectionsPage({ searchParams }: { searchParams: SearchParams }) {
  await runMaintenance();
  const params = await searchParams;
  const rawSort = Array.isArray(params.sort) ? params.sort[0] : params.sort;
  const sort = SORTS.some((s) => s.value === rawSort) ? (rawSort as (typeof SORTS)[number]["value"]) : "volume";
  const rawCategory = Array.isArray(params.category) ? params.category[0] : params.category;
  const category = (COLLECTION_CATEGORIES as readonly string[]).includes(rawCategory ?? "") ? rawCategory! : "";

  const [collections, creators] = await Promise.all([
    listCollectionCards({ sort, category: category || undefined, limit: 120 }),
    listTopCreators(6),
  ]);

  function href(next: { sort?: string; category?: string }) {
    const q = new URLSearchParams();
    const s = next.sort ?? sort;
    const c = next.category ?? category;
    if (s !== "volume") q.set("sort", s);
    if (c) q.set("category", c);
    const text = q.toString();
    return text ? `/collections?${text}` : "/collections";
  }

  return (
    <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
      <div className="mb-12 max-w-3xl">
        <p className="mb-4 inline-flex items-center gap-2.5">
          <span className="h-px w-8 bg-gradient-to-r from-primary via-ember-light/80 to-petrol-light/70" />
          <span className="h-1 w-1 rotate-45 bg-primary/90" />
          <span className="eyebrow">Collections</span>
        </p>
        <h1 className="display text-[2.6rem] leading-[1.03] text-foreground sm:text-[3.6rem]">
          Explore collections that keep
          <br className="hidden sm:block" />{" "}
          <span className="display-italic text-foil text-[1.08em] leading-[0.9]">a body of work together</span>.
        </h1>
        <p className="mt-5 max-w-2xl text-[15px] leading-relaxed text-muted-foreground sm:text-base">
          A Frani Mint collection gathers related works under one creator, one dedication, and one set of royalty
          terms. Compare floors and trading history across the catalogue, then open a collection to study its traits,
          story, and full activity record.
        </p>
      </div>

      <div className="mb-8 flex flex-col gap-4 border-y border-border/60 py-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
          <Link
            href={href({ category: "" })}
            className={cn("chip shrink-0 px-3.5 py-1.5", !category && "chip-active")}
          >
            All categories
          </Link>
          {COLLECTION_CATEGORIES.map((item) => (
            <Link
              key={item}
              href={href({ category: item })}
              className={cn("chip shrink-0 px-3.5 py-1.5", category === item && "chip-active")}
            >
              {item}
            </Link>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <span className="mr-1 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Sort by</span>
          {SORTS.map((option) => (
            <Link
              key={option.value}
              href={href({ sort: option.value })}
              className={cn("chip px-3 py-1.5 text-[11px]", sort === option.value && "chip-active")}
            >
              {option.label}
            </Link>
          ))}
        </div>
      </div>

      {collections.length === 0 ? (
        <EmptyState
          icon={<Layers className="h-6 w-6" />}
          title="No collections in this view yet."
          body="Collections appear here as soon as a creator publishes their studio. You can clear the category filter or open the studio to create the first body of work."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              {category ? (
                <Button asChild variant="outline">
                  <Link href="/collections">Show all collections</Link>
                </Button>
              ) : null}
              <Button asChild className="gap-2">
                <Link href="/create">Create a collection <ArrowRight className="h-4 w-4" /></Link>
              </Button>
            </div>
          }
        />
      ) : (
        <div className="stagger grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {collections.map((collection) => (
            <CollectionCard key={collection.id} collection={collection} />
          ))}
        </div>
      )}

      {creators.length >= 3 ? (
        <section className="mt-24 border-t border-border/60 pt-16">
          <SectionHeading
            eyebrow="The people behind the work"
            title="Studios building"
            accent="on Unicity."
            description="Every collection begins with a person and a practice. Meet the creators publishing on Frani Mint and follow the ones whose work you want to see first."
            action={{ href: "/creators", label: "View all creators" }}
          />
          <div className="stagger grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {creators.map((creator) => (
              <CreatorCard key={creator.chainPubkey} creator={creator} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
