"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import type { NftCardData } from "@/lib/shared/types";
import { OFFER_DURATIONS } from "@/lib/shared/constants";
import { formatUct, normalizeUctInput, toBaseUnits } from "@/lib/shared/money";
import { apiFetch } from "@/lib/client/api";
import { useWallet } from "@/components/providers/wallet-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export function OfferDialog({
  nft,
  open,
  onOpenChange,
  onDone,
}: {
  nft: NftCardData;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDone?: () => void;
}) {
  const router = useRouter();
  const { wallet, ensureAuth, openConnect } = useWallet();
  const connected = wallet?.status === "connected";
  const [price, setPrice] = useState("");
  const [expiry, setExpiry] = useState("72");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setPrice("");
    setExpiry("72");
    setMessage("");
    setError("");
    setBusy(false);
  }, [open]);

  const listingPrice =
    nft.listing?.status === "active"
      ? nft.listing.saleType === "auction"
        ? nft.listing.highestBidPrice ?? nft.listing.price
        : nft.listing.price
      : null;

  function suggestion(percent: number) {
    if (!listingPrice) return "";
    try {
      const base = toBaseUnits(listingPrice);
      const next = (base * BigInt(percent)) / 100n;
      const whole = Number(next / 10n ** 18n);
      const frac = next % 10n ** 18n;
      const decimals = frac === 0n ? "" : `.${frac.toString().padStart(18, "0").slice(0, 4).replace(/0+$/, "")}`;
      return `${whole}${decimals}`;
    } catch {
      return "";
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (!connected) {
      openConnect();
      return;
    }
    const normalized = normalizeUctInput(price);
    if (!normalized || Number(normalized) <= 0) {
      setError("Enter a valid offer greater than zero, with up to six decimal places.");
      return;
    }
    setBusy(true);
    try {
      await ensureAuth();
      await apiFetch("/api/offers", {
        method: "POST",
        body: JSON.stringify({
          nftId: nft.id,
          price: normalized,
          expiresInHours: Number(expiry),
          message: message.trim(),
        }),
      });
      toast.success(`Offer of ${formatUct(normalized)} sent to ${nft.ownerName}.`);
      onOpenChange(false);
      onDone?.();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The offer could not be placed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!busy) onOpenChange(next); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Make an offer</DialogTitle>
          <DialogDescription>
            Offer to buy {nft.name} from {nft.ownerName}. If they accept, you will receive a checkout link and have 24
            hours to settle in UCT.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="offer-price">Your offer (UCT)</Label>
              {listingPrice ? (
                <span className="text-[11px] text-muted-foreground">Reference price {formatUct(listingPrice)}</span>
              ) : null}
            </div>
            <div className="relative">
              <Input
                id="offer-price"
                inputMode="decimal"
                placeholder="Enter an amount"
                value={price}
                onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ""))}
                className="pr-14 font-mono"
                autoFocus
              />
              <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">UCT</span>
            </div>
            {listingPrice ? (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {[
                  { label: "90% of reference", percent: 90 },
                  { label: "80% of reference", percent: 80 },
                  { label: "70% of reference", percent: 70 },
                ].map((option) => {
                  const value = suggestion(option.percent);
                  if (!value) return null;
                  return (
                    <button
                      key={option.percent}
                      type="button"
                      onClick={() => setPrice(value)}
                      className="chip px-2.5 py-1 text-[11px] hover:border-primary/40"
                    >
                      {option.label} · {value}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label>Offer valid for</Label>
            <div className="flex flex-wrap gap-1.5">
              {OFFER_DURATIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setExpiry(option.value)}
                  className={cn("chip px-3 py-1.5 text-xs", expiry === option.value && "chip-active")}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="offer-message">Note to the owner (optional)</Label>
              <span className="text-[11px] text-muted-foreground">{message.length} / 280</span>
            </div>
            <Textarea
              id="offer-message"
              placeholder="Add a short note if it helps the owner understand your offer."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={280}
              rows={2}
            />
          </div>

          {error ? (
            <p role="alert" className="rounded-xl border border-destructive/35 bg-destructive/10 px-3.5 py-3 text-xs leading-relaxed text-destructive">
              {error}
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button>
            {connected ? (
              <Button type="submit" disabled={busy || !price.trim()} className="gap-2">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                {busy ? "Sending offer…" : "Send offer"}
              </Button>
            ) : (
              <Button type="button" onClick={() => openConnect()}>Connect wallet to offer</Button>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
