"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Gavel, Loader2, Tag } from "lucide-react";
import { toast } from "sonner";
import type { NftCardData } from "@/lib/shared/types";
import { AUCTION_DURATIONS, LISTING_DURATIONS } from "@/lib/shared/constants";
import { defaultMinIncrement, formatUct } from "@/lib/shared/money";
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
import { cn } from "@/lib/utils";

export function ListingDialog({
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
  const { wallet, ensureAuth, signMessage, openConnect } = useWallet();
  const connected = wallet?.status === "connected";
  const [saleType, setSaleType] = useState<"fixed" | "auction">("fixed");
  const [price, setPrice] = useState("");
  const [duration, setDuration] = useState("7");
  const [reserve, setReserve] = useState("");
  const [buyout, setBuyout] = useState("");
  const [increment, setIncrement] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setSaleType("fixed");
    setPrice("");
    setDuration("7");
    setReserve("");
    setBuyout("");
    setIncrement("");
    setError("");
    setBusy(false);
  }, [open]);

  function changeSaleType(next: "fixed" | "auction") {
    setSaleType(next);
    setDuration(next === "auction" ? "72" : "7");
    setError("");
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (!connected) {
      openConnect();
      return;
    }
    const priceNumber = Number(price);
    if (!Number.isFinite(priceNumber) || priceNumber <= 0) {
      setError("Enter a price greater than zero.");
      return;
    }
    if (!/^\d+(\.\d{1,6})?$/.test(price.trim())) {
      setError("Prices support up to six decimal places.");
      return;
    }
    const durationHours = saleType === "fixed" ? Number(duration) * 24 : Number(duration);
    if (saleType === "auction") {
      if (reserve.trim() && Number(reserve) < priceNumber) {
        setError("The reserve price cannot be lower than the starting bid.");
        return;
      }
      if (buyout.trim() && Number(buyout) < Number(reserve.trim() || price)) {
        setError("The buyout price must be at least the reserve price.");
        return;
      }
    }
    setBusy(true);
    try {
      await ensureAuth();
      const prepared = await apiFetch<{ draftId: string; message: string }>("/api/listings/prepare", {
        method: "POST",
        body: JSON.stringify({
          nftId: nft.id,
          saleType,
          price: price.trim(),
          durationHours,
          reservePrice: saleType === "auction" && reserve.trim() ? reserve.trim() : null,
          buyoutPrice: saleType === "auction" && buyout.trim() ? buyout.trim() : null,
          minIncrement: saleType === "auction" ? increment.trim() || defaultMinIncrement(price.trim()) : null,
        }),
      });
      const signature = await signMessage(prepared.message);
      await apiFetch("/api/listings", {
        method: "POST",
        body: JSON.stringify({ draftId: prepared.draftId, signature }),
      });
      toast.success(
        saleType === "auction"
          ? `${nft.name} is now live at auction.`
          : `${nft.name} is now listed for ${formatUct(price.trim())}.`
      );
      onOpenChange(false);
      onDone?.();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The listing could not be published.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!busy) onOpenChange(next); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>List {nft.name}</DialogTitle>
          <DialogDescription>
            Choose a fixed price or open a timed auction. Your wallet will sign the listing terms, which remain attached
            to the work as part of its provenance if it sells.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => changeSaleType("fixed")}
              aria-pressed={saleType === "fixed"}
              className={cn(
                "flex flex-col items-start gap-1 rounded-2xl border p-4 text-left transition-all",
                saleType === "fixed"
                  ? "border-primary/55 bg-primary/[0.08] ring-1 ring-primary/25"
                  : "border-border/80 hover:border-primary/30"
              )}
            >
              <Tag className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium">Fixed price</span>
              <span className="text-[11px] leading-relaxed text-muted-foreground">A collector can buy immediately at your price.</span>
            </button>
            <button
              type="button"
              onClick={() => changeSaleType("auction")}
              aria-pressed={saleType === "auction"}
              className={cn(
                "flex flex-col items-start gap-1 rounded-2xl border p-4 text-left transition-all",
                saleType === "auction"
                  ? "border-primary/55 bg-primary/[0.08] ring-1 ring-primary/25"
                  : "border-border/80 hover:border-primary/30"
              )}
            >
              <Gavel className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium">Timed auction</span>
              <span className="text-[11px] leading-relaxed text-muted-foreground">Bidders compete until the clock runs out.</span>
            </button>
          </div>

          <div className="space-y-2">
            <Label htmlFor="listing-price">{saleType === "auction" ? "Starting bid (UCT)" : "Price (UCT)"}</Label>
            <div className="relative">
              <Input
                id="listing-price"
                inputMode="decimal"
                placeholder="e.g. 25"
                value={price}
                onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ""))}
                className="pr-14 font-mono"
                autoFocus
              />
              <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">UCT</span>
            </div>
          </div>

          <div className="space-y-2">
            <Label>{saleType === "auction" ? "Auction length" : "Listing duration"}</Label>
            <div className="flex flex-wrap gap-1.5">
              {(saleType === "auction" ? AUCTION_DURATIONS : LISTING_DURATIONS).map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setDuration(option.value)}
                  className={cn("chip px-3 py-1.5 text-xs", duration === option.value && "chip-active")}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {saleType === "auction" ? (
            <div className="grid gap-4 rounded-2xl border border-border/70 bg-muted/25 p-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="listing-reserve" className="text-xs">Reserve price (optional)</Label>
                <Input id="listing-reserve" inputMode="decimal" placeholder="No reserve" value={reserve} onChange={(e) => setReserve(e.target.value.replace(/[^\d.]/g, ""))} className="h-10 font-mono text-xs" />
                <p className="text-[10.5px] leading-relaxed text-muted-foreground">Hidden from bidders; bids below it are shown as below reserve.</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="listing-buyout" className="text-xs">Buyout price (optional)</Label>
                <Input id="listing-buyout" inputMode="decimal" placeholder="No buyout" value={buyout} onChange={(e) => setBuyout(e.target.value.replace(/[^\d.]/g, ""))} className="h-10 font-mono text-xs" />
                <p className="text-[10.5px] leading-relaxed text-muted-foreground">Lets a collector end the auction early at a set price.</p>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="listing-increment" className="text-xs">Minimum bid increment (optional)</Label>
                <Input id="listing-increment" inputMode="decimal" placeholder={price ? `Default ${defaultMinIncrement(price)}` : "Default 5% of start"} value={increment} onChange={(e) => setIncrement(e.target.value.replace(/[^\d.]/g, ""))} className="h-10 font-mono text-xs" />
              </div>
              <p className="text-[11px] leading-relaxed text-muted-foreground sm:col-span-2">
                Bids placed in the final five minutes extend the auction by five minutes, so a late bid never sneaks past
                the clock. The highest bidder receives 24 hours to complete payment once the auction closes.
              </p>
            </div>
          ) : null}

          <div className="rounded-xl border border-border/70 bg-muted/25 px-4 py-3 text-[11.5px] leading-relaxed text-muted-foreground">
            Frani Mint charges no marketplace fee during launch. If the creator is not the seller, their{" "}
            <span className="text-foreground">{nft.royaltyBps / 100}%</span> royalty is included automatically in the
            buyer&apos;s checkout.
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
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : saleType === "auction" ? <Gavel className="h-4 w-4" /> : <Tag className="h-4 w-4" />}
                {busy ? "Publishing…" : saleType === "auction" ? "Open auction" : "Publish listing"}
              </Button>
            ) : (
              <Button type="button" onClick={() => openConnect()}>Connect wallet to list</Button>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
