import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { CollectionCard as CollectionCardData } from "@/lib/shared/types";
import { formatUct } from "@/lib/shared/money";
import { hashString } from "@/lib/shared/generative";
import { GenerativeArt } from "@/components/generative-art";
import { Avatar } from "@/components/avatar";
import { VerifiedSeal } from "@/components/verified-seal";
import { cn } from "@/lib/utils";

export function CollectionCard({
  collection,
  className,
  footer,
}: {
  collection: CollectionCardData;
  className?: string;
  footer?: React.ReactNode;
}) {
  const seed = hashString(collection.id) % 2_000_000_000 || 1;
  return (
    <article className={cn("group surface card-lift flex flex-col overflow-hidden", className)}>
      <Link href={`/collections/${collection.slug}`} className="block focus-visible:outline-none">
        <div className="media-shell relative aspect-[16/9] overflow-hidden">
          {collection.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={collection.coverUrl}
              alt={`${collection.name} cover`}
              className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
              loading="lazy"
            />
          ) : (
            <div className="h-full w-full transition-transform duration-700 group-hover:scale-[1.03]">
              <GenerativeArt
                seed={seed}
                style={(seed % 3 === 0 ? "meridian" : seed % 3 === 1 ? "aperture" : "bloom")}
                palette={["champagne", "dusk", "tide", "ember"][seed % 4]}
                title={collection.name}
              />
            </div>
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
          <span className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-black/35 text-white/80 backdrop-blur-md transition-all group-hover:border-primary/40 group-hover:text-primary">
            <ArrowUpRight className="h-3.5 w-3.5" />
          </span>
          <div className="absolute bottom-4 left-5">
            <Avatar
              name={collection.name}
              src={collection.avatarUrl}
              seed={collection.id}
              size={54}
              shape="rounded"
              className="rounded-2xl border-2 border-card/80 shadow-xl"
            />
          </div>
        </div>
        <div className="p-5 pt-5">
          <div className="flex items-center gap-1.5">
            <h3 className="display truncate text-[1.45rem] leading-tight text-foreground transition-colors group-hover:text-primary">
              {collection.name}
            </h3>
            {collection.verified ? <VerifiedSeal size={15} /> : null}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            by <span className="text-foreground/75">{collection.creatorName}</span> · {collection.category}
          </p>
          {collection.description ? (
            <p className="mt-2.5 line-clamp-2 text-[13px] leading-relaxed text-muted-foreground/90">
              {collection.description}
            </p>
          ) : null}
          <div className="mt-5 grid grid-cols-3 gap-2 border-t border-border/60 pt-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Floor</p>
              <p className="mt-0.5 font-mono text-xs text-foreground">
                {collection.stats.floorPrice ? formatUct(collection.stats.floorPrice) : "—"}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Volume</p>
              <p className="mt-0.5 font-mono text-xs text-foreground">{formatUct(collection.stats.volume)}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Works</p>
              <p className="mt-0.5 font-mono text-xs text-foreground">{collection.stats.items}</p>
            </div>
          </div>
        </div>
      </Link>
      {footer ? <div className="mt-auto border-t border-border/60 px-5 py-3.5">{footer}</div> : null}
    </article>
  );
}
