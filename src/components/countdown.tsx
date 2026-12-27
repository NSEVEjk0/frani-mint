"use client";

import { useEffect, useState } from "react";
import { countdownParts } from "@/lib/shared/format";
import { cn } from "@/lib/utils";

export function Countdown({
  target,
  className,
  endedLabel = "Ended",
  compact = true,
}: {
  target?: string | null;
  className?: string;
  endedLabel?: string;
  compact?: boolean;
}) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  if (!target) return <span className={className}>No end date</span>;
  if (now == null) return <span className={className}>—</span>;
  const parts = countdownParts(target, now);
  if (parts.ended) return <span className={className}>{endedLabel}</span>;
  return (
    <span className={cn("tabular-nums", className)}>
      {compact ? parts.label : `${parts.days}d ${parts.hours}h ${parts.minutes}m ${parts.seconds}s`}
    </span>
  );
}
