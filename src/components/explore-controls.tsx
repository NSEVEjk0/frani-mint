"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Search, SlidersHorizontal, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface ExploreFilters {
  q: string;
  tab: "all" | "fixed" | "auction" | "sold";
  sort: string;
  collection: string;
  media: string;
  min: string;
  max: string;
}

const TABS: Array<{ value: ExploreFilters["tab"]; label: string }> = [
  { value: "all", label: "All works" },
  { value: "fixed", label: "Buy now" },
  { value: "auction", label: "Live auctions" },
  { value: "sold", label: "Recently sold" },
];

const SORTS = [
  { value: "newest", label: "Newest first" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "ending_soon", label: "Ending soon" },
  { value: "recently_sold", label: "Recently sold" },
  { value: "oldest", label: "Oldest first" },
];

const MEDIA = [
  { value: "", label: "All media" },
  { value: "image", label: "Photography & image" },
  { value: "generative", label: "Generative art" },
  { value: "ai", label: "AI-assisted" },
  { value: "video", label: "Moving image" },
  { value: "audio", label: "Audio" },
];

function buildQuery(filters: ExploreFilters): string {
  const params = new URLSearchParams();
  if (filters.q.trim()) params.set("q", filters.q.trim());
  if (filters.tab !== "all") params.set("tab", filters.tab);
  if (filters.sort && filters.sort !== "newest") params.set("sort", filters.sort);
  if (filters.collection) params.set("collection", filters.collection);
  if (filters.media) params.set("media", filters.media);
  if (filters.min.trim()) params.set("min", filters.min.trim());
  if (filters.max.trim()) params.set("max", filters.max.trim());
  const query = params.toString();
  return query ? `/explore?${query}` : "/explore";
}

export function ExploreControls({
  initial,
  collections,
  total,
}: {
  initial: ExploreFilters;
  collections: Array<{ slug: string; name: string }>;
  total: number;
}) {
  const router = useRouter();
  const [filters, setFilters] = useState<ExploreFilters>(initial);
  const filtersRef = useRef(filters);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    setFilters(initial);
  }, [initial]);

  useEffect(() => {
    filtersRef.current = filters;
  }, [filters]);

  function navigate(next: ExploreFilters) {
    const href = buildQuery(next);
    startTransition(() => {
      router.push(href, { scroll: false });
    });
  }

  function update(patch: Partial<ExploreFilters>, immediate = true) {
    const next = { ...filters, ...patch };
    setFilters(next);
    if (immediate) navigate(next);
  }

  useEffect(() => {
    if (filters.q === initial.q) return;
    const timer = window.setTimeout(() => navigate(filtersRef.current), 380);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.q]);

  const activeCount = useMemo(() => {
    let count = 0;
    if (filters.q) count += 1;
    if (filters.tab !== "all") count += 1;
    if (filters.collection) count += 1;
    if (filters.media) count += 1;
    if (filters.min) count += 1;
    if (filters.max) count += 1;
    if (filters.sort !== "newest") count += 1;
    return count;
  }, [filters]);

  function clearAll() {
    const reset: ExploreFilters = { q: "", tab: "all", sort: "newest", collection: "", media: "", min: "", max: "" };
    setFilters(reset);
    navigate(reset);
  }

  function applyPrice(event: React.FormEvent) {
    event.preventDefault();
    navigate(filters);
  }

  return (
    <div className="space-y-4">
      <div className="surface flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={filters.q}
            onChange={(e) => update({ q: e.target.value }, false)}
            placeholder="Search by title, collection, creator, or description…"
            className="h-12 rounded-full border-transparent bg-background/40 pl-11 pr-10 text-[15px] focus-visible:border-primary/40"
            aria-label="Search works"
          />
          {filters.q ? (
            <button
              type="button"
              onClick={() => update({ q: "" }, false)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <select
              value={filters.sort}
              onChange={(e) => update({ sort: e.target.value })}
              className="h-12 appearance-none rounded-full border border-border/80 bg-background/40 pl-4 pr-9 text-xs font-medium text-foreground outline-none transition-colors focus-visible:border-primary/50"
              aria-label="Sort works"
            >
              {SORTS.map((option) => (
                <option key={option.value} value={option.value} className="bg-card text-foreground">
                  {option.label}
                </option>
              ))}
            </select>
            <SlidersHorizontal className="pointer-events-none absolute right-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="no-scrollbar flex max-w-full items-center gap-1.5 overflow-x-auto">
          {TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => update({ tab: tab.value })}
              aria-pressed={filters.tab === tab.value}
              className={cn("chip shrink-0 px-4 py-2 text-[13px]", filters.tab === tab.value && "chip-active")}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          <span>
            <span className="font-mono text-foreground">{total}</span> {total === 1 ? "work" : "works"}
          </span>
          {activeCount > 0 ? (
            <button type="button" onClick={clearAll} className="inline-flex items-center gap-1 text-primary hover:text-foreground">
              <X className="h-3 w-3" /> Clear filters
            </button>
          ) : null}
        </div>
      </div>

      <form onSubmit={applyPrice} className="surface flex flex-wrap items-end gap-3 p-4">
        <div className="min-w-[160px] flex-1 space-y-1.5">
          <label htmlFor="explore-collection" className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
            Collection
          </label>
          <select
            id="explore-collection"
            value={filters.collection}
            onChange={(e) => update({ collection: e.target.value })}
            className="field h-10 appearance-none px-3 text-xs"
          >
            <option value="" className="bg-card">All collections</option>
            {collections.map((collection) => (
              <option key={collection.slug} value={collection.slug} className="bg-card">
                {collection.name}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-[150px] flex-1 space-y-1.5">
          <label htmlFor="explore-media" className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
            Medium
          </label>
          <select
            id="explore-media"
            value={filters.media}
            onChange={(e) => update({ media: e.target.value })}
            className="field h-10 appearance-none px-3 text-xs"
          >
            {MEDIA.map((option) => (
              <option key={option.value} value={option.value} className="bg-card">
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div className="w-[112px] space-y-1.5">
          <label htmlFor="explore-min" className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
            Min UCT
          </label>
          <Input
            id="explore-min"
            inputMode="decimal"
            placeholder="0"
            value={filters.min}
            onChange={(e) => setFilters({ ...filters, min: e.target.value.replace(/[^\d.]/g, "") })}
            className="h-10 text-xs"
          />
        </div>
        <div className="w-[112px] space-y-1.5">
          <label htmlFor="explore-max" className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
            Max UCT
          </label>
          <Input
            id="explore-max"
            inputMode="decimal"
            placeholder="Any"
            value={filters.max}
            onChange={(e) => setFilters({ ...filters, max: e.target.value.replace(/[^\d.]/g, "") })}
            className="h-10 text-xs"
          />
        </div>
        <Button type="submit" variant="outline" size="sm" className="h-10 px-4">
          Apply price
        </Button>
      </form>
    </div>
  );
}
