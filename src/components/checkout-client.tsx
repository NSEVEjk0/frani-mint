"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Check,
  Clock,
  Download,
  Loader2,
  LockKeyhole,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import type { OrderPublic, PaymentLeg } from "@/lib/shared/types";
import { buildOrderSettlementMessage, type SettlementProofLeg } from "@/lib/shared/messages";
import { formatUct, formatUctNumber, toBaseUnits } from "@/lib/shared/money";
import { shortAddress } from "@/lib/shared/format";
import { apiFetch } from "@/lib/client/api";
import { useWallet } from "@/components/providers/wallet-provider";
import { NftMedia } from "@/components/nft-media";
import { Countdown } from "@/components/countdown";
import { Avatar } from "@/components/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

interface SavedCheckout {
  proofs: SettlementProofLeg[];
  status: "in_progress" | "sent";
}

function proofKey(orderId: string): string {
  return `fm:checkout:${orderId}`;
}

function loadSaved(orderId: string): SavedCheckout | null {
  try {
    const raw = window.localStorage.getItem(proofKey(orderId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedCheckout;
    if (!Array.isArray(parsed.proofs)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveCheckout(orderId: string, value: SavedCheckout): void {
  try {
    window.localStorage.setItem(proofKey(orderId), JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

function clearSaved(orderId: string): void {
  try {
    window.localStorage.removeItem(proofKey(orderId));
  } catch {
    /* ignore */
  }
}

function legStatusLabel(leg: PaymentLeg): string {
  switch (leg.role) {
    case "seller":
      return "Seller proceeds";
    case "creator_royalty":
      return "Creator royalty";
    case "platform":
      return "Marketplace fee";
    default:
      return leg.label;
  }
}

export function CheckoutClient({ orderId }: { orderId: string }) {
  const router = useRouter();
  const {
    wallet,
    account,
    ensureAuth,
    signMessage,
    sendUctBase,
    refreshBalance,
    openConnect,
  } = useWallet();
  const [order, setOrder] = useState<OrderPublic | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [proofs, setProofs] = useState<SettlementProofLeg[]>([]);
  const [paying, setPaying] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState("");
  const [statusNote, setStatusNote] = useState("");

  const loadOrder = useCallback(async () => {
    try {
      const data = await apiFetch<{ order: OrderPublic }>(`/api/orders/${orderId}`);
      setOrder(data.order);
      setLoadError("");
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "The checkout could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    void loadOrder();
    const saved = loadSaved(orderId);
    if (saved) setProofs(saved.proofs);
  }, [orderId, loadOrder]);

  useEffect(() => {
    if (!order || order.status !== "awaiting_payment" || paying || confirming) return;
    const timer = window.setInterval(() => {
      void loadOrder();
    }, 8000);
    return () => window.clearInterval(timer);
  }, [order, loadOrder, paying, confirming]);

  const connected = wallet?.status === "connected";
  const isBuyer = Boolean(order && wallet?.chainPubkey === order.buyerPubkey);
  const isSeller = Boolean(order && wallet?.chainPubkey === order.sellerPubkey);
  const allProofsSaved = order ? proofs.length >= order.legs.length : false;
  const balanceBase = useMemo(() => {
    if (wallet?.balance?.status !== "ok") return null;
    try {
      return toBaseUnits(wallet.balance.confirmed);
    } catch {
      return null;
    }
  }, [wallet?.balance]);
  const insufficient = Boolean(order && balanceBase !== null && balanceBase < BigInt(order.priceBase));

  async function handlePay() {
    if (!order || !isBuyer || paying) return;
    setError("");
    setPaying(true);
    const startingProofCount = proofs.length;
    let currentProofs = [...proofs];
    try {
      await ensureAuth();
      for (const leg of order.legs) {
        if (currentProofs.some((proof) => proof.role === leg.role)) continue;
        const fresh = await apiFetch<{ order: OrderPublic }>(`/api/orders/${orderId}`);
        setOrder(fresh.order);
        if (fresh.order.status === "completed") return;
        if (fresh.order.status !== "awaiting_payment") {
          throw new Error("This checkout is no longer awaiting payment, so no further transfers were sent.");
        }
        setStatusNote(`Sending ${legStatusLabel(leg).toLowerCase()} of ${formatUct(leg.amount)}…`);
        const result = await sendUctBase({
          recipient: leg.recipientAddress,
          amountBase: leg.amountBase,
          memo: `Frani Mint · ${order.nft?.name ?? "collectible"} · ${leg.role}`,
        });
        const proof: SettlementProofLeg = {
          role: leg.role,
          amountBase: leg.amountBase,
          recipientAddress: leg.recipientAddress,
          transferId: result.transferId,
          status: result.status || (result.outcome === "pending_confirmation" ? "pending_confirmation" : "delivered"),
        };
        currentProofs = [...currentProofs, proof];
        setProofs(currentProofs);
        saveCheckout(orderId, { proofs: currentProofs, status: "in_progress" });
      }
      saveCheckout(orderId, { proofs: currentProofs, status: "sent" });
      setStatusNote("Signing the settlement receipt…");
      await submitConfirmation(currentProofs);
    } catch (err) {
      const baseMessage = err instanceof Error ? err.message : "The payment could not be completed.";
      setError(
        currentProofs.length > startingProofCount
          ? `${baseMessage} The completed transfers have been saved on this device; retry only the remaining steps and do not resend them.`
          : baseMessage
      );
    } finally {
      setPaying(false);
      setStatusNote("");
    }
  }

  async function submitConfirmation(currentProofs: SettlementProofLeg[]) {
    if (!order) return;
    setConfirming(true);
    setError("");
    try {
      await ensureAuth();
      const fresh = await apiFetch<{ order: OrderPublic }>(`/api/orders/${orderId}`);
      setOrder(fresh.order);
      if (fresh.order.status === "completed") return;
      if (fresh.order.status !== "awaiting_payment") {
        throw new Error("This checkout closed before confirmation could be recorded. Your submitted transfers are saved for reference.");
      }
      const message = buildOrderSettlementMessage({
        orderId: order.id,
        nftId: order.nftId,
        priceBase: order.priceBase,
        legs: currentProofs,
      });
      const signature = await signMessage(message);
      const result = await apiFetch<{ order: OrderPublic }>(`/api/orders/${order.id}/confirm`, {
        method: "POST",
        body: JSON.stringify({ legs: currentProofs, signature }),
      });
      setOrder(result.order);
      clearSaved(orderId);
      toast.success("Payment confirmed. Ownership has been transferred.");
      void refreshBalance();
      router.refresh();
    } catch (err) {
      const baseMessage = err instanceof Error ? err.message : "The payment confirmation failed.";
      const closed = /closed|no longer awaiting|expired|cancelled/i.test(baseMessage);
      setError(
        closed
          ? baseMessage
          : `${baseMessage} Your transfers are recorded on this device. Retry confirmation below; do not send them again.`
      );
      saveCheckout(orderId, { proofs: currentProofs, status: "sent" });
    } finally {
      setConfirming(false);
    }
  }

  async function handleCancel() {
    if (!order || cancelling) return;
    setCancelling(true);
    setError("");
    try {
      await ensureAuth();
      await apiFetch(`/api/orders/${order.id}/cancel`, { method: "POST" });
      clearSaved(orderId);
      toast.success("Checkout cancelled. The listing has been restored if still current.");
      router.push(`/asset/${order.nftId}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The checkout could not be cancelled.");
    } finally {
      setCancelling(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-5 py-12 sm:px-8">
        <Skeleton className="h-4 w-32 rounded-full" />
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_1fr]">
          <Skeleton className="aspect-square w-full rounded-3xl" />
          <div className="space-y-4">
            <Skeleton className="h-8 w-2/3 rounded-xl" />
            <Skeleton className="h-4 w-1/2 rounded-full" />
            <Skeleton className="h-36 w-full rounded-2xl" />
            <Skeleton className="h-12 w-full rounded-full" />
          </div>
        </div>
      </div>
    );
  }

  if (loadError || !order) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-20 text-center sm:px-8">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-border/70 bg-card text-muted-foreground">
          <LockKeyhole className="h-6 w-6" />
        </div>
        <h1 className="display mt-6 text-4xl text-foreground">Checkout unavailable</h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
          {loadError || "This checkout could not be found, or it belongs to a different wallet."}
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-2">
          {!connected ? (
            <Button onClick={() => openConnect(wallet?.status === "locked" ? "unlock" : "choose")}>
              {wallet?.status === "locked" ? "Unlock wallet" : "Connect wallet"}
            </Button>
          ) : null}
          <Button variant="outline" onClick={() => void loadOrder()}>Try again</Button>
          <Button asChild variant="ghost"><Link href="/explore">Back to explore</Link></Button>
        </div>
      </div>
    );
  }

  const nft = order.nft;
  const completed = order.status === "completed";
  const expired = order.status === "expired" || order.status === "cancelled";

  return (
    <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-14">
      <Link href={nft ? `/asset/${nft.id}` : "/explore"} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to the work
      </Link>

      {completed ? (
        <div className="mt-8 surface-elevated overflow-hidden rounded-[2rem]">
          <div className="relative border-b border-border/60 bg-[radial-gradient(ellipse_at_top,rgba(213,193,154,0.14),transparent_65%)] px-6 py-12 text-center sm:px-12">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-primary/35 bg-primary/15 text-primary">
              <Check className="h-6 w-6" />
            </div>
            <p className="eyebrow mt-5">{isBuyer ? "Purchase complete" : "Sale complete"}</p>
            <h1 className="display mt-3 text-4xl text-foreground sm:text-5xl">
              {isBuyer ? "The work is now yours." : "The sale has settled."}
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground">
              {isBuyer
                ? `${nft?.name ?? "The work"} has been transferred to your Unicity wallet, and the registry record now carries your ownership.`
                : `Payment for ${nft?.name ?? "the work"} has settled, and the work has transferred to ${order.buyerName ?? "the buyer"}.`}
            </p>
          </div>
          <div className="grid gap-8 p-6 sm:p-10 lg:grid-cols-[220px_1fr]">
            {nft ? (
              <div className="media-shell aspect-square overflow-hidden rounded-2xl border border-border/70">
                <NftMedia nft={nft} />
              </div>
            ) : null}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="success" className="gap-1.5"><BadgeCheck className="h-3 w-3" /> Settled in UCT</Badge>
                <Badge variant="secondary">Order {order.id.slice(0, 10)}…</Badge>
              </div>
              <h2 className="display mt-3 text-3xl text-foreground">{nft?.name ?? "Purchased work"}</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {formatUct(order.price)} · {order.legs.length} transfer{order.legs.length === 1 ? "" : "s"} · reference{" "}
                <span className="font-mono text-foreground/80">{order.transactionRef?.slice(0, 18) ?? "—"}…</span>
              </p>
              <div className="mt-6 grid gap-2 sm:grid-cols-2">
                {nft ? (
                  <Button asChild className="gap-2">
                    <Link href={`/asset/${nft.id}`}>Open the work <ArrowRight className="h-4 w-4" /></Link>
                  </Button>
                ) : null}
                {nft ? (
                  <Button asChild variant="outline" className="gap-2">
                    <a href={`/api/nfts/${nft.id}/certificate?download=1`}>
                      <Download className="h-4 w-4" /> Download certificate
                    </a>
                  </Button>
                ) : null}
                <Button asChild variant="outline">
                  <Link href="/studio?tab=sales">View in studio</Link>
                </Button>
                <Button asChild variant="ghost">
                  <Link href="/explore">Continue exploring</Link>
                </Button>
              </div>
              <div className="mt-6 rounded-2xl border border-border/60 bg-background/40 p-4 text-xs leading-relaxed text-muted-foreground">
                The updated provenance record already includes your payment signature, the seller&apos;s authorization,
                and the registry countersignature. Anyone can verify it from the work page or at{" "}
                <Link href={`/verify?nft=${order.nftId}`} className="text-primary hover:text-foreground">the certificate verifier</Link>.
              </div>
            </div>
          </div>
        </div>
      ) : expired ? (
        <div className="mt-8 surface-elevated p-8 text-center sm:p-14">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-border/70 bg-secondary text-muted-foreground">
            <Clock className="h-6 w-6" />
          </div>
          <p className="eyebrow mt-5">Checkout closed</p>
          <h1 className="display mt-3 text-4xl text-foreground">
            {order.status === "cancelled" ? "This checkout was cancelled." : "This payment window expired."}
          </h1>
          <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-muted-foreground">
            No ownership change was recorded for this order. If the work is still listed, you can start a fresh checkout
            from its page. Any UCT transfer you already sent should be reviewed in your wallet before trying again.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-2">
            <Button asChild><Link href={`/asset/${order.nftId}`}>Return to the work</Link></Button>
            <Button asChild variant="outline"><Link href="/explore">Explore other works</Link></Button>
          </div>
        </div>
      ) : (
        <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_1fr] lg:gap-12">
          <div>
            <p className="eyebrow mb-3">Secure checkout</p>
            <h1 className="display text-[2.5rem] leading-[1.04] text-foreground sm:text-[3.2rem]">
              Complete your purchase.
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-muted-foreground">
              Your wallet sends UCT directly to each recipient listed below. Frani Mint never holds the funds; it records
              the signed receipts and transfers ownership the moment the transaction legs are confirmed.
            </p>

            <div className="mt-7 surface overflow-hidden">
              <div className="flex gap-4 p-5">
                {nft ? (
                  <Link href={`/asset/${nft.id}`} className="media-shell h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-border/70">
                    <NftMedia nft={nft} />
                  </Link>
                ) : null}
                <div className="min-w-0">
                  <Link href={`/collections/${nft?.collectionSlug ?? ""}`} className="text-[10px] uppercase tracking-[0.14em] text-primary/85">
                    {nft?.collectionName ?? "Collection"}
                  </Link>
                  <h2 className="display mt-1 text-2xl text-foreground">{nft?.name ?? "Digital work"}</h2>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <Avatar name={order.sellerName ?? "Seller"} seed={order.sellerPubkey} size={20} />
                    <span>Sold by {order.sellerName ?? `@${order.sellerHandle ?? shortAddress(order.sellerAddress, 6, 4)}`}</span>
                  </div>
                </div>
              </div>
              <div className="border-t border-border/60 px-5 py-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Order total</p>
                    <p className="mt-1 font-mono text-2xl text-foreground">{formatUct(order.price)}</p>
                  </div>
                  <div className="rounded-xl border border-border/70 bg-background/40 px-3.5 py-2 text-right">
                    <p className="flex items-center justify-end gap-1 text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                      <Clock className="h-3 w-3" /> Pay within
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-foreground">
                      <Countdown target={order.paymentDeadline} compact={false} />
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-5 surface p-5">
              <p className="eyebrow mb-4">Payment breakdown</p>
              <div className="space-y-3">
                {order.legs.map((leg) => {
                  const proof = proofs.find((p) => p.role === leg.role);
                  return (
                    <div key={leg.role} className="flex items-start justify-between gap-4 border-b border-border/50 pb-3 last:border-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="text-sm text-foreground">{legStatusLabel(leg)}</p>
                        <p className="mt-0.5 truncate font-mono text-[10.5px] text-muted-foreground" title={leg.recipientAddress}>
                          {shortAddress(leg.recipientAddress, 14, 8)}
                          {leg.recipientHandle ? ` · @${leg.recipientHandle}` : ""}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="font-mono text-sm text-foreground">{formatUct(leg.amount)}</p>
                        {proof ? (
                          <p className="mt-0.5 inline-flex items-center gap-1 text-[10px] text-emerald-300/90">
                            <BadgeCheck className="h-3 w-3" /> Transfer recorded
                          </p>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
                Creator royalties are paid in the same checkout as the seller proceeds, so the artist receives their
                share without needing to claim it later.
              </p>
            </div>
          </div>

          <div>
            <div className="surface-elevated p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-4">
                <p className="text-sm font-medium text-foreground">Payment wallet</p>
                <Badge variant="outline" className="border-border/70">Unicity testnet2</Badge>
              </div>

              {!connected ? (
                <div className="mt-5 space-y-3">
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {wallet?.status === "locked"
                      ? "Your wallet is locked on this device. Unlock it to send the UCT transfers for this order."
                      : "Connect the wallet that started this checkout. You will approve the UCT transfers directly in your wallet."}
                  </p>
                  <Button className="h-12 w-full gap-2" onClick={() => openConnect(wallet?.status === "locked" ? "unlock" : "choose")}>
                    {wallet?.status === "locked" ? <LockKeyhole className="h-4 w-4" /> : <Wallet className="h-4 w-4" />}
                    {wallet?.status === "locked" ? "Unlock wallet" : "Connect wallet"}
                  </Button>
                </div>
              ) : (
                <>
                  <div className="mt-5 flex items-center gap-3 rounded-2xl border border-border/70 bg-background/40 p-3.5">
                    <Avatar name={account?.displayName ?? "Buyer"} src={account?.avatarUrl} seed={wallet?.chainPubkey} size={40} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">{account?.displayName ?? "Connected wallet"}</p>
                      <p className="font-mono text-[10.5px] text-muted-foreground">{shortAddress(wallet?.directAddress, 12, 8)}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Available</p>
                      <p className="mt-0.5 font-mono text-sm text-foreground">
                        {wallet?.balance?.status === "ok" ? `${formatUctNumber(wallet.balance.confirmed, 4)} UCT` : "—"}
                      </p>
                    </div>
                  </div>

                  {insufficient ? (
                    <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-400/30 bg-amber-400/[0.06] px-3.5 py-3 text-xs leading-relaxed text-amber-100/90">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                      <span>
                        Your confirmed balance looks lower than this order. You can mint 100 test UCT from the wallet menu
                        on testnet, or add funds from another Unicity wallet, then retry.
                      </span>
                    </div>
                  ) : null}

                  {!isBuyer ? (
                    <>
                      {isSeller ? (
                        <div className="mt-5 space-y-3">
                          <div className="flex items-start gap-2.5 rounded-xl border border-border/70 bg-muted/30 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
                            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                            <span>
                              You are the seller. Waiting for {order.buyerName ?? "the buyer"} to submit payment of{" "}
                              {formatUct(order.price)}. Ownership transfers automatically when they confirm.
                            </span>
                          </div>
                          <Button asChild variant="outline" className="w-full">
                            <Link href="/studio?tab=sales">Back to studio</Link>
                          </Button>
                        </div>
                      ) : (
                        <div className="mt-5 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-xs leading-relaxed text-red-200">
                          This checkout belongs to a different wallet. Connect the buying wallet to pay, or return to
                          the work page.
                        </div>
                      )}
                    </>
                  ) : allProofsSaved ? (
                    <div className="mt-5 space-y-3">
                      <div className="flex items-start gap-2.5 rounded-xl border border-primary/25 bg-primary/[0.07] px-3.5 py-3 text-xs leading-relaxed text-primary/90">
                        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>
                          Your UCT transfers have already been submitted for this order. Only the buyer signature is
                          needed to finish settling ownership. Do not send the transfers again.
                        </span>
                      </div>
                      <Button
                        className="h-12 w-full gap-2"
                        onClick={() => void submitConfirmation(proofs)}
                        disabled={confirming || paying}
                      >
                        {confirming ? <Loader2 className="h-4 w-4 animate-spin" /> : <BadgeCheck className="h-4 w-4" />}
                        {confirming ? "Confirming settlement…" : "Confirm payment and claim the work"}
                      </Button>
                    </div>
                  ) : (
                    <div className="mt-5 space-y-3">
                      {proofs.length > 0 ? (
                        <div className="flex items-start gap-2.5 rounded-xl border border-primary/25 bg-primary/[0.07] px-3.5 py-3 text-xs leading-relaxed text-primary/90">
                          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                          <span>
                            {proofs.length} of {order.legs.length} transfer{order.legs.length === 1 ? "" : "s"} already
                            submitted. Continue to send the remaining amount; completed transfers will not be repeated.
                          </span>
                        </div>
                      ) : null}
                      <Button
                        className="h-12 w-full gap-2"
                        onClick={handlePay}
                        disabled={paying || confirming}
                      >
                        {paying ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wallet className="h-4 w-4" />}
                        {paying ? statusNote || "Processing payment…" : `Pay ${formatUct(order.price)}`}
                      </Button>
                      <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
                        You will sign the settlement receipt after the transfers are submitted. Your wallet will ask for
                        approval for each leg.
                      </p>
                      {proofs.length === 0 ? (
                        <Button
                          variant="ghost"
                          className="w-full text-muted-foreground"
                          onClick={handleCancel}
                          disabled={cancelling || paying || confirming}
                        >
                          {cancelling ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                          Cancel checkout and release the work
                        </Button>
                      ) : null}
                    </div>
                  )}
                </>
              )}

              {error ? (
                <div role="alert" className="mt-4 flex items-start gap-2.5 rounded-xl border border-destructive/35 bg-destructive/10 px-3.5 py-3 text-xs leading-relaxed text-red-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              ) : null}

              <div className="mt-6 space-y-2 border-t border-border/60 pt-4 text-[11px] leading-relaxed text-muted-foreground">
                <p className="flex items-start gap-2">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  Transfers settle directly on Unicity testnet2. Frani Mint never takes custody of your UCT.
                </p>
                <p className="flex items-start gap-2">
                  <BadgeCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  If the payment window closes before confirmation, the order expires and the work returns to the market.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
