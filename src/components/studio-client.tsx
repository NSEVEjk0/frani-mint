"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import {
  ArrowRight,
  Coins,
  ExternalLink,
  Gavel,
  HandCoins,
  LayoutGrid,
  Layers,
  ListChecks,
  Loader2,
  LockKeyhole,
  Pencil,
  Plus,
  RefreshCw,
  Settings2,
  Sparkles,
  Tag,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import type {
  AccountPublic,
  CollectionCard as CollectionCardData,
  ListingPublic,
  NftCardData,
  StudioData,
} from "@/lib/shared/types";
import { STUDIO_TABS, type StudioTab } from "@/lib/shared/constants";
import { formatUct, formatUctNumber } from "@/lib/shared/money";
import { formatDate, shortAddress } from "@/lib/shared/format";
import { apiFetch } from "@/lib/client/api";
import { useWallet } from "@/components/providers/wallet-provider";
import { NftCard } from "@/components/nft-card";
import { NftMedia } from "@/components/nft-media";
import { CollectionCard } from "@/components/collection-card";
import { OfferList } from "@/components/offer-list";
import { ActivityFeed } from "@/components/activity-feed";
import { Avatar } from "@/components/avatar";
import { VerifiedSeal } from "@/components/verified-seal";
import { EmptyState } from "@/components/empty-state";
import { ListingDialog } from "@/components/listing-dialog";
import { CollectionEditorDialog } from "@/components/collection-editor-dialog";
import { ProfileEditorDialog } from "@/components/profile-editor-dialog";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const TAB_LABELS: Record<StudioTab, string> = {
  collection: "Collection",
  listings: "Listings",
  offers: "Offers",
  sales: "Sales & orders",
  collections: "Collections",
  activity: "Activity",
};

const LISTING_STATUS: Record<string, { label: string; variant: "success" | "warning" | "muted" | "info" | "live" }> = {
  active: { label: "Active", variant: "live" },
  pending_payment: { label: "Checkout in progress", variant: "warning" },
  sold: { label: "Sold", variant: "success" },
  cancelled: { label: "Cancelled", variant: "muted" },
  expired: { label: "Expired", variant: "muted" },
  ended_unsold: { label: "Ended without sale", variant: "muted" },
};

const ORDER_STATUS: Record<string, { label: string; variant: "success" | "warning" | "muted" | "info" }> = {
  awaiting_payment: { label: "Awaiting payment", variant: "warning" },
  completed: { label: "Completed", variant: "success" },
  cancelled: { label: "Cancelled", variant: "muted" },
  expired: { label: "Expired", variant: "muted" },
};

function ConnectPrompt({
  title,
  body,
  actionLabel,
  onClick,
}: {
  title: string;
  body: string;
  actionLabel: string;
  onClick: () => void;
}) {
  return (
    <div className="mx-auto max-w-2xl px-5 py-20 text-center sm:px-8">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl border border-primary/25 bg-primary/[0.08] text-primary">
        <Wallet className="h-7 w-7" />
      </div>
      <p className="eyebrow mt-7">Creator studio</p>
      <h1 className="display mt-3 text-4xl text-foreground sm:text-5xl">{title}</h1>
      <p className="mx-auto mt-4 max-w-md text-[15px] leading-relaxed text-muted-foreground">{body}</p>
      <Button className="mt-8 h-12 gap-2 px-7" onClick={onClick}>
        {actionLabel} <ArrowRight className="h-4 w-4" />
      </Button>
    </div>
  );
}

