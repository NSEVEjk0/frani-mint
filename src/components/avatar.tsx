import { cn } from "@/lib/utils";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "FM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function hueFrom(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i++) hash = (hash * 31 + value.charCodeAt(i)) % 360;
  return hash;
}

export function Avatar({
  name,
  src,
  seed,
  size = 40,
  className,
  shape = "circle",
}: {
  name: string;
  src?: string | null;
  seed?: string;
  size?: number;
  className?: string;
  shape?: "circle" | "rounded";
}) {
  const hue = hueFrom(seed || name || "frani");
  const radius = shape === "circle" ? "rounded-full" : "rounded-xl";
  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden border border-border/80 bg-secondary",
        radius,
        className
      )}
      style={{ width: size, height: size }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={name} className="h-full w-full object-cover" loading="lazy" />
      ) : (
        <span
          className="flex h-full w-full items-center justify-center font-semibold"
          style={{
            fontSize: Math.max(10, Math.round(size * 0.32)),
            color: "hsl(28 24% 15%)",
            background: `linear-gradient(145deg, hsl(${hue} 46% 88%), hsl(${(hue + 45) % 360} 34% 74%))`,
          }}
        >
          {initials(name)}
        </span>
      )}
    </span>
  );
}
