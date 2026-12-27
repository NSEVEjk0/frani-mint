"use client";

import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/client/api";
import { FAVORITES_EVENT, isLocallyFavorite, toggleLocalFavorite } from "@/lib/client/favorites";
import { useWallet } from "@/components/providers/wallet-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function AssetFavoriteButton({
  nftId,
  initialFavorite,
}: {
  nftId: string;
  initialFavorite: boolean;
}) {
  const { wallet, ensureAuth, openConnect } = useWallet();
  const [favorite, setFavorite] = useState(initialFavorite);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setFavorite(wallet?.status === "connected" ? initialFavorite : initialFavorite || isLocallyFavorite(nftId));
  }, [nftId, initialFavorite, wallet?.status]);

  async function toggle() {
    if (!wallet) {
      const next = toggleLocalFavorite(nftId);
      setFavorite(next);
      window.dispatchEvent(new CustomEvent(FAVORITES_EVENT));
      return;
    }
    if (wallet.status !== "connected") {
      openConnect(wallet.status === "locked" ? "unlock" : "choose");
      return;
    }
    setBusy(true);
    const previous = favorite;
    setFavorite(!previous);
    try {
      await ensureAuth();
      const result = await apiFetch<{ favorited: boolean }>(`/api/nfts/${nftId}/favorite`, { method: "POST" });
      setFavorite(result.favorited);
      window.dispatchEvent(new CustomEvent(FAVORITES_EVENT));
    } catch (error) {
      setFavorite(previous);
      toast.error(error instanceof Error ? error.message : "Could not update your saved works.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={toggle}
      disabled={busy}
      aria-pressed={favorite}
      className={cn("gap-1.5", favorite && "border-primary/45 bg-primary/[0.08] text-primary")}
    >
      <Heart className={cn("h-3.5 w-3.5", favorite && "fill-current")} />
      {favorite ? "Saved" : "Save"}
    </Button>
  );
}