export function StudioClient({ initialTab }: { initialTab: StudioTab }) {
  const {
    wallet,
    account,
    ready,
    setAccount,
    ensureAuth,
    openConnect,
  } = useWallet();
  const [tab, setTab] = useState<StudioTab>(initialTab);
  const [listingNft, setListingNft] = useState<NftCardData | null>(null);
  const [collectionDialog, setCollectionDialog] = useState<
    { mode: "new" } | { mode: "edit"; collection: CollectionCardData } | null
  >(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [cancelListing, setCancelListing] = useState<ListingPublic | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const authAttempted = useRef(false);

  const connected = wallet?.status === "connected";
  const locked = wallet?.status === "locked";
  const needsReconnect = wallet?.status === "needs_reconnect";

  const { data, error, isLoading, mutate } = useSWR<{ studio: StudioData }>(
    connected ? "/api/studio" : null,
    (url: string) => apiFetch(url),
    { refreshInterval: 30_000, revalidateOnFocus: true }
  );

  const studio = data?.studio ?? null;
  const currentAccount: AccountPublic | null = account ?? studio?.account ?? null;

  useEffect(() => {
    if (studio?.account && account?.chainPubkey !== studio.account.chainPubkey) {
      setAccount(studio.account);
    }
  }, [studio?.account, account?.chainPubkey, setAccount]);

  useEffect(() => {
    if (!connected || account || authAttempted.current) return;
    authAttempted.current = true;
    (async () => {
      setAuthBusy(true);
      try {
        await ensureAuth();
        void mutate();
      } catch {
        /* the session error panel below handles recovery */
      } finally {
        setAuthBusy(false);
      }
    })();
  }, [connected, account, ensureAuth, mutate]);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    window.history.replaceState(null, "", tab === "collection" ? "/studio" : `/studio?tab=${tab}`);
  }, [tab]);

  const errorMessage = error instanceof Error ? error.message : error ? "The studio could not be loaded." : "";
  const needsSignIn = Boolean(error) && (errorMessage.includes("Connect your wallet") || errorMessage.includes("session") || errorMessage.includes("Sign in"));

  async function retryAuth() {
    if (wallet?.status !== "connected") {
      openConnect(wallet?.status === "locked" ? "unlock" : "choose");
      return;
    }
    setAuthBusy(true);
    try {
      await ensureAuth();
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Sign-in could not be completed.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleCancelListing() {
    if (!cancelListing) return;
    try {
      await ensureAuth();
      await apiFetch(`/api/listings/${cancelListing.id}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "cancel" }),
      });
      toast.success("Listing withdrawn from the marketplace.");
      setCancelListing(null);
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "The listing could not be cancelled.");
    } finally {
    }
  }

  function requireConnectedFor(action: () => void) {
    if (connected) {
      action();
      return;
    }
    openConnect(locked ? "unlock" : "choose");
  }

  const pendingOrders = useMemo(
    () => (studio?.orders ?? []).filter((o) => o.status === "awaiting_payment"),
    [studio?.orders]
  );
  const buyerPendingOrders = pendingOrders.filter((o) => o.role === "buyer");
  const sellerPendingOrders = pendingOrders.filter((o) => o.role === "seller");
  const receivedSorted = useMemo(() => {
    const list = [...(studio?.receivedOffers ?? [])];
    return list.sort((a, b) => {
      if (a.status === "pending" && b.status !== "pending") return -1;
      if (b.status === "pending" && a.status !== "pending") return 1;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [studio?.receivedOffers]);

  if (!ready) {
    return (
      <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
        <Skeleton className="h-4 w-24 rounded-full" />
        <Skeleton className="mt-4 h-12 w-1/2 rounded-2xl" />
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
        </div>
      </div>
    );
  }

  if (!wallet) {
    return (
      <ConnectPrompt
        title="Your studio starts with a wallet."
        body="Connect a Unicity wallet to mint collections, manage listings and auctions, respond to offers, and follow every sale. Your keys stay in your own custody."
        actionLabel="Connect wallet"
        onClick={() => openConnect("choose")}
      />
    );
  }

  if (needsReconnect) {
    return (
      <ConnectPrompt
        title="Reconnect your Unicity wallet."
        body="Your browser lost its connection to the Unicity wallet. Reconnect to return to your studio; your collections and listings are safe in the registry."
        actionLabel="Reconnect wallet"
        onClick={() => openConnect("choose")}
      />
    );
  }

  if (locked && !studio) {
    return (
      <ConnectPrompt
        title="Unlock your wallet to open the studio."
        body="The studio uses your wallet to sign listings, respond to offers, and confirm settlements. Enter your device password to continue."
        actionLabel="Unlock wallet"
        onClick={() => openConnect("unlock")}
      />
    );
  }

  if (needsSignIn || authBusy) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-20 text-center sm:px-8">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl border border-primary/25 bg-primary/[0.08] text-primary">
          {authBusy ? <Loader2 className="h-7 w-7 animate-spin" /> : <LockKeyhole className="h-7 w-7" />}
        </div>
        <p className="eyebrow mt-7">Studio session</p>
        <h1 className="display mt-3 text-4xl text-foreground sm:text-5xl">
          {authBusy ? "Restoring your studio session." : "Sign in again to open your studio."}
        </h1>
        <p className="mx-auto mt-4 max-w-md text-[15px] leading-relaxed text-muted-foreground">
          {authBusy
            ? "Your wallet is signing a fresh challenge so the studio can load your private listings and offers."
            : "The browser session that protects your studio has expired. Signing a fresh challenge with your wallet restores access without moving any funds."}
        </p>
        {!authBusy ? (
          <Button className="mt-8 h-12 gap-2 px-7" onClick={retryAuth}>
            Sign in with my wallet <ArrowRight className="h-4 w-4" />
          </Button>
        ) : null}
      </div>
    );
  }

  if (isLoading && !studio) {
    return (
      <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
        <Skeleton className="h-4 w-24 rounded-full" />
        <Skeleton className="mt-4 h-14 w-1/2 rounded-2xl" />
        <div className="mt-8 grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
        </div>
        <Skeleton className="mt-8 h-10 w-full max-w-2xl rounded-full" />
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="aspect-square rounded-2xl" />)}
        </div>
      </div>
    );
  }

  if (error || !studio) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-20 text-center sm:px-8">
        <p className="eyebrow">Studio unavailable</p>
        <h1 className="display mt-3 text-4xl text-foreground">We could not load your studio.</h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
          {errorMessage || "The registry did not return your studio data. Try again in a moment."}
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-2">
          <Button onClick={() => void mutate()} className="gap-2"><RefreshCw className="h-4 w-4" /> Retry</Button>
          <Button variant="outline" onClick={retryAuth}>Sign in again</Button>
        </div>
      </div>
    );
  }

  const stats = [
    {
      label: "Portfolio floor",
      value: formatUct(studio.stats.portfolioFloor),
      note: "Combined fixed-price asks on works you currently hold.",
      icon: TrendingUp,
    },
    {
      label: "Total sales",
      value: formatUct(studio.stats.totalSales),
      note: "Settled proceeds from works you have sold.",
      icon: Coins,
    },
    {
      label: "Royalties earned",
      value: formatUct(studio.stats.royaltiesEarned),
      note: "Secondary-sale royalties paid to you directly in UCT.",
      icon: Sparkles,
    },
    {
      label: "Active listings",
      value: `${studio.stats.activeListings}`,
      note: `${studio.stats.liveAuctions} of these listings ${studio.stats.liveAuctions === 1 ? "is a live auction" : "are live auctions"}.`,
      icon: Tag,
    },
    {
      label: "Offers received",
      value: `${studio.stats.offersReceived}`,
      note: "Pending offers from collectors on works you hold.",
      icon: HandCoins,
    },
    {
      label: "Pending payments",
      value: `${studio.stats.pendingPayments}`,
      note: "Checkouts you started that still need payment.",
      icon: Wallet,
    },
  ];

  const tabCounts: Record<StudioTab, number | null> = {
    collection: studio.stats.owned,
    listings: studio.listings.filter((l) => l.status === "active" || l.status === "pending_payment").length,
    offers: receivedSorted.filter((o) => o.status === "pending").length + studio.sentOffers.filter((o) => o.status === "pending").length,
    sales: studio.orders.length,
    collections: studio.collections.length,
    activity: null,
  };

  return (
    <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-14">
      {/* Header */}
      <div className="flex flex-col gap-6 border-b border-border/60 pb-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="mb-3 inline-flex items-center gap-2.5">
            <span className="h-px w-8 bg-gradient-to-r from-primary via-ember-light/80 to-petrol-light/70" />
            <span className="h-1 w-1 rotate-45 bg-primary/90" />
            <span className="eyebrow">Creator studio</span>
          </p>
          <h1 className="display text-[2.4rem] leading-[1.04] text-foreground sm:text-[3.3rem]">
            Manage your collections, listings,
            <br className="hidden sm:block" /> offers, and sales{" "}
            <span className="display-italic text-foil text-[1.08em] leading-[0.9]">in one place</span>.
          </h1>
          <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">
            Publish new work, manage every listing and auction, respond to offers, and follow the money from each sale.
            The studio reads directly from the same registry that powers your public page.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2.5">
              <Avatar name={currentAccount?.displayName ?? "Creator"} src={currentAccount?.avatarUrl} seed={wallet.chainPubkey} size={36} />
              <div>
                <p className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                  {currentAccount?.displayName ?? "Creator"}
                  {currentAccount?.verified ? <VerifiedSeal size={13} /> : null}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  @{currentAccount?.handle} · {wallet.balance?.status === "ok" ? `${formatUctNumber(wallet.balance.confirmed, 3)} UCT` : "Balance syncing"}
                </p>
              </div>
            </div>
            {currentAccount ? (
              <Button asChild variant="ghost" size="sm" className="gap-1.5">
                <Link href={`/creators/${currentAccount.handle}`}>
                  <ExternalLink className="h-3.5 w-3.5" /> Public profile
                </Link>
              </Button>
            ) : null}
            <Button variant="outline" size="sm" onClick={() => setProfileOpen(true)} className="gap-1.5">
              <Settings2 className="h-3.5 w-3.5" /> Edit profile
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => setCollectionDialog({ mode: "new" })} className="gap-2">
            <Layers className="h-4 w-4" /> New collection
          </Button>
          <Button asChild className="gap-2">
            <Link href="/create"><Plus className="h-4 w-4" /> Mint a work</Link>
          </Button>
        </div>
      </div>

      {locked ? (
        <div className="mt-6 flex flex-col items-start justify-between gap-3 rounded-2xl border border-amber-400/25 bg-amber-400/[0.06] px-4 py-3.5 sm:flex-row sm:items-center">
          <p className="flex items-start gap-2.5 text-xs leading-relaxed text-amber-100/90">
            <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            Your wallet is locked on this device, so selling actions are disabled. Unlock it to list new work, respond
            to offers, or start a checkout.
          </p>
          <Button size="sm" variant="outline" onClick={() => openConnect("unlock")} className="shrink-0">
            Unlock wallet
          </Button>
        </div>
      ) : null}

      {/* Stats */}
      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {stats.map((stat) => (
          <div key={stat.label} className="surface p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">{stat.label}</p>
              <stat.icon className="h-3.5 w-3.5 text-primary/75" />
            </div>
            <p className="mt-2.5 font-mono text-[1.15rem] text-foreground">{stat.value}</p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">{stat.note}</p>
          </div>
        ))}
      </div>

      {pendingOrders.length > 0 ? (
        <div className="mt-6 flex flex-col items-start justify-between gap-3 rounded-2xl border border-primary/25 bg-primary/[0.06] px-4 py-3.5 sm:flex-row sm:items-center">
          <p className="flex items-start gap-2.5 text-xs leading-relaxed text-primary/90">
            <Wallet className="mt-0.5 h-4 w-4 shrink-0" />
            {buyerPendingOrders.length > 0 && sellerPendingOrders.length > 0
              ? `${buyerPendingOrders.length} checkout${buyerPendingOrders.length === 1 ? "" : "s"} await your payment, and ${sellerPendingOrders.length} sale${sellerPendingOrders.length === 1 ? "" : "s"} await buyer payment.`
              : buyerPendingOrders.length > 0
                ? `${buyerPendingOrders.length === 1 ? "One checkout is waiting for your payment. Open it to finish the UCT transfers and claim the work." : `${buyerPendingOrders.length} checkouts are waiting for your payment. Open each one to finish its UCT transfers.`}`
                : `${sellerPendingOrders.length === 1 ? "A buyer is completing payment for one sale." : `Buyers are completing payment for ${sellerPendingOrders.length} sales.`} Open the orders tab to track them.`}
          </p>
          <Button size="sm" onClick={() => setTab("sales")} className="shrink-0 gap-1.5">
            View orders <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      ) : null}

      <Tabs value={tab} onValueChange={(value) => setTab(value as StudioTab)} className="mt-9">
        <TabsList className="w-full justify-start sm:w-auto">
          {STUDIO_TABS.map((key) => (
            <TabsTrigger key={key} value={key} className="gap-1.5">
              {TAB_LABELS[key]}
              {tabCounts[key] != null ? (
                <span className={cn(
                  "rounded-full px-1.5 py-0.5 font-mono text-[10px]",
                  tab === key ? "bg-background/15" : "bg-background/60 text-muted-foreground"
                )}>
                  {tabCounts[key]}
                </span>
              ) : null}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* Collection */}
        <TabsContent value="collection">
          {studio.owned.length === 0 ? (
            <EmptyState
              icon={<LayoutGrid className="h-6 w-6" />}
              title="Your collection begins here."
              body="Mint a first work into a collection and it will appear in your studio alongside its listing controls, offers, and provenance record."
              action={
                <Button asChild className="gap-2">
                  <Link href="/create">Mint your first work <Sparkles className="h-4 w-4" /></Link>
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {studio.owned.map((nft) => (
                <NftCard
                  key={nft.id}
                  nft={nft}
                  footer={
                    <div className="flex items-center gap-2">
                      <Button asChild size="sm" variant="outline" className="flex-1">
                        <Link href={`/asset/${nft.id}`}>Details</Link>
                      </Button>
                      {nft.listing?.status === "active" ? (
                        <Button asChild size="sm" variant="ghost" className="flex-1">
                          <Link href={`/asset/${nft.id}`}>Manage listing</Link>
                        </Button>
                      ) : nft.listing?.status === "pending_payment" && nft.listing.orderId ? (
                        <Button asChild size="sm" variant="ghost" className="flex-1">
                          <Link href={`/checkout/${nft.listing.orderId}`}>Checkout</Link>
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          className="flex-1 gap-1.5"
                          onClick={() => requireConnectedFor(() => setListingNft(nft))}
                        >
                          <Tag className="h-3.5 w-3.5" /> List
                        </Button>
                      )}
                    </div>
                  }
                />
              ))}
            </div>
          )}
        </TabsContent>

        {/* Listings */}
        <TabsContent value="listings">
          {studio.listings.length === 0 ? (
            <EmptyState
              icon={<Tag className="h-6 w-6" />}
              title="Nothing listed yet."
              body="List a work from your collection at a fixed price or open a timed auction. Active, pending, sold, and expired listings will all be tracked here."
              action={
                studio.owned.length > 0 ? (
                  <Button onClick={() => setTab("collection")} className="gap-2">
                    Choose a work from your collection <ArrowRight className="h-4 w-4" />
                  </Button>
                ) : (
                  <Button asChild><Link href="/create">Mint a work first</Link></Button>
                )
              }
            />
          ) : (
            <div className="space-y-3">
              {studio.listings.map((listing) => {
                const meta = LISTING_STATUS[listing.status] ?? LISTING_STATUS.active;
                const active = listing.status === "active";
                return (
                  <div key={listing.id} className="surface flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                    <Link href={`/asset/${listing.nft.id}`} className="media-shell relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-border/70">
                      <NftMedia nft={listing.nft} />
                      {listing.saleType === "auction" ? (
                        <span className="absolute bottom-1 left-1 rounded-full bg-black/60 px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-wide text-white/85 backdrop-blur-sm">
                          Auction
                        </span>
                      ) : null}
                    </Link>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/asset/${listing.nft.id}`} className="text-sm font-medium text-foreground hover:text-primary">
                          {listing.nft.name}
                        </Link>
                        <Badge variant={meta.variant}>{meta.label}</Badge>
                        {listing.saleType === "auction" ? <Badge variant="secondary" className="gap-1"><Gavel className="h-3 w-3" /> {listing.bidCount} bids</Badge> : null}
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {listing.status === "sold" ? (
                          <>Sold for <span className="font-mono text-foreground">{formatUct(listing.soldPrice ?? listing.price)}</span> on {formatDate(listing.soldAt)}</>
                        ) : listing.status === "pending_payment" ? (
                          <>Buyer checkout at <span className="font-mono text-foreground">{formatUct(listing.orderPrice ?? listing.highestBidPrice ?? listing.price)}</span> · awaiting payment</>
                        ) : listing.status === "active" ? (
                          <>
                            {listing.saleType === "auction" ? (
                              <>{listing.highestBidPrice ? "Current bid" : "Starting at"} <span className="font-mono text-foreground">{formatUct(listing.highestBidPrice ?? listing.price)}</span>{listing.expiresAt ? ` · ends ${formatDate(listing.expiresAt)}` : ""}</>
                            ) : (
                              <>Listed at <span className="font-mono text-foreground">{formatUct(listing.price)}</span>{listing.expiresAt ? ` · ends ${formatDate(listing.expiresAt)}` : " · open until sold"}</>
                            )}
                          </>
                        ) : (
                          <>Listed {formatDate(listing.listedAt)} at <span className="font-mono text-foreground">{formatUct(listing.price)}</span></>
                        )}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {active ? (
                        <Button type="button" size="sm" variant="outline" onClick={() => requireConnectedFor(() => setCancelListing(listing))}>
                          Cancel
                        </Button>
                      ) : listing.status === "pending_payment" && listing.orderId ? (
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/checkout/${listing.orderId}`}>View checkout</Link>
                        </Button>
                      ) : listing.nft.ownerPubkey === currentAccount?.chainPubkey ? (
                        <Button type="button" size="sm" variant="outline" onClick={() => requireConnectedFor(() => setListingNft(listing.nft))}>
                          Relist
                        </Button>
                      ) : null}
                      <Button asChild size="sm" variant="ghost" className="gap-1">
                        <Link href={`/asset/${listing.nft.id}`}>Open <ArrowRight className="h-3 w-3" /></Link>
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* Offers */}
        <TabsContent value="offers">
          <div className="grid gap-8 lg:grid-cols-2">
            <div className="surface p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-foreground">Offers received</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Collectors interested in works you hold. Accepting creates a 24-hour checkout for the bidder.
                  </p>
                </div>
                <Badge variant="warning">{receivedSorted.filter((o) => o.status === "pending").length} pending</Badge>
              </div>
              <OfferList offers={receivedSorted} viewerRole="owner" onChanged={() => void mutate()} />
            </div>
            <div className="surface p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-foreground">Offers you sent</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    When an owner accepts one, a payment button appears here and in your notifications.
                  </p>
                </div>
                <Badge variant="warning">{studio.sentOffers.filter((o) => o.status === "pending").length} pending</Badge>
              </div>
              <OfferList offers={studio.sentOffers} viewerRole="bidder" onChanged={() => void mutate()} />
            </div>
          </div>
        </TabsContent>

        {/* Sales and orders */}
        <TabsContent value="sales">
          {studio.orders.length === 0 ? (
            <EmptyState
              icon={<ListChecks className="h-6 w-6" />}
              title="No orders yet."
              body="Completed purchases and sales appear here with their payment reference. Any checkout still waiting for payment stays at the top until it is settled or expires."
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Button asChild variant="outline"><Link href="/create">Mint a work</Link></Button>
                  <Button asChild><Link href="/explore">Find something to collect</Link></Button>
                </div>
              }
            />
          ) : (
            <div className="space-y-3">
              {studio.orders.map((order) => {
                const meta = ORDER_STATUS[order.status] ?? ORDER_STATUS.awaiting_payment;
                const buyer = order.role === "buyer";
                return (
                  <div key={order.id} className="surface flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                    {order.nft ? (
                      <Link href={`/asset/${order.nft.id}`} className="media-shell h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-border/70">
                        <NftMedia nft={order.nft} />
                      </Link>
                    ) : null}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/asset/${order.nftId}`} className="text-sm font-medium text-foreground hover:text-primary">
                          {order.nft?.name ?? "Collectible"}
                        </Link>
                        <Badge variant={buyer ? "info" : "secondary"}>{buyer ? "Purchase" : "Sale"}</Badge>
                        <Badge variant={meta.variant}>{meta.label}</Badge>
                        <Badge variant="muted" className="capitalize">{order.source}</Badge>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatUct(order.price)} · {buyer ? `from ${order.sellerName ?? shortAddress(order.sellerAddress, 6, 4)}` : `to ${order.buyerName ?? shortAddress(order.buyerAddress, 6, 4)}`} · {formatDate(order.createdAt)}
                      </p>
                      {order.status === "awaiting_payment" ? (
                        <p className="mt-1 text-[11px] text-amber-200/85">
                          {buyer ? `Payment is due by ${formatDate(order.paymentDeadline)}.` : "Waiting for the buyer to complete payment."}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {order.status === "awaiting_payment" ? (
                        <Button asChild size="sm" className="gap-1.5">
                          <Link href={`/checkout/${order.id}`}>{buyer ? "Complete payment" : "View checkout"}</Link>
                        </Button>
                      ) : order.status === "completed" && order.nft ? (
                        <Button asChild size="sm" variant="outline" className="gap-1.5">
                          <a href={`/api/nfts/${order.nft.id}/certificate?download=1`}>Certificate</a>
                        </Button>
                      ) : null}
                      <Button asChild size="sm" variant="ghost">
                        <Link href={`/asset/${order.nftId}`}>Open</Link>
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* Collections */}
        <TabsContent value="collections">
          <div className="mb-5 flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              Collections hold related works and carry the royalty terms applied to each piece.
            </p>
            <Button variant="outline" size="sm" onClick={() => setCollectionDialog({ mode: "new" })} className="gap-1.5">
              <Plus className="h-3.5 w-3.5" /> New collection
            </Button>
          </div>
          {studio.collections.length === 0 ? (
            <EmptyState
              icon={<Layers className="h-6 w-6" />}
              title="Create your first collection."
              body="A collection gives related works a shared page, a coherent story, and consistent royalty terms. You can set it up in under a minute and mint into it right away."
              action={
                <Button onClick={() => setCollectionDialog({ mode: "new" })} className="gap-2">
                  <Plus className="h-4 w-4" /> Create a collection
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {studio.collections.map((collection) => (
                <CollectionCard
                  key={collection.id}
                  collection={collection}
                  footer={
                    <div className="flex items-center gap-2">
                      <Button type="button" size="sm" variant="outline" className="flex-1 gap-1.5" onClick={() => setCollectionDialog({ mode: "edit", collection })}>
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </Button>
                      <Button asChild size="sm" className="flex-1 gap-1.5">
                        <Link href={`/create?collection=${collection.id}`}>Mint into it</Link>
                      </Button>
                    </div>
                  }
                />
              ))}
            </div>
          )}
        </TabsContent>

        {/* Activity */}
        <TabsContent value="activity">
          <div className="surface p-5 sm:p-7">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-foreground">Your recent activity</p>
                <p className="mt-0.5 text-xs text-muted-foreground">Mints, listings, offers, bids, and sales connected to your studio.</p>
              </div>
              <Link href="/activity" className="text-xs text-primary hover:text-foreground">Open the global feed →</Link>
            </div>
            <ActivityFeed items={studio.activity} />
          </div>
        </TabsContent>
      </Tabs>

      {listingNft ? (
        <ListingDialog
          nft={listingNft}
          open={Boolean(listingNft)}
          onOpenChange={(open) => { if (!open) setListingNft(null); }}
          onDone={() => void mutate()}
        />
      ) : null}

      <CollectionEditorDialog
        open={collectionDialog !== null}
        onOpenChange={(open) => { if (!open) setCollectionDialog(null); }}
        collection={collectionDialog?.mode === "edit" ? collectionDialog.collection : null}
        onSaved={() => void mutate()}
      />

      <ProfileEditorDialog open={profileOpen} onOpenChange={setProfileOpen} />

      <ConfirmDialog
        open={cancelListing !== null}
        onOpenChange={(open) => { if (!open) setCancelListing(null); }}
        title={cancelListing?.saleType === "auction" ? "Withdraw this auction?" : "Cancel this listing?"}
        description={
          cancelListing?.saleType === "auction"
            ? "Withdrawing ends the auction immediately. Existing bids will not result in a sale, and the work stays in your collection."
            : "The work will be removed from the marketplace and stay in your collection. You can list it again at any price."
        }
        confirmLabel={cancelListing?.saleType === "auction" ? "Withdraw auction" : "Cancel listing"}
        destructive
        onConfirm={handleCancelListing}
      />
    </div>
  );
}
