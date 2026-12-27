"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Gavel, Loader2 } from "lucide-react";
import { toast } from "sonner";
import type { ListingPublic } from "@/lib/shared/types";
import { buildBidMessage } from "@/lib/shared/messages";
import { formatUct, minimumNextBid, normalizeUctInput, toBaseUnits } from "@/lib/shared/money";
import { apiFetch } from "@/lib/client/api";
import { useWallet } from "@/components/providers/wallet-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function BidDialog({
  listing,
  nftName,
  open,
  onOpenChange,
  onDone,
}: {
  listing: ListingPublic;
  nftName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDone?: () => void;
}) {
  const router = useRouter();
  const { wallet, ensureAuth, signMessage, openConnect } = useWallet();
  const connected = wallet?.status === "connected";
  const minNext =
    listing.minNextBid ??
    minimumNextBid({ startPrice: listing.price, highestBid: listing.highestBidPrice, minIncrement: listing.minIncrement });
  const [amount, setAmount] = useState(minNext);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setAmount(minNext);
    setError("");
    setBusy(false);
  }, [open, minNext]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (!connected || !wallet) {
      openConnect();
      return;
    }
    const normalized = normalizeUctInput(amount);
    if (!normalized) {
      setError("Enter a valid bid with up to six decimal places.");
      return;
    }
    try {
      if (toBaseUnits(normalized) < toBaseUnits(minNext)) {
        setError(`The next bid must be at least ${formatUct(minNext)}.`);
        return;
      }
    } catch {
      setError("Enter a valid bid amount.");
      return;
    }
    if (listing.buyoutPrice && toBaseUnits(normalized) >= toBaseUnits(listing.buyoutPrice)) {
      setError(`This amount meets the buyout price of ${formatUct(listing.buyoutPrice)}. Use Buy Now instead.`);
      return;
    }
    setBusy(true);
    try {
      await ensureAuth();
      const message = buildBidMessage({
        listingId: listing.id,
        bidderPubkey: wallet.chainPubkey,
        amount: normalized,
      });
      const signature = await signMessage(message);
      await apiFetch(`/api/listings/${listing.id}/bids`, {
        method: "POST",
        body: JSON.stringify({ amount: normalized, signature }),
      });
      toast.success(`Bid placed at ${formatUct(normalized)}.`);
      onOpenChange(false);
      onDone?.();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The bid could not be placed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!busy) onOpenChange(next); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Place a bid</DialogTitle>
          <DialogDescription>
            Bid on {nftName}. The minimum next bid is {formatUct(minNext)}. Winning bidders have 24 hours after the
            auction closes to complete payment in UCT.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="bid-amount">Your bid (UCT)</Label>
            <div className="relative">
              <Input
                id="bid-amount"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))}
                className="pr-14 font-mono"
                autoFocus
              />
              <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">UCT</span>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {[minNext, (() => {
                try {
                  return (Number(minNext) * 1.05).toFixed(2).replace(/\.?0+$/, "");
                } catch {
                  return minNext;
                }
              })()].map((option, index) => (
                <button
                  key={`${option}-${index}`}
                  type="button"
                  onClick={() => setAmount(option)}
                  className="chip px-2.5 py-1 text-[11px]"
                >
                  {index === 0 ? "Minimum" : "+5%"} · {option}
                </button>
              ))}
            </div>
          </div>
          <div className="rounded-xl border border-border/70 bg-muted/25 px-4 py-3 text-[11.5px] leading-relaxed text-muted-foreground">
            If another collector outbids you, your bid is simply superseded — no funds leave your wallet until you win
            and complete checkout. Bids in the final five minutes extend the auction by five minutes.
          </div>
          {error ? (
            <p role="alert" className="rounded-xl border border-destructive/35 bg-destructive/10 px-3.5 py-3 text-xs leading-relaxed text-destructive">
              {error}
            </p>
          ) : null}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button>
            {connected ? (
              <Button type="submit" disabled={busy || !amount.trim()} className="gap-2">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Gavel className="h-4 w-4" />}
                {busy ? "Signing bid…" : "Sign and place bid"}
              </Button>
            ) : (
              <Button type="button" onClick={() => openConnect()}>Connect wallet to bid</Button>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
