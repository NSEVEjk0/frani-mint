import { Music2 } from "lucide-react";
import type { MediaType } from "@/lib/shared/types";
import { GenerativeArt } from "@/components/generative-art";
import { cn } from "@/lib/utils";

export interface MediaLike {
  name: string;
  description?: string;
  mediaType: MediaType | string;
  imageUrl?: string | null;
  animationUrl?: string | null;
  artSeed?: number | null;
  artStyle?: string | null;
  artPalette?: string | null;
}

export function NftMedia({
  nft,
  className,
  controls = false,
  fit = "cover",
  priority = false,
}: {
  nft: MediaLike;
  className?: string;
  controls?: boolean;
  fit?: "cover" | "contain";
  priority?: boolean;
}) {
  const fitClass = fit === "contain" ? "object-contain" : "object-cover";
  const baseClass = cn("block h-full w-full", fitClass, className);

  if (nft.mediaType === "video" && nft.animationUrl) {
    return (
      <video
        className={baseClass}
        src={nft.animationUrl}
        poster={nft.imageUrl ?? undefined}
        controls={controls}
        muted={!controls}
        loop={!controls}
        playsInline
        autoPlay={!controls}
        preload="metadata"
        aria-label={nft.name}
      />
    );
  }

  if (nft.mediaType === "audio" && nft.animationUrl) {
    return (
      <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_35%_25%,rgba(213,193,154,0.22),transparent_58%),linear-gradient(150deg,#1b1712,#0d0c0a)] p-6">
        <div className="flex items-end gap-1.5 opacity-70" aria-hidden="true">
          {[24, 42, 64, 34, 76, 52, 30, 58, 38, 20, 46, 28].map((height, i) => (
            <span
              key={i}
              className="w-1.5 rounded-full bg-primary/80"
              style={{ height: `${height}px` }}
            />
          ))}
        </div>
        <div className="mt-5 flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-primary/80">
          <Music2 className="h-3.5 w-3.5" /> Audio work
        </div>
        {controls ? (
          <audio controls src={nft.animationUrl} className="mt-6 w-full max-w-sm" aria-label={nft.name} />
        ) : null}
      </div>
    );
  }

  if ((nft.mediaType === "image" || nft.mediaType === "ai") && nft.imageUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={nft.imageUrl}
        alt={nft.description ? `${nft.name} — ${nft.description.slice(0, 120)}` : nft.name}
        className={baseClass}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
      />
    );
  }

  return (
    <GenerativeArt
      seed={nft.artSeed}
      style={nft.artStyle}
      palette={nft.artPalette}
      title={nft.name}
      className={className}
    />
  );
}
