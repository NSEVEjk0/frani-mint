import Link from "next/link";
import type { CSSProperties } from "react";
import { ArrowUpRight } from "lucide-react";
import type { AccountLite } from "@/lib/shared/types";
import { formatUct } from "@/lib/shared/money";
import { Avatar } from "@/components/avatar";
import { VerifiedSeal } from "@/components/verified-seal";
import { hashString, paletteAccent } from "@/lib/shared/generative";

export function CreatorCard({
  creator,
}: {
  creator: AccountLite & { stats: { created: number; volume: string; followers: number } };
}) {
  const palette = ["champagne", "tide", "dusk", "ember", "moss"][hashString(creator.chainPubkey) % 5];
  const accent = paletteAccent(palette);
  const accentStyle = {
    "--card-accent": accent.accent,
    "--card-accent-2": accent.accent2,
    "--card-accent-soft": accent.soft,
  } as CSSProperties;
  return (
    <Link
      href={`/creators/${creator.handle}`}
      style={accentStyle}
      className="group surface card-lift work-card relative flex flex-col gap-4 overflow-hidden p-5"
    >
      <div
        className="pointer-events-none absolute -right-14 -top-14 h-40 w-40 rounded-full opacity-0 mix-blend-screen blur-3xl transition-opacity duration-700 group-hover:opacity-70"
        style={{ background: "rgb(var(--card-accent) / 0.35)" }}
      />
      <div className="relative flex items-start justify-between gap-3">
        <Avatar
          name={creator.displayName}
          src={creator.avatarUrl}
          seed={creator.chainPubkey}
          size={52}
          className="ring-2 ring-[rgb(var(--card-accent)/0.45)] ring-offset-2 ring-offset-card"
        />
        <span className="flex h-8 w-8 items-center justify-center rounded-full border border-border/80 text-muted-foreground transition-colors group-hover:border-[rgb(var(--card-accent)/0.6)] group-hover:text-[rgb(var(--card-accent))]">
          <ArrowUpRight className="h-3.5 w-3.5" />
        </span>
      </div>
      <div className="relative">
        <div className="flex items-center gap-1.5">
          <h3 className="display truncate text-xl text-foreground transition-colors group-hover:text-[rgb(var(--card-accent))]">{creator.displayName}</h3>
          {creator.verified ? <VerifiedSeal size={14} /> : null}
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">@{creator.handle}</p>
      </div>
      <div
        className="relative mt-auto grid grid-cols-3 gap-2 border-t pt-4 text-xs"
        style={{ borderColor: "rgb(var(--card-accent) / 0.22)" }}
      >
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
