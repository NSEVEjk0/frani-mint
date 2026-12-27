import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Clock,
  Fingerprint,
  Layers,
  ShieldCheck,
  Tag,
} from "lucide-react";
import { NftCard } from "@/components/nft-card";
import { Avatar } from "@/components/avatar";
import { VerifiedSeal } from "@/components/verified-seal";
import { CollectionActions } from "@/components/collection-actions";
import { ActivityFeed } from "@/components/activity-feed";
import { GenerativeArt } from "@/components/generative-art";
import { ApertureOrnament } from "@/components/aperture-ornament";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { getCollectionDetail } from "@/lib/server/collections";
import { listNftCards } from "@/lib/server/nfts";
import { listActivity } from "@/lib/server/activity";
import { getSessionPubkey } from "@/lib/server/auth";
import { runMaintenance } from "@/lib/server/maintenance";
import { formatUct } from "@/lib/shared/money";
import { formatDate, pluralize } from "@/lib/shared/format";
import { hashString } from "@/lib/shared/generative";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const collection = await getCollectionDetail(slug);
  if (!collection) return { title: "Collection" };
  const title = collection.name;
  const description = collection.description || `Explore ${collection.name}, a ${collection.category.toLowerCase()} collection by ${collection.creatorName} on Frani Mint.`;
  const og = `/api/og?kind=${encodeURIComponent(collection.category + " collection")}&title=${encodeURIComponent(collection.name)}&subtitle=${encodeURIComponent(description.slice(0, 140))}&meta=${encodeURIComponent(`by ${collection.creatorName} · ${collection.stats.items} works · ${collection.stats.floorPrice ? `floor ${formatUct(collection.stats.floorPrice)}` : "open floor"}`)}`;
  return {
    title,
    description,
    openGraph: { title: `${title} · Frani Mint`, description, images: [{ url: og, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title: `${title} · Frani Mint`, description, images: [og] },
  };
}

export default async function CollectionPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  await runMaintenance();
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  let viewer: string | null = null;
  try {
    viewer = await getSessionPubkey();
  } catch {
    viewer = null;
  }
  const collection = await getCollectionDetail(slug, viewer);
  if (!collection) notFound();

  const tabRaw = first(sp.tab);
  const tab = tabRaw === "activity" || tabRaw === "about" ? tabRaw : "items";
  const listedOnly = first(sp.listed) === "1";
  const offsetRaw = Number(first(sp.offset) || "0");
  const offset = Number.isFinite(offsetRaw) ? Math.max(0, offsetRaw) : 0;

  const sortRaw = first(sp.sort);
  const sort = ["newest", "price_asc", "price_desc", "ending_soon"].includes(sortRaw) ? sortRaw : "newest";
  const selectedTraits = new Map<string, Set<string>>();
  const rawTraits = sp.trait;
  const traitList = Array.isArray(rawTraits) ? rawTraits : rawTraits ? [rawTraits] : [];
  for (const entry of traitList) {
    const idx = entry.indexOf(":");
    if (idx <= 0) continue;
    const type = entry.slice(0, idx);
    const value = entry.slice(idx + 1);
    const set = selectedTraits.get(type) ?? new Set<string>();
    set.add(value);
    selectedTraits.set(type, set);
  }
  const selectedCount = [...selectedTraits.values()].reduce((sum, set) => sum + set.size, 0);

  const traitFilters = [...selectedTraits.entries()].map(([traitType, values]) => ({
    traitType,
    values: [...values],
  }));

  const PAGE_SIZE = 24;
  const [items, activity] = await Promise.all([
    listNftCards({
      collectionId: collection.id,
      traits: traitFilters,
      listed: listedOnly,
      sort: sort as "newest" | "price_asc" | "price_desc" | "ending_soon",
      limit: PAGE_SIZE,
      offset,
      viewerPubkey: viewer,
    }),
    listActivity({ collectionId: collection.id, limit: 50 }),
  ]);

  const isOwner = Boolean(viewer && viewer === collection.creatorPubkey);
  const bannerSeed = hashString(collection.id) % 2_000_000_000 || 1;

  function buildHref(next: { tab?: string; listed?: boolean; traits?: Map<string, Set<string>>; sort?: string; offset?: number }) {
    const q = new URLSearchParams();
    const nextTab = next.tab ?? tab;
    if (nextTab !== "items") q.set("tab", nextTab);
    const nextListed = next.listed ?? listedOnly;
    if (nextListed) q.set("listed", "1");
    const nextSort = next.sort ?? sort;
    if (nextSort !== "newest") q.set("sort", nextSort);
    const nextTraits = next.traits ?? selectedTraits;
    for (const [type, values] of nextTraits) {
      for (const value of values) q.append("trait", `${type}:${value}`);
    }
    if ((next.offset ?? 0) > 0) q.set("offset", String(next.offset));
    const text = q.toString();
    return `/collections/${slug}${text ? `?${text}` : ""}`;
  }

  function toggleTrait(type: string, value: string) {
    const next = new Map<string, Set<string>>();
    for (const [key, values] of selectedTraits) next.set(key, new Set(values));
    const set = next.get(type) ?? new Set<string>();
    if (set.has(value)) set.delete(value);
    else set.add(value);
    if (set.size === 0) next.delete(type);
    else next.set(type, set);
    return buildHref({ tab: "items", traits: next, offset: 0 });
  }

  return (
    <div>
      {/* Banner */}
      <div className="relative h-[240px] overflow-hidden border-b border-border/60 sm:h-[320px]">
        {collection.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={collection.coverUrl} alt={`${collection.name} cover`} className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="absolute inset-0">
            <GenerativeArt
              seed={bannerSeed}
              style={collection.category === "Generative" ? "aperture" : "meridian"}
              palette={bannerSeed % 2 ? "champagne" : "dusk"}
              title={collection.name}
            />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/35 to-background/20" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_78%_10%,rgba(213,193,154,0.16),transparent_46%),radial-gradient(ellipse_at_10%_80%,rgba(124,75,107,0.22),transparent_48%)]" />
        <div className="twill pointer-events-none absolute inset-0 opacity-70" />
        <div className="pointer-events-none absolute -right-16 top-1/2 hidden -translate-y-1/2 text-primary/20 sm:block">
          <ApertureOrnament size={360} />
        </div>
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-background to-transparent" />
      </div>

      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="-mt-16 relative sm:-mt-20">
          <Link href="/collections" className="mb-5 inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground">
            <ArrowLeft className="h-3.5 w-3.5" /> All collections
          </Link>
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-end">
              <Avatar
                name={collection.name}
                src={collection.avatarUrl}
                seed={collection.id}
                size={112}
                shape="rounded"
                className="rounded-3xl border-2 border-[#f4e7cd] shadow-2xl ring-4 ring-[#3a2b18]/20"
              />
              <div className="min-w-0 pb-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="eyebrow text-primary/80">{collection.category}</span>
                  {collection.verified ? (
                    <span className="inline-flex items-center gap-1 text-[11px] text-primary">
                      <VerifiedSeal size={13} /> Curated collection
                    </span>
                  ) : null}
                </div>
                <h1 className="display mt-2 text-[2.5rem] leading-[1.02] text-foreground sm:text-[3.5rem]">
                  {collection.name}
                </h1>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
                  <Link href={`/creators/${collection.creatorHandle}`} className="inline-flex items-center gap-2 text-foreground/85 transition-colors hover:text-primary">
                    <Avatar name={collection.creatorName} src={collection.creatorAvatarUrl} seed={collection.creatorPubkey} size={24} />
                    <span>{collection.creatorName}</span>
                    {collection.creatorVerified ? <VerifiedSeal size={13} /> : null}
                  </Link>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" /> Created {formatDate(collection.createdAt)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5" /> {collection.royaltyBps / 100}% creator royalty
                  </span>
                </div>
              </div>
            </div>
            <div className="pb-1">
              <CollectionActions collection={collection} initialFollowing={collection.isFollowingCreator} isOwner={isOwner} />
            </div>
          </div>

          {collection.description ? (
            <p className="mt-7 max-w-3xl text-[15px] leading-relaxed text-muted-foreground sm:text-base">
              {collection.description}
            </p>
          ) : null}

          <div className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-primary/20 bg-primary/15 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: "Floor price", value: collection.stats.floorPrice ? formatUct(collection.stats.floorPrice) : "—", tone: "bg-primary" },
              { label: "Total volume", value: formatUct(collection.stats.volume), tone: "bg-petrol" },
              { label: "Works", value: String(collection.stats.items), tone: "bg-ember" },
              { label: "Owners", value: String(collection.stats.owners), tone: "bg-plum" },
              { label: "Listed", value: String(collection.stats.listed), tone: "bg-primary" },
              { label: "Best offer", value: collection.stats.bestOffer ? formatUct(collection.stats.bestOffer) : "—", tone: "bg-petrol" },
            ].map((stat) => (
              <div key={stat.label} className="relative bg-[linear-gradient(165deg,#fffdf8,#f7f1e6)] px-5 py-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
                <p className="flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  <span className={`h-1 w-1 rounded-full ${stat.tone}`} /> {stat.label}
                </p>
                <p className="mt-1.5 font-mono text-[15px] text-foreground">{stat.value}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Tabs */}
        <div className="mt-10 flex flex-wrap items-center gap-1.5 border-b border-border/60 pb-3">
          {[
            { key: "items", label: `Items · ${collection.stats.items}` },
            { key: "activity", label: "Activity" },
            { key: "about", label: "About" },
          ].map((item) => (
            <Link
              key={item.key}
              href={buildHref({ tab: item.key, offset: 0 })}
              className={cn("chip px-4 py-2 text-[13px]", tab === item.key && "chip-active")}
            >
              {item.label}
            </Link>
          ))}
          <span className="ml-auto hidden text-xs text-muted-foreground sm:block">
            {pluralize(activity.total, "recorded event")}
          </span>
        </div>

        {tab === "items" ? (
          <div className="mt-8 grid gap-8 lg:grid-cols-[220px_1fr]">
            <aside className="lg:sticky lg:top-24 lg:self-start">
              <div className="surface p-4">
                <p className="mb-3 flex items-center gap-2 text-xs font-medium text-foreground">
                  <Layers className="h-3.5 w-3.5 text-primary" /> Refine this collection
                </p>
                <div className="mb-4 flex flex-wrap gap-1.5">
                  <Link
                    href={buildHref({ listed: !listedOnly, offset: 0 })}
                    className={cn("chip px-2.5 py-1 text-[11px]", listedOnly && "chip-active")}
                  >
                    <Tag className="h-3 w-3" /> Listed only
                  </Link>
                </div>
                {collection.traits.length === 0 ? (
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Trait filters appear once the first works in this collection are minted.
                  </p>
                ) : (
                  <div className="max-h-[56vh] space-y-5 overflow-y-auto pr-1">
                    {collection.traits.map((group) => (
                      <div key={group.traitType}>
                        <p className="mb-2 text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                          {group.traitType}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {group.values.map((entry) => {
                            const active = selectedTraits.get(group.traitType)?.has(entry.value) ?? false;
                            return (
                              <Link
                                key={entry.value}
                                href={toggleTrait(group.traitType, entry.value)}
                                className={cn(
                                  "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] transition-colors",
                                  active
                                    ? "border-primary/55 bg-primary/10 text-primary"
                                    : "border-border/70 text-muted-foreground hover:border-primary/30 hover:text-foreground"
                                )}
                              >
                                {entry.value} <span className="opacity-50">{entry.count}</span>
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {selectedCount > 0 || listedOnly ? (
                  <Link href={buildHref({ traits: new Map(), listed: false, offset: 0 })} className="mt-5 inline-flex text-xs text-primary hover:text-foreground">
                    Clear all filters
                  </Link>
                ) : null}
              </div>
            </aside>

            <div>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-muted-foreground">
                  {items.total} work{items.total === 1 ? "" : "s"} in this view
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Sort by</span>
                  {[
                    { key: "newest", label: "Newest" },
                    { key: "price_asc", label: "Price low–high" },
                    { key: "price_desc", label: "Price high–low" },
                    { key: "ending_soon", label: "Ending soon" },
                  ].map((option) => (
                    <Link
                      key={option.key}
                      href={buildHref({ sort: option.key, offset: 0 })}
                      className={cn("chip px-3 py-1.5 text-[11px]", sort === option.key && "chip-active")}
                    >
                      {option.label}
                    </Link>
                  ))}
                </div>
              </div>

              {selectedCount > 0 || listedOnly ? (
                <div className="mb-4 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span>Filtering by</span>
                  {listedOnly ? <span className="chip chip-active px-2.5 py-0.5 text-[11px]">Listed only</span> : null}
                  {[...selectedTraits.entries()].flatMap(([type, values]) =>
                    [...values].map((value) => (
                      <span key={`${type}:${value}`} className="chip chip-active px-2.5 py-0.5 text-[11px]">
                        {type}: {value}
                      </span>
                    ))
                  )}
                  <Link href={buildHref({ traits: new Map(), listed: false, offset: 0 })} className="text-primary hover:text-foreground">
                    Clear
                  </Link>
                </div>
              ) : null}

              {items.items.length === 0 ? (
                <EmptyState
                  icon={<Layers className="h-6 w-6" />}
                  title={selectedCount > 0 || listedOnly ? "No works match these filters." : "This collection is being prepared."}
                  body={
                    selectedCount > 0 || listedOnly
                      ? "Remove a trait or turn off the listed filter to see the rest of the collection."
                      : "The creator has published the collection and the first pieces are on their way. Follow the studio to see them as soon as they are minted."
                  }
                  action={
                    selectedCount > 0 || listedOnly ? (
                      <Button asChild variant="outline">
                        <Link href={buildHref({ traits: new Map(), listed: false, offset: 0 })}>Show every work</Link>
                      </Button>
                    ) : isOwner ? (
                      <Button asChild className="gap-2">
                        <Link href={`/create?collection=${collection.id}`}>Mint into this collection <ArrowRight className="h-4 w-4" /></Link>
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <>
                  <div className="stagger grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                    {items.items.map((nft, index) => (
                      <NftCard key={nft.id} nft={nft} priority={index < 3} />
                    ))}
                  </div>
                  {items.total > PAGE_SIZE ? (
                    <div className="mt-8 flex items-center justify-between border-t border-border/60 pt-5 text-xs text-muted-foreground">
                      <span>Showing {offset + 1}–{Math.min(offset + PAGE_SIZE, items.total)} of {items.total}</span>
                      <div className="flex gap-2">
                        {offset > 0 ? (
                          <Link href={buildHref({ offset: Math.max(0, offset - PAGE_SIZE) })} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border/80 px-4 text-foreground hover:border-primary/40">
                            <ArrowLeft className="h-3.5 w-3.5" /> Previous
                          </Link>
                        ) : null}
                        {offset + PAGE_SIZE < items.total ? (
                          <Link href={buildHref({ offset: offset + PAGE_SIZE })} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border/80 px-4 text-foreground hover:border-primary/40">
                            Next <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        ) : null}
                      </div>
                    </div>
                  ) : null}
                </>
              )}
            </div>
          </div>
        ) : null}

        {tab === "activity" ? (
          <div className="mt-8 surface p-5 sm:p-7">
            <div className="mb-2 flex items-center justify-between gap-4">
              <p className="text-sm font-medium text-foreground">Collection activity</p>
              <span className="text-xs text-muted-foreground">Mints, listings, bids, offers, and settled sales.</span>
            </div>
            <ActivityFeed items={activity.items} />
          </div>
        ) : null}

        {tab === "about" ? (
          <div className="mt-8 grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
            <div className="surface p-6 sm:p-8">
              <p className="eyebrow mb-4">The story</p>
              <h2 className="display text-3xl leading-tight text-foreground">{collection.name}</h2>
              <p className="mt-5 whitespace-pre-line text-[15px] leading-[1.85] text-muted-foreground">
                {collection.description || "The creator has not added a longer statement to this collection yet. Open any work to read its individual description and inspect its traits."}
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-border/60 pt-6">
                <Avatar name={collection.creatorName} src={collection.creatorAvatarUrl} seed={collection.creatorPubkey} size={44} />
                <div>
                  <p className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                    {collection.creatorName} {collection.creatorVerified ? <VerifiedSeal size={13} /> : null}
                  </p>
                  <Link href={`/creators/${collection.creatorHandle}`} className="text-xs text-muted-foreground hover:text-primary">
                    View the creator&apos;s studio →
                  </Link>
                </div>
                <Button asChild variant="outline" size="sm" className="ml-auto gap-1.5">
                  <Link href={`/creators/${collection.creatorHandle}`}>Open studio</Link>
                </Button>
              </div>
            </div>

            <div className="space-y-5">
              <div className="surface p-6">
                <p className="eyebrow mb-4">Collection details</p>
                <dl className="space-y-3 text-sm">
                  {[
                    ["Creator", collection.creatorName],
                    ["Category", collection.category],
                    ["Created", formatDate(collection.createdAt)],
                    ["Works", String(collection.stats.items)],
                    ["Owners", String(collection.stats.owners)],
                    ["Creator royalty", `${collection.royaltyBps / 100}% on secondary sales`],
                    ["Registry ID", collection.id],
                  ].map(([label, value]) => (
                    <div key={label} className="flex items-start justify-between gap-4 border-b border-border/50 pb-2.5 last:border-0 last:pb-0">
                      <dt className="text-muted-foreground">{label}</dt>
                      <dd className="text-right font-mono text-xs text-foreground">{value}</dd>
                    </div>
                  ))}
                </dl>
                {collection.website || collection.xHandle ? (
                  <div className="mt-5 flex flex-wrap gap-3 border-t border-border/60 pt-4 text-xs">
                    {collection.website ? (
                      <a href={collection.website} target="_blank" rel="noreferrer" className="text-primary hover:text-foreground">
                        Creator website ↗
                      </a>
                    ) : null}
                    {collection.xHandle ? (
                      <a href={`https://x.com/${collection.xHandle}`} target="_blank" rel="noreferrer" className="text-primary hover:text-foreground">
                        @{collection.xHandle} on X ↗
                      </a>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <div className="surface p-6">
                <p className="mb-4 flex items-center gap-2 text-sm font-medium text-foreground">
                  <Fingerprint className="h-4 w-4 text-primary" /> Provenance coverage
                </p>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Every work in this collection carries a creator-signed manifest, a metadata digest, and a registry
                  countersignature on each ownership transfer. Open a work and download its certificate to verify the
                  full chain independently.
                </p>
                <Link href="/verify" className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:text-foreground">
                  Open the certificate verifier <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {collection.traits.length > 0 ? (
                <div className="surface p-6">
                  <p className="eyebrow mb-4">Trait overview</p>
                  <div className="space-y-4">
                    {collection.traits.map((group) => (
                      <div key={group.traitType}>
                        <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-foreground">
                          <BadgeCheck className="h-3.5 w-3.5 text-primary" /> {group.traitType}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {group.values.map((entry) => (
                            <Link
                              key={entry.value}
                              href={toggleTrait(group.traitType, entry.value)}
                              className="chip px-2.5 py-1 text-[11px]"
                            >
                              {entry.value} <span className="opacity-50">{entry.count}</span>
                            </Link>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
