"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, MailOpen, X } from "lucide-react";
import { toast } from "sonner";
import type { OfferPublic } from "@/lib/shared/types";
import { buildOfferAcceptMessage } from "@/lib/shared/messages";
import { formatUct } from "@/lib/shared/money";
import { formatDate } from "@/lib/shared/format";
import { apiFetch } from "@/lib/client/api";
import { useWallet } from "@/components/providers/wallet-provider";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { NftMedia } from "@/components/nft-media";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const STATUS_LABEL: Record<string, { label: string; variant: "muted" | "warning" | "success" | "info" | "destructive" }> = {
  pending: { label: "Pending", variant: "warning" },
  accepted: { label: "Accepted · awaiting payment", variant: "info" },
  rejected: { label: "Declined", variant: "muted" },
  withdrawn: { label: "Withdrawn", variant: "muted" },
  expired: { label: "Expired", variant: "muted" },
  completed: { label: "Completed", variant: "success" },
  cancelled: { label: "Payment cancelled", variant: "muted" },
};

export function OfferList({
  offers,
  viewerRole,
  nftId,
  className,
  onChanged,
}: {
  offers: OfferPublic[];
  viewerRole: "owner" | "bidder" | "none";
  nftId?: string;
  className?: string;
  onChanged?: () => void;
}) {
  const router = useRouter();
  const { wallet, ensureAuth, signMessage, openConnect } = useWallet();
  const [busyId, setBusyId] = useState<string | null>(null);

  async function act(offer: OfferPublic, action: "accept" | "reject" | "withdraw") {
    if (!wallet || wallet.status !== "connected") {
      openConnect(wallet?.status === "locked" ? "unlock" : "choose");
      return;
    }
    setBusyId(offer.id);
    try {
      await ensureAuth();
      let signature: string | undefined;
      if (action === "accept") {
        const message = buildOfferAcceptMessage({
          offerId: offer.id,
          nftId: nftId ?? offer.nftId,
          sellerPubkey: wallet.chainPubkey,
          price: offer.price,
        });
        signature = await signMessage(message);
      }
      const result = await apiFetch<{ order?: { id: string } }>(`/api/offers/${offer.id}`, {
        method: "PATCH",
        body: JSON.stringify({ action, signature }),
      });
      if (action === "accept") {
        toast.success(
          result.order
            ? `Offer accepted. The buyer has 24 hours to complete payment.`
            : "Offer accepted. The buyer has been notified."
        );
      } else if (action === "reject") {
        toast.success("Offer declined.");
      } else {
        toast.success("Offer withdrawn.");
      }
      onChanged?.();
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The offer could not be updated.");
    } finally {
      setBusyId(null);
    }
  }

  if (offers.length === 0) {
    return (
      <div className={cn("rounded-2xl border border-dashed border-border/70 px-5 py-10 text-center text-sm text-muted-foreground", className)}>
        {viewerRole === "bidder"
          ? "You have not sent any offers yet. Open any work and choose Make an offer to send a proposal to its owner."
          : viewerRole === "owner"
            ? "No offers yet. Collectors can make an offer from the work page at any time."
            : "No offers yet."}
      </div>
    );
  }

  return (
    <div className={cn("divide-y divide-border/60", className)}>
      {offers.map((offer) => {
        const meta = STATUS_LABEL[offer.status] ?? STATUS_LABEL.pending;
        const canAccept = viewerRole === "owner" && offer.status === "pending" && (!nftId || offer.nftId === nftId);
        const canWithdraw = viewerRole === "bidder" && offer.status === "pending";
        const busy = busyId === offer.id;
        return (
          <div key={offer.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              {offer.nft ? (
                <Link href={`/asset/${offer.nft.id}`} className="media-shell h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-border/70">
                  <NftMedia nft={offer.nft} />
                </Link>
              ) : (
                <Avatar name={offer.bidderName || offer.bidderHandle || "Collector"} src={offer.bidderAvatarUrl} seed={offer.bidderPubkey} size={36} />
              )}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  {offer.nft ? (
                    <Link href={`/asset/${offer.nft.id}`} className="text-sm font-medium text-foreground hover:text-primary">
                      {offer.nft.name}
                    </Link>
                  ) : null}
                  <p className="text-sm font-medium text-foreground">
                    {offer.nft ? "Offer from " : ""}
                    {offer.bidderName || (offer.bidderHandle ? `@${offer.bidderHandle}` : "A collector")}
                  </p>
                  <span className="font-mono text-sm text-primary">{formatUct(offer.price)}</span>
                  <Badge variant={meta.variant} className="px-2 py-0 text-[10px]">{meta.label}</Badge>
                </div>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Placed {formatDate(offer.createdAt)} · valid until {formatDate(offer.expiresAt)}
                </p>
                {offer.message ? (
                  <p className="mt-1.5 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
                    “{offer.message}”
                  </p>
                ) : null}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 sm:pl-4">
              {canAccept ? (
                <>
                  <Button type="button" size="sm" variant="outline" onClick={() => void act(offer, "reject")} disabled={busy}>
                    Decline
                  </Button>
                  <Button type="button" size="sm" onClick={() => void act(offer, "accept")} disabled={busy} className="gap-1.5">
                    {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                    Accept
                  </Button>
                </>
              ) : canWithdraw ? (
                <Button type="button" size="sm" variant="outline" onClick={() => void act(offer, "withdraw")} disabled={busy} className="gap-1.5">
                  {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-3.5 w-3.5" />}
                  Withdraw
                </Button>
              ) : offer.status === "accepted" && offer.orderId ? (
                viewerRole === "bidder" ? (
                  <Button asChild size="sm" className="gap-1.5">
                    <Link href={`/checkout/${offer.orderId}`}>Complete payment</Link>
                  </Button>
                ) : (
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/checkout/${offer.orderId}`}>View checkout</Link>
                  </Button>
                )
              ) : offer.status === "pending" ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <MailOpen className="h-3.5 w-3.5" /> Awaiting owner
                </span>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
