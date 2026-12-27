"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Clock,
  Gavel,
  HandCoins,
  Loader2,
  LockKeyhole,
  Tag,
  Timer,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import type { NftDetail } from "@/lib/shared/types";
import { formatUct } from "@/lib/shared/money";
import { formatDate, shortAddress } from "@/lib/shared/format";
import { apiFetch } from "@/lib/client/api";
import { useWallet } from "@/components/providers/wallet-provider";
import { Countdown } from "@/components/countdown";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ListingDialog } from "@/components/listing-dialog";
import { OfferDialog } from "@/components/offer-dialog";
import { BidDialog } from "@/components/bid-dialog";

export function AssetTradePanel({ nft }: { nft: NftDetail }) {
  const router = useRouter();
  const { wallet, ensureAuth, openConnect } = useWallet();
  const [listingOpen, setListingOpen] = useState(false);
  const [offerOpen, setOfferOpen] = useState(false);
  const [bidOpen, setBidOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [busy, setBusy] = useState<null | "buy" | "buyout" | "cancel">(null);
  const [error, setError] = useState("");

  const connected = wallet?.status === "connected";
  const walletPubkey = wallet?.chainPubkey ?? null;
  const isOwner = walletPubkey === nft.ownerPubkey;
  const listing = nft.listing;
  const active = listing?.status === "active";
  const reserved = listing?.status === "pending_payment";
  const isAuction = listing?.saleType === "auction" && active;
  const isFixed = listing?.saleType === "fixed" && active;
  const isBuyerInReserved = reserved && walletPubkey === listing?.buyerPubkey;

  useEffect(() => {
    if (!listing || !["active", "pending_payment"].includes(listing.status)) return;
    if (!listing.expiresAt) return;
    const remaining = new Date(listing.expiresAt).getTime() - Date.now();
    const timer = window.setTimeout(() => router.refresh(), Math.max(500, remaining + 600));
    return () => window.clearTimeout(timer);
  }, [listing, router]);

  function requireWallet(): boolean {
    if (connected) return true;
    openConnect(wallet?.status === "locked" ? "unlock" : "choose");
    return false;
  }

  async function handleBuy() {
    if (!listing || !requireWallet()) return;
    setError("");
    setBusy("buy");
    try {
      await ensureAuth();
      const result = await apiFetch<{ order: { id: string } }>(`/api/listings/${listing.id}/buy`, {
        method: "POST",
      });
      router.push(`/checkout/${result.order.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The checkout could not be started.");
      setBusy(null);
    }
  }

  async function handleBuyout() {
    if (!listing || !requireWallet()) return;
    setError("");
    setBusy("buyout");
    try {
      await ensureAuth();
      const result = await apiFetch<{ order: { id: string } }>(`/api/listings/${listing.id}/buyout`, {
        method: "POST",
      });
      router.push(`/checkout/${result.order.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The buyout could not be started.");
      setBusy(null);
    }
  }

  async function handleCancel() {
    if (!listing || !requireWallet()) return;
    setBusy("cancel");
    setError("");
    try {
      await ensureAuth();
      await apiFetch(`/api/listings/${listing.id}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "cancel" }),
      });
      toast.success("Listing withdrawn.");
      setCancelOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The listing could not be cancelled.");
    } finally {
      setBusy(null);
    }
  }

  function openOffer() {
    if (!requireWallet()) return;
    setOfferOpen(true);
  }

  function openBid() {
    if (!requireWallet()) return;
    setBidOpen(true);
  }

  function openList() {
    if (!requireWallet()) return;
    setListingOpen(true);
  }

  return (
    <div className="surface-elevated p-5 sm:p-6">
      {isAuction && listing ? (
        <>
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
                {listing.highestBidPrice ? "Current bid" : "Starting bid"}
              </p>
              <p className="mt-1.5 font-mono text-[2rem] leading-none text-foreground">
                {formatUct(listing.highestBidPrice ?? listing.price)}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <Badge variant="live" className="gap-1.5 border-primary/30">
                  <span className="status-dot animate-pulse-soft" /> Live auction
                </Badge>
                {listing.hasReserve ? (
                  <Badge variant={listing.reserveMet ? "success" : "warning"}>
                    {listing.reserveMet ? "Reserve met" : "Reserve not met"}
                  </Badge>
                ) : (
                  <Badge variant="muted">No reserve</Badge>
                )}
              </div>
            </div>
            <div className="rounded-xl border border-border/70 bg-background/50 px-3.5 py-2.5 text-right">
              <p className="flex items-center justify-end gap-1.5 text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                <Timer className="h-3 w-3" /> Ends in
              </p>
              <p className="mt-0.5 font-mono text-sm text-foreground">
                <Countdown target={listing.expiresAt} compact={false} />
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl border border-border/60 bg-background/35 px-3.5 py-2.5">
              <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Bids</p>
              <p className="mt-0.5 font-mono text-foreground">{listing.bidCount}</p>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/35 px-3.5 py-2.5">
              <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Next minimum</p>
              <p className="mt-0.5 font-mono text-foreground">{formatUct(listing.minNextBid ?? listing.price)}</p>
            </div>
          </div>

          {listing.highestBidderPubkey ? (() => {
            const leading = nft.bids.find((b) => b.id === listing.highestBidId);
            const label = leading?.bidderName ?? leading?.bidderHandle ?? shortAddress(listing.highestBidderPubkey, 10, 6);
            return (
              <p className="mt-3 text-xs text-muted-foreground">
                Leading bidder:{" "}
                {leading?.bidderHandle ? (
                  <Link href={`/creators/${leading.bidderHandle}`} className="text-foreground hover:text-primary">{label}</Link>
                ) : (
                  <span className="text-foreground">{label}</span>
                )}{" "}
                at <span className="font-mono text-foreground">{formatUct(listing.highestBidPrice ?? listing.price)}</span>.
              </p>
            );
          })() : null}

          {isOwner ? (
            <div className="mt-5 space-y-3">
              <p className="rounded-xl border border-primary/20 bg-primary/[0.06] px-3.5 py-2.5 text-xs text-primary/90">
                You own this work. The auction is open for bids; it will settle automatically when the clock runs out.
              </p>
              <Button type="button" variant="outline" className="w-full" onClick={() => setCancelOpen(true)} disabled={busy !== null}>
                {busy === "cancel" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Withdraw auction
              </Button>
            </div>
          ) : (
            <div className="mt-5 space-y-2.5">
              <Button type="button" onClick={openBid} className="h-12 w-full gap-2">
                <Gavel className="h-4 w-4" /> Place a bid
              </Button>
              {listing.buyoutPrice ? (
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 w-full gap-2"
                  onClick={handleBuyout}
                  disabled={busy !== null}
                >
                  {busy === "buyout" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Tag className="h-4 w-4" />}
                  Buy now for {formatUct(listing.buyoutPrice)}
                </Button>
              ) : null}
              <Button type="button" variant="ghost" className="w-full gap-2" onClick={openOffer}>
                <HandCoins className="h-4 w-4" /> Make a separate offer
              </Button>
            </div>
          )}
        </>
      ) : null}

      {isFixed && listing ? (
        <>
          <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">Price</p>
          <p className="mt-1.5 font-mono text-[2rem] leading-none text-foreground">{formatUct(listing.price)}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Badge variant="secondary">Buy now</Badge>
            {listing.expiresAt ? (
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3 w-3" /> Ends <Countdown target={listing.expiresAt} />
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3 w-3" /> Open until purchased
              </span>
            )}
          </div>
          {isOwner ? (
            <div className="mt-5 space-y-3">
              <p className="rounded-xl border border-primary/20 bg-primary/[0.06] px-3.5 py-2.5 text-xs text-primary/90">
                You own this work and it is listed for sale. Collectors can buy immediately or send offers.
              </p>
              <Button type="button" variant="outline" className="w-full" onClick={() => setCancelOpen(true)} disabled={busy !== null}>
                {busy === "cancel" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Cancel listing
              </Button>
            </div>
          ) : (
            <div className="mt-5 space-y-2.5">
              <Button type="button" onClick={handleBuy} disabled={busy !== null} className="h-12 w-full gap-2">
                {busy === "buy" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wallet className="h-4 w-4" />}
                {busy === "buy" ? "Preparing checkout…" : `Buy now for ${formatUct(listing.price)}`}
              </Button>
              <Button type="button" variant="outline" className="h-11 w-full gap-2" onClick={openOffer}>
                <HandCoins className="h-4 w-4" /> Make an offer
              </Button>
            </div>
          )}
        </>
      ) : null}

      {reserved && listing ? (
        <>
          <Badge variant="warning" className="mb-3">Checkout in progress</Badge>
          <p className="font-mono text-[1.75rem] leading-none text-foreground">{formatUct(listing.orderPrice ?? listing.highestBidPrice ?? listing.price)}</p>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            {isBuyerInReserved
              ? "Your checkout is waiting for payment. Open it to finish the UCT transfers and claim the work."
              : isOwner
                ? "A collector has started checkout. If they do not complete payment before the timer ends, the listing returns automatically."
                : "A collector has started checkout for this work. If the payment window expires, it will return to the market."}
          </p>
          {isBuyerInReserved && listing.orderId ? (
            <Button asChild className="mt-5 h-12 w-full gap-2">
              <Link href={`/checkout/${listing.orderId}`}>Complete checkout <ArrowRight className="h-4 w-4" /></Link>
            </Button>
          ) : null}
        </>
      ) : null}

      {!active && !reserved ? (
        <>
          <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">Availability</p>
          <p className="display mt-1.5 text-[1.8rem] leading-tight text-foreground">Not currently listed</p>
          {nft.lastSalePrice ? (
            <p className="mt-2 text-xs text-muted-foreground">
              Last settled at <span className="font-mono text-foreground">{formatUct(nft.lastSalePrice)}</span>
              {nft.lastSaleAt ? ` on ${formatDate(nft.lastSaleAt)}` : ""}.
            </p>
          ) : (
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              This work is held in a private collection. You can still make an offer directly to the owner.
            </p>
          )}
          <div className="mt-5 space-y-2.5">
            {isOwner ? (
              <>
                <p className="rounded-xl border border-primary/20 bg-primary/[0.06] px-3.5 py-2.5 text-xs text-primary/90">
                  This work is in your collection. List it at a fixed price or open an auction whenever you are ready.
                </p>
                <Button type="button" className="h-12 w-full gap-2" onClick={openList}>
                  <Tag className="h-4 w-4" /> List for sale
                </Button>
              </>
            ) : (
              <>
                <Button type="button" className="h-11 w-full gap-2" onClick={openOffer}>
                  <HandCoins className="h-4 w-4" /> Make an offer
                </Button>
                <Button type="button" variant="outline" className="h-11 w-full gap-2" asChild>
                  <Link href={`/collections/${nft.collectionSlug}`}>View the collection</Link>
                </Button>
              </>
            )}
          </div>
        </>
      ) : null}

      {nft.highestOffer && (active || !reserved) ? (
        <div className="mt-5 flex items-center justify-between rounded-xl border border-amber-400/20 bg-amber-400/[0.05] px-3.5 py-2.5 text-xs">
          <span className="text-amber-100/85">
            {nft.offersCount ?? 1} active offer{nft.offersCount === 1 ? "" : "s"}
          </span>
          <span className="font-mono text-amber-100">Best {formatUct(nft.highestOffer)}</span>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="mt-4 rounded-xl border border-destructive/35 bg-destructive/10 px-3.5 py-3 text-xs leading-relaxed text-red-200">
          {error}
        </p>
      ) : null}

      {!connected ? (
        <button
          type="button"
          onClick={() => openConnect(wallet?.status === "locked" ? "unlock" : "choose")}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border/80 px-4 py-3 text-xs text-muted-foreground transition-colors hover:border-primary/35 hover:text-foreground"
        >
          {wallet?.status === "locked" ? <LockKeyhole className="h-3.5 w-3.5" /> : <Wallet className="h-3.5 w-3.5" />}
          {wallet?.status === "locked" ? "Unlock your wallet to trade" : "Connect a wallet to buy, bid, or offer"}
        </button>
      ) : null}

      <div className="mt-5 space-y-2 border-t border-border/60 pt-4 text-[11px] leading-relaxed text-muted-foreground">
        <p>
          Checkout settles in UCT directly from your wallet to the seller and, when applicable, the creator&apos;s
          royalty address. No funds are held by Frani Mint.
        </p>
        <p>
          {nft.royaltyBps > 0
            ? `${nft.royaltyBps / 100}% creator royalty applies to secondary sales.`
            : "The creator has set no secondary royalty on this work."}{" "}
          Marketplace fee: 0% during launch.
        </p>
      </div>

      {listing && isAuction ? (
        <BidDialog listing={listing} nftName={nft.name} open={bidOpen} onOpenChange={setBidOpen} />
      ) : null}
      <OfferDialog nft={nft} open={offerOpen} onOpenChange={setOfferOpen} />
      <ListingDialog nft={nft} open={listingOpen} onOpenChange={setListingOpen} />
      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title={isAuction ? "Withdraw this auction?" : "Cancel this listing?"}
        description={
          isAuction
            ? "The auction will close immediately and existing bids will not result in a sale. You can relist the work whenever you like."
            : "The listing will disappear from the marketplace. The work stays in your collection and can be listed again at any price."
        }
        confirmLabel={isAuction ? "Withdraw auction" : "Cancel listing"}
        destructive
        onConfirm={handleCancel}
      />
    </div>
  );
}
