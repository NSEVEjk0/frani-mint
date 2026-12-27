"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, Heart, Timer } from "lucide-react";
import { toast } from "sonner";
import type { NftCardData } from "@/lib/shared/types";
import { formatUct } from "@/lib/shared/money";
import { shortAddress } from "@/lib/shared/format";
import { apiFetch } from "@/lib/client/api";
import { FAVORITES_EVENT, isLocallyFavorite, toggleLocalFavorite } from "@/lib/client/favorites";
import { useWallet } from "@/components/providers/wallet-provider";
import { NftMedia } from "@/components/nft-media";
import { Countdown } from "@/components/countdown";
import { VerifiedSeal } from "@/components/verified-seal";
import { Avatar } from "@/components/avatar";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

function listingLabel(nft: NftCardData): { label: string; value: string; sub?: React.ReactNode } {
  const listing = nft.listing;
  if (listing && (listing.status === "active" || listing.status === "pending_payment")) {
    if (listing.status === "pending_payment") {
      return { label: "Reserved", value: formatUct(listing.orderPrice ?? (listing.saleType === "auction" && listing.highestBidPrice ? listing.highestBidPrice : listing.price)) };
    }
    if (listing.saleType === "auction") {
      return {
        label: listing.highestBidPrice ? "Current bid" : "Starting bid",
        value: formatUct(listing.highestBidPrice ?? listing.price),
        sub: listing.expiresAt ? (
          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
            <Timer className="h-3 w-3" /> <Countdown target={listing.expiresAt} />
          </span>
        ) : null,
      };
    }
    return {
      label: "Price",
      value: formatUct(listing.price),
      sub: listing.expiresAt ? (
        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
          <Timer className="h-3 w-3" /> <Countdown target={listing.expiresAt} />
        </span>
      ) : null,
    };
  }
  if (nft.lastSalePrice) {
    return { label: "Last sale", value: formatUct(nft.lastSalePrice) };
  }
  return { label: "Status", value: "Unlisted" };
}

