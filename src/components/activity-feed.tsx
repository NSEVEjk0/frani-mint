"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Gavel,
  Hammer,
  HandCoins,
  ImagePlus,
  Sparkles,
  Tag,
  TimerOff,
  XCircle,
} from "lucide-react";
import type { ActivityItem } from "@/lib/shared/types";
import { formatUct } from "@/lib/shared/money";
import { timeAgo } from "@/lib/shared/format";
import { NftMedia } from "@/components/nft-media";
import { cn } from "@/lib/utils";

const TYPE_ICON: Record<string, React.ReactNode> = {
  mint: <Sparkles className="h-3.5 w-3.5" />,
  list: <Tag className="h-3.5 w-3.5" />,
  cancel: <XCircle className="h-3.5 w-3.5" />,
  sale: <HandCoins className="h-3.5 w-3.5" />,
  purchase: <HandCoins className="h-3.5 w-3.5" />,
  offer: <HandCoins className="h-3.5 w-3.5" />,
  offer_accepted: <HandCoins className="h-3.5 w-3.5" />,
  offer_rejected: <XCircle className="h-3.5 w-3.5" />,
  bid: <Gavel className="h-3.5 w-3.5" />,
  auction_ended: <Hammer className="h-3.5 w-3.5" />,
  collection: <ImagePlus className="h-3.5 w-3.5" />,
  listing_expired: <TimerOff className="h-3.5 w-3.5" />,
};

export function ActivityFeed({
  items,
  className,
  compact = false,
  showThumbnails = true,
}: {
  items: ActivityItem[];
  className?: string;
  compact?: boolean;
  showThumbnails?: boolean;
}) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  if (items.length === 0) {
    return (
      <div className={cn("rounded-2xl border border-dashed border-border/70 px-6 py-12 text-center text-sm text-muted-foreground", className)}>
        Activity will appear here as collectors mint, list, bid, and trade on Frani Mint.
      </div>
    );
  }

  return (
    <div className={cn("divide-y divide-border/60", className)}>
      {items.map((item) => {
        const actorName = item.actor?.displayName || item.actor?.handle || "A collector";
        const href = item.href;
        return (
          <div key={item.id} className={cn("flex items-center gap-3.5", compact ? "py-3" : "py-4")}>
            {showThumbnails && item.nft ? (
              <Link
                href={href || `/asset/${item.nft.id}`}
                className="media-shell relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-border/70"
              >
                <NftMedia nft={item.nft} />
              </Link>
            ) : (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border/70 bg-secondary text-primary">
                {TYPE_ICON[item.type] ?? <Sparkles className="h-3.5 w-3.5" />}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                {item.nft ? (
                  <Link href={href || `/asset/${item.nft.id}`} className="truncate text-sm font-medium text-foreground hover:text-primary">
                    {item.title}
                  </Link>
                ) : (
                  <span className="truncate text-sm font-medium text-foreground">{item.title}</span>
                )}
                {item.price ? (
                  <span className="font-mono text-xs text-primary">{formatUct(item.price)}</span>
                ) : null}
              </div>
              <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                {item.detail}
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <span className="text-[11px] text-muted-foreground/80">
                {now ? timeAgo(item.at, now) : ""}
              </span>
              {href ? (
                <Link href={href} aria-label={`Open ${item.nft?.name || actorName}`} className="text-muted-foreground/60 transition-colors hover:text-primary">
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
