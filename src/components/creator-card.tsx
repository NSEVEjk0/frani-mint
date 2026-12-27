import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { AccountLite } from "@/lib/shared/types";
import { formatUct } from "@/lib/shared/money";
import { Avatar } from "@/components/avatar";
import { VerifiedSeal } from "@/components/verified-seal";

export function CreatorCard({
  creator,
}: {
  creator: AccountLite & { stats: { created: number; volume: string; followers: number } };
}) {
  return (
    <Link
      href={`/creators/${creator.handle}`}
      className="group surface card-lift flex flex-col gap-4 p-5 focus-visible:outline-none"
    >
      <div className="flex items-start justify-between gap-3">
        <Avatar
          name={creator.displayName}
          src={creator.avatarUrl}
          seed={creator.chainPubkey}
          size={52}
          className="ring-2 ring-card"
        />
        <span className="flex h-8 w-8 items-center justify-center rounded-full border border-border/80 text-muted-foreground transition-colors group-hover:border-primary/40 group-hover:text-primary">
          <ArrowUpRight className="h-3.5 w-3.5" />
        </span>
      </div>
      <div>
        <div className="flex items-center gap-1.5">
          <h3 className="display truncate text-xl text-foreground group-hover:text-primary">{creator.displayName}</h3>
          {creator.verified ? <VerifiedSeal size={14} /> : null}
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">@{creator.handle}</p>
      </div>
      <div className="mt-auto grid grid-cols-3 gap-2 border-t border-border/60 pt-4 text-xs">
        <div>
          <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Works</p>
          <p className="mt-0.5 font-mono text-foreground">{creator.stats.created}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Volume</p>
          <p className="mt-0.5 font-mono text-foreground">{formatUct(creator.stats.volume)}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Followers</p>
          <p className="mt-0.5 font-mono text-foreground">{creator.stats.followers}</p>
        </div>
      </div>
    </Link>
  );
}