export function NftCard({
  nft,
  className,
  priority = false,
  compact = false,
  footer,
}: {
  nft: NftCardData;
  className?: string;
  priority?: boolean;
  compact?: boolean;
  footer?: React.ReactNode;
}) {
  const { wallet, ensureAuth, openConnect } = useWallet();
  const [favorite, setFavorite] = useState(nft.isFavorite);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setFavorite(wallet?.status === "connected" ? nft.isFavorite : nft.isFavorite || isLocallyFavorite(nft.id));
  }, [nft.id, nft.isFavorite, wallet?.status]);

  async function handleFavorite(event: React.MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    if (busy) return;
    if (!wallet || wallet.status !== "connected") {
      openConnect();
      return;
    }
    setBusy(true);
    const previous = favorite;
    setFavorite(!previous);
    try {
      await ensureAuth();
      const result = await apiFetch<{ favorited: boolean; count: number }>(`/api/nfts/${nft.id}/favorite`, {
        method: "POST",
      });
      setFavorite(result.favorited);
      window.dispatchEvent(new CustomEvent(FAVORITES_EVENT));
    } catch (error) {
      setFavorite(previous);
      toast.error(error instanceof Error ? error.message : "Could not update your saved works.");
    } finally {
      setBusy(false);
    }
  }

  function handleGuestFavorite(event: React.MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    if (wallet && wallet.status !== "connected") {
      openConnect(wallet.status === "locked" ? "unlock" : "choose");
      return;
    }
    const next = toggleLocalFavorite(nft.id);
    setFavorite(next);
  }

  const price = listingLabel(nft);
  const listing = nft.listing;
  const isAuction = listing?.saleType === "auction" && listing.status === "active";
  const editionLabel = nft.editionSize > 1 ? `${nft.editionNumber} / ${nft.editionSize}` : "1 / 1";
  const href = `/asset/${nft.id}`;

  return (
    <article className={cn("group surface card-lift relative flex flex-col overflow-hidden", className)}>
      <Link href={href} className="relative block rounded-2xl" aria-label={`View ${nft.name}`}>
        <div className={cn("media-shell relative aspect-square w-full overflow-hidden", compact && "aspect-[4/3]")}>
          <div className="h-full w-full transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.035]">
            <NftMedia nft={nft} priority={priority} />
          </div>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/10 opacity-70 transition-opacity duration-500 group-hover:opacity-95" />
          <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
            {isAuction ? (
              <Badge variant="live" className="glass-strong gap-1.5 border-primary/30 px-2.5 text-[10px] uppercase tracking-[0.14em]">
                <span className="status-dot animate-pulse-soft" /> Live auction
              </Badge>
            ) : listing?.status === "active" ? (
              <Badge variant="secondary" className="glass-strong border-border/70 text-[10px] uppercase tracking-[0.14em]">
                Buy now
              </Badge>
            ) : null}
            {nft.editionSize > 1 ? (
              <Badge variant="secondary" className="glass-strong border-border/70 font-mono text-[10px]">
                Edition {editionLabel}
              </Badge>
            ) : null}
          </div>
          <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between opacity-0 transition-all duration-300 group-hover:opacity-100">
            <span className="glass-strong inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium text-foreground">
              Open work <ArrowUpRight className="h-3 w-3" />
            </span>
          </div>
        </div>
      </Link>

      <button
        type="button"
        onClick={wallet?.status === "connected" ? handleFavorite : handleGuestFavorite}
        aria-label={favorite ? `Remove ${nft.name} from saved works` : `Save ${nft.name}`}
        aria-pressed={favorite}
        className={cn(
          "absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur-md transition-all",
          favorite
            ? "border-primary/50 bg-primary/20 text-primary"
            : "border-white/10 bg-black/35 text-white/80 hover:border-white/25 hover:text-white"
        )}
      >
        <Heart className={cn("h-3.5 w-3.5", favorite && "fill-current")} />
      </button>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <Link
            href={`/collections/${nft.collectionSlug}`}
            className="inline-flex min-w-0 items-center gap-1 truncate text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:text-primary"
          >
            <span className="truncate">{nft.collectionName}</span>
            {nft.collectionVerified ? <VerifiedSeal size={13} /> : null}
          </Link>
          <span className="shrink-0 font-mono text-[10px] text-muted-foreground/80">{editionLabel}</span>
        </div>

        <Link href={href} className="mt-1.5 block">
          <h3 className={cn(
            "display leading-tight text-foreground transition-colors group-hover:text-primary",
            compact ? "line-clamp-1 text-[1.3rem]" : "line-clamp-2 text-[1.35rem]"
          )}>
            {nft.name}
          </h3>
        </Link>

        <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
          <Avatar
            name={nft.creatorName}
            src={nft.creatorAvatarUrl}
            seed={nft.creatorPubkey}
            size={20}
          />
          <Link
            href={`/creators/${nft.creatorHandle}`}
            className="inline-flex min-w-0 items-center gap-1 truncate transition-colors hover:text-foreground"
          >
            <span className="truncate">{nft.creatorName}</span>
            {nft.creatorVerified ? <VerifiedSeal size={12} /> : null}
          </Link>
          {!compact && nft.offersCount ? (
            <span className="ml-auto shrink-0 text-[11px] text-amber-200/85">
              {nft.offersCount} offer{nft.offersCount === 1 ? "" : "s"}
            </span>
          ) : null}
        </div>

        {nft.description && !compact ? (
          <p className="mt-3 line-clamp-2 text-[13px] leading-relaxed text-muted-foreground/90">
            {nft.description}
          </p>
        ) : null}

        <div className="mt-auto flex items-end justify-between gap-3 border-t border-border/60 pt-4">
          <div className="min-w-0">
            <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
              {price.label}
            </p>
            <p className={cn("mt-0.5 font-mono text-[15px] font-medium", listing || nft.lastSalePrice ? "text-foreground" : "text-muted-foreground")}>
              {price.value}
            </p>
          </div>
          <div className="flex flex-col items-end gap-0.5 text-right">
            {price.sub ?? (
              <span className="text-[11px] text-muted-foreground">
                {nft.ownerHandle ? `Owned by ${nft.ownerHandle.startsWith("collector") ? shortAddress(nft.ownerAddress, 6, 4) : `@${nft.ownerHandle}`}` : shortAddress(nft.ownerAddress, 6, 4)}
              </span>
            )}
            {!compact && nft.highestOffer ? (
              <span className="text-[11px] text-amber-200/80">
                Best offer {formatUct(nft.highestOffer)}
              </span>
            ) : null}
          </div>
        </div>

        {footer ? (
          <div className="mt-4 border-t border-border/60 pt-3">{footer}</div>
        ) : null}
      </div>
    </article>
  );
}

export function NftCardSkeleton({ compact = false }: { compact?: boolean }) {
  return (
    <div className="surface overflow-hidden">
      <div className={cn("animate-pulse bg-secondary", compact ? "aspect-[4/3]" : "aspect-square")} />
      <div className="space-y-3 p-5">
        <div className="h-3 w-1/3 animate-pulse rounded bg-secondary" />
        <div className="h-6 w-2/3 animate-pulse rounded bg-secondary" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-secondary" />
        <div className="h-10 w-full animate-pulse rounded bg-secondary/70" />
      </div>
    </div>
  );
}
