import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  ExternalLink,
  LayoutGrid,
  Tag,
  UserRound,
  Users,
} from "lucide-react";
import { getAccountProfile } from "@/lib/server/accounts";
import { listNftCards } from "@/lib/server/nfts";
import { getActivityForAccount } from "@/lib/server/activity";
import { getSessionPubkey } from "@/lib/server/auth";
import { runMaintenance } from "@/lib/server/maintenance";
import { formatDate } from "@/lib/shared/format";
import { hashString } from "@/lib/shared/generative";
import { GenerativeArt } from "@/components/generative-art";
import { NftCard } from "@/components/nft-card";
import { CollectionCard } from "@/components/collection-card";
import { ActivityFeed } from "@/components/activity-feed";
import { CreatorActions } from "@/components/creator-actions";
import { Avatar } from "@/components/avatar";
import { VerifiedSeal } from "@/components/verified-seal";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Params = Promise<{ handle: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { handle } = await params;
  const profile = await getAccountProfile(handle);
  if (!profile) return { title: "Creator" };
  const description = profile.bio || `Explore the collections and works of ${profile.displayName} on Frani Mint.`;
  const og = `/api/og?kind=Creator%20studio&title=${encodeURIComponent(profile.displayName)}&subtitle=${encodeURIComponent(description.slice(0, 145))}&meta=${encodeURIComponent(`@${profile.handle} · ${profile.stats.created} works · ${profile.stats.followers} followers`)}`;
  return {
    title: profile.displayName,
    description,
    alternates: { canonical: `/creators/${profile.handle}` },
    openGraph: { title: `${profile.displayName} · Frani Mint`, description, images: [{ url: og, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title: `${profile.displayName} · Frani Mint`, description, images: [og] },
  };
}

const TABS = [
  { key: "created", label: "Created" },
  { key: "collected", label: "Collected" },
  { key: "listed", label: "For sale" },
  { key: "activity", label: "Activity" },
] as const;

export default async function CreatorPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  await runMaintenance();
  const [{ handle }, sp] = await Promise.all([params, searchParams]);
  let viewer: string | null = null;
  try {
    viewer = await getSessionPubkey();
  } catch {
    viewer = null;
  }
  const profile = await getAccountProfile(handle, viewer);
  if (!profile) notFound();

  const tabRaw = first(sp.tab);
  const defaultTab = profile.stats.created > 0 ? "created" : "collected";
  const tab = TABS.some((t) => t.key === tabRaw) ? (tabRaw as (typeof TABS)[number]["key"]) : defaultTab;
  const PAGE_SIZE = 24;
  const offsetRaw = Number(first(sp.offset) || "0");
  const offset = Number.isFinite(offsetRaw) ? Math.max(0, offsetRaw) : 0;

  const [nfts, activity] = await Promise.all([
    tab === "activity"
      ? Promise.resolve(null)
      : listNftCards({
          creatorPubkey: tab === "created" ? profile.chainPubkey : undefined,
          ownerPubkey: tab === "collected" ? profile.chainPubkey : undefined,
          sellerPubkey: tab === "listed" ? profile.chainPubkey : undefined,
          sort: "newest",
          limit: PAGE_SIZE,
          offset,
          viewerPubkey: viewer,
        }),
    tab === "activity" ? getActivityForAccount(profile.chainPubkey, 60) : Promise.resolve([]),
  ]);

  function href(nextTab: string, nextOffset = 0) {
    const q = new URLSearchParams();
    if (nextTab !== defaultTab) q.set("tab", nextTab);
    if (nextOffset > 0) q.set("offset", String(nextOffset));
    const text = q.toString();
    return `/creators/${handle}${text ? `?${text}` : ""}`;
  }

  return (
    <div>
      <div className="relative h-[220px] overflow-hidden border-b border-border/60 sm:h-[280px]">
        {profile.bannerUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={profile.bannerUrl} alt={`${profile.displayName} banner`} className="h-full w-full object-cover" />
        ) : (
          <div className="absolute inset-0">
            <GenerativeArt
              seed={(hashString(profile.chainPubkey) % 2_000_000_000) || 1}
              style="meridian"
              palette="dusk"
              title={`${profile.displayName} studio banner`}
            />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/30 to-transparent" />
      </div>

      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="-mt-16 relative">
          <Link href="/creators" className="mb-5 inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground">
            <ArrowLeft className="h-3.5 w-3.5" /> All creators
          </Link>
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-end">
              <Avatar
                name={profile.displayName}
                src={profile.avatarUrl}
                seed={profile.chainPubkey}
                size={112}
                className="border-4 border-background shadow-2xl"
              />
              <div className="pb-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="eyebrow text-primary/80">{profile.stats.created > 0 ? "Creator studio" : "Collector profile"}</span>
                  {profile.verified ? (
                    <span className="inline-flex items-center gap-1 text-[11px] text-primary">
                      <VerifiedSeal size={13} /> Verified by Frani Mint
                    </span>
                  ) : null}
                </div>
                <h1 className="display mt-2 text-[2.5rem] leading-[1.02] text-foreground sm:text-[3.4rem]">
                  {profile.displayName}
                </h1>
                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
                  <span className="font-mono text-xs text-foreground/80">@{profile.handle}</span>
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="h-3.5 w-3.5" /> Joined {formatDate(profile.createdAt)}
                  </span>
                  {profile.website ? (
                    <a href={profile.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:text-foreground">
                      Website <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : null}
                  {profile.xHandle ? (
                    <a href={`https://x.com/${profile.xHandle}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:text-foreground">
                      @{profile.xHandle} <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : null}
                </div>
              </div>
            </div>
            <div className="pb-1">
              <CreatorActions profile={profile} />
            </div>
          </div>

          <p className="mt-6 max-w-3xl text-[15px] leading-relaxed text-muted-foreground sm:text-base">
            {profile.bio || `${profile.displayName} has not added a biography yet. Their collections, works, and complete activity record are gathered below.`}
          </p>

          <div className="mt-7 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border/70 bg-border/60 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: "Works created", value: profile.stats.created, icon: LayoutGrid },
              { label: "Works collected", value: profile.stats.collected, icon: UserRound },
              { label: "Active listings", value: profile.stats.listed, icon: Tag },
              { label: "Sales settled", value: profile.stats.sales, icon: BadgeCheck },
              { label: "Followers", value: profile.stats.followers, icon: Users },
              { label: "Following", value: profile.stats.following, icon: Users },
            ].map((stat) => (
              <div key={stat.label} className="bg-card/90 px-4 py-4">
                <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                  <stat.icon className="h-3 w-3 text-primary/70" /> {stat.label}
                </p>
                <p className="mt-1.5 font-mono text-[17px] text-foreground">{stat.value}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-9 flex flex-wrap items-center gap-1.5 border-b border-border/60 pb-3">
          {TABS.map((item) => (
            <Link key={item.key} href={href(item.key)} className={cn("chip px-4 py-2 text-[13px]", tab === item.key && "chip-active")}>
              {item.label}
              {item.key === "created" ? ` · ${profile.stats.created}` : item.key === "collected" ? ` · ${profile.stats.collected}` : ""}
            </Link>
          ))}
        </div>

        {profile.collections.length > 0 && tab === "created" && offset === 0 ? (
          <section className="mt-10">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="display text-2xl text-foreground">Collections from this studio</h2>
              <span className="text-xs text-muted-foreground">{profile.collections.length} collection{profile.collections.length === 1 ? "" : "s"}</span>
            </div>
            <div className="stagger grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {profile.collections.slice(0, 6).map((collection) => (
                <CollectionCard key={collection.id} collection={collection} />
              ))}
            </div>
          </section>
        ) : null}

        <section className="mt-10 pb-6">
          {tab === "activity" ? (
            <div className="surface p-5 sm:p-7">
              <div className="mb-2 flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-foreground">Activity from this studio</p>
                <span className="text-xs text-muted-foreground">Mints, listings, offers, bids, and sales.</span>
              </div>
              <ActivityFeed items={activity} />
            </div>
          ) : nfts && nfts.items.length === 0 ? (
            <EmptyState
              icon={tab === "collected" ? <UserRound className="h-6 w-6" /> : <LayoutGrid className="h-6 w-6" />}
              title={
                tab === "created"
                  ? "No works published yet."
                  : tab === "collected"
                    ? "Nothing collected yet."
                    : "No works listed right now."
              }
              body={
                tab === "created"
                  ? `${profile.displayName} has not minted a piece yet. Follow the studio and their first releases will appear here as soon as they are signed.`
                  : tab === "collected"
                    ? `${profile.displayName} is still building a collection. Works they acquire will appear here with their current status.`
                    : `${profile.displayName} does not have any works for sale at the moment. Check back later or browse the wider marketplace.`
              }
              action={
                <Button asChild variant="outline" className="gap-2">
                  <Link href="/explore">Explore the marketplace <ArrowRight className="h-4 w-4" /></Link>
                </Button>
              }
            />
          ) : nfts ? (
            <>
              <div className="stagger grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {nfts.items.map((nft, i) => (
                  <NftCard key={nft.id} nft={nft} priority={i < 4} />
                ))}
              </div>
              {nfts.total > PAGE_SIZE ? (
                <div className="mt-8 flex items-center justify-between border-t border-border/60 pt-5 text-xs text-muted-foreground">
                  <span>Showing {offset + 1}–{Math.min(offset + PAGE_SIZE, nfts.total)} of {nfts.total}</span>
                  <div className="flex gap-2">
                    {offset > 0 ? (
                      <Link href={href(tab, Math.max(0, offset - PAGE_SIZE))} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border/80 px-4 text-foreground hover:border-primary/40">
                        <ArrowLeft className="h-3.5 w-3.5" /> Previous
                      </Link>
                    ) : null}
                    {offset + PAGE_SIZE < nfts.total ? (
                      <Link href={href(tab, offset + PAGE_SIZE)} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border/80 px-4 text-foreground hover:border-primary/40">
                        Next <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </>
          ) : null}
        </section>
      </div>
    </div>
  );
}
