"use client";

import { useState } from "react";
import { Check, Link2, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function ShareButton({
  title,
  text,
  url,
  className,
  iconOnly = false,
  label = "Share",
}: {
  title: string;
  text?: string;
  url?: string;
  className?: string;
  iconOnly?: boolean;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleShare() {
    const shareUrl = url || (typeof window !== "undefined" ? window.location.href : "");
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title, text, url: shareUrl });
        return;
      } catch {
        /* fall through to clipboard */
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success("Link copied to clipboard");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy the link. Copy it from the address bar instead.");
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size={iconOnly ? "icon-sm" : "sm"}
      onClick={handleShare}
      aria-label={iconOnly ? label : undefined}
      className={cn(iconOnly ? "rounded-full" : "", className)}
    >
      {copied ? <Check className="h-3.5 w-3.5 text-primary" /> : iconOnly ? <Share2 className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
      {!iconOnly ? (copied ? "Copied" : label) : null}
    </Button>
  );
}
