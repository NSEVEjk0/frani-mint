import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function Pagination({
  total,
  limit,
  offset,
  buildHref,
  className,
  itemLabel = "works",
}: {
  total: number;
  limit: number;
  offset: number;
  buildHref: (offset: number) => string;
  className?: string;
  itemLabel?: string;
}) {
  if (total <= limit) return null;
  const start = total === 0 ? 0 : offset + 1;
  const end = Math.min(total, offset + limit);
  const prev = Math.max(0, offset - limit);
  const next = offset + limit;
  const hasPrev = offset > 0;
  const hasNext = next < total;
  return (
    <div className={cn("mt-10 flex flex-col items-center justify-between gap-4 border-t border-border/60 pt-6 sm:flex-row", className)}>
      <p className="text-xs text-muted-foreground">
        Showing <span className="font-mono text-foreground">{start}–{end}</span> of{" "}
        <span className="font-mono text-foreground">{total}</span> {itemLabel}
      </p>
      <div className="flex items-center gap-2">
        {hasPrev ? (
          <Link
            href={buildHref(prev)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border/80 px-4 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Previous
          </Link>
        ) : (
          <span className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border/40 px-4 text-xs font-medium text-muted-foreground/50">
            <ArrowLeft className="h-3.5 w-3.5" /> Previous
          </span>
        )}
        {hasNext ? (
          <Link
            href={buildHref(next)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border/80 px-4 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary"
          >
            Next <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        ) : (
          <span className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border/40 px-4 text-xs font-medium text-muted-foreground/50">
            Next <ArrowRight className="h-3.5 w-3.5" />
          </span>
        )}
      </div>
    </div>
  );
}
