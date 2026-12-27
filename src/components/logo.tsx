import { cn } from "@/lib/utils";

/**
 * Frani Mint identity mark: a cut gemstone drawn as a faceted seal.
 * It reads cleanly at favicon size and at hero scale.
 */
export function BrandMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M24 3.5 41.5 14v20L24 44.5 6.5 34V14L24 3.5Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M6.5 14 24 24l17.5-10M24 24v20.5"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
        opacity="0.55"
      />
      <path
        d="M16.2 12.6 24 8l7.8 4.6-7.8 4.6-7.8-4.6Z"
        fill="currentColor"
        opacity="0.92"
      />
      <circle cx="24" cy="24" r="1.7" fill="currentColor" />
    </svg>
  );
}

export function Wordmark({
  className,
  markClassName,
  compact = false,
}: {
  className?: string;
  markClassName?: string;
  compact?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <BrandMark size={compact ? 26 : 30} className={cn("text-primary", markClassName)} />
      <span className="inline-flex items-baseline gap-1.5 leading-none">
        <span
          className="text-[1.02rem] font-semibold tracking-[0.055em] text-foreground"
          style={{ fontFamily: "var(--font-display)" }}
        >
          FRANI
        </span>
        <span className="hidden text-[9.5px] font-medium uppercase tracking-[0.3em] text-muted-foreground min-[380px]:inline">
          Mint
        </span>
      </span>
    </span>
  );
}

export function MintMark(props: { size?: number; className?: string }) {
  return <BrandMark {...props} />;
}

export function MintWordmark({ dark = false }: { dark?: boolean }) {
  return <Wordmark className={dark ? "text-background" : undefined} />;
}
