"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { ArrowRight, Heart } from "lucide-react";
import type { NftCardData, StudioData } from "@/lib/shared/types";
import { apiFetch } from "@/lib/client/api";
import { FAVORITES_EVENT, getLocalFavorites } from "@/lib/client/favorites";
import { useWallet } from "@/components/providers/wallet-provider";
import { NftCard } from "@/components/nft-card";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export function WatchlistClient() {
  const { account, ready, wallet } = useWallet();
  const [localIds, setLocalIds] = useState<string[]>([]);
  const [localReady, setLocalReady] = useState(false);

  const serverMode = Boolean(account);
  const { data: studioData, isLoading: studioLoading, error: studioError, mutate: mutateStudio } = useSWR<{ studio: StudioData }>(
    serverMode ? "/api/studio" : null,
    (url: string) => apiFetch<{ studio: StudioData }>(url)
  );

  useEffect(() => {
    setLocalIds(getLocalFavorites());
    setLocalReady(true);
    function refresh() {
      setLocalIds(getLocalFavorites());
      if (serverMode) void mutateStudio();
    }
    window.addEventListener(FAVORITES_EVENT, refresh);
    return () => window.removeEventListener(FAVORITES_EVENT, refresh);
  }, [serverMode, mutateStudio]);
  const localKey = !serverMode && localReady && localIds.length > 0 ? `/api/nfts?ids=${localIds.join(",")}&limit=100` : null;
  const { data: localData, isLoading: localLoading } = useSWR<{ items: NftCardData[] }>(
    localKey,
    (url: string) => apiFetch<{ items: NftCardData[] }>(url)
  );

  const loading = !ready || !localReady || (serverMode ? studioLoading : Boolean(localKey) && localLoading);
  const favorites: NftCardData[] = serverMode
    ? studioData?.studio.favorites ?? []
    : localData?.items ?? [];

  return (
    <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
      <div className="mb-10 max-w-2xl">
        <p className="mb-4 inline-flex items-center gap-2.5">
          <span className="h-px w-8 bg-gradient-to-r from-primary via-ember-light/80 to-petrol-light/70" />
          <span className="h-1 w-1 rotate-45 bg-primary/90" />
          <span className="eyebrow">Saved works</span>
        </p>
        <h1 className="display text-[2.7rem] leading-[1.02] text-foreground sm:text-[3.8rem]">
          Keep the pieces
          <br className="hidden sm:block" />{" "}
          <span className="display-italic text-foil text-[1.08em] leading-[0.9]">you want to return to</span>.
        </h1>
        <p className="mt-5 text-[15px] leading-relaxed text-muted-foreground sm:text-base">
          {serverMode
            ? "Works you save are tied to your wallet and available whenever you sign in. Use the heart on any card to add or remove a piece."
            : "Works you save as a guest are stored on this device. Connect your wallet to keep a saved list that follows you across browsers."}
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="surface overflow-hidden">
              <Skeleton className="aspect-square w-full rounded-none" />
              <div className="space-y-3 p-5">
                <Skeleton className="h-3 w-1/3 rounded" />
                <Skeleton className="h-6 w-2/3 rounded" />
                <Skeleton className="h-3 w-1/2 rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : studioError ? (
        <EmptyState
          icon={<Heart className="h-6 w-6" />}
          title="Saved works could not be loaded."
          body={studioError instanceof Error ? studioError.message : "The marketplace could not read your saved list right now."}
          action={<Button variant="outline" onClick={() => void mutateStudio()}>Try again</Button>}
        />
      ) : favorites.length === 0 ? (
        <EmptyState
          icon={<Heart className="h-6 w-6" />}
          title="Nothing saved yet."
          body="Tap the heart on any work to keep it here. Saved works make it easier to compare prices, watch an auction, or return to a piece before making an offer."
          action={
            <Button asChild className="gap-2">
              <Link href="/explore">Explore the marketplace <ArrowRight className="h-4 w-4" /></Link>
            </Button>
          }
        />
      ) : (
        <>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
            <span>{favorites.length} saved work{favorites.length === 1 ? "" : "s"}</span>
            {!serverMode && wallet ? (
              <span>Saved on this device · connect a wallet to sync across browsers</span>
            ) : null}
          </div>
          <div className="stagger grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {favorites.map((nft, index) => (
              <NftCard key={nft.id} nft={nft} priority={index < 4} compact={favorites.length > 12} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
