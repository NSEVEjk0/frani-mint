"use client";

import Link from "next/link";
import { useEffect } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[64vh] max-w-3xl flex-col items-center justify-center px-5 py-24 text-center">
      <span className="eyebrow">Unexpected interruption</span>
      <h1 className="display mt-4 text-5xl text-foreground sm:text-6xl">The gallery needs a moment.</h1>
      <p className="mt-5 max-w-md text-[15px] leading-relaxed text-muted-foreground">
        Something interrupted this view before it could finish loading. Your wallet and its collectibles are safe.
        Try the request again, or return to the marketplace.
      </p>
      <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
        <Button onClick={reset} className="gap-2">
          <RefreshCw className="h-4 w-4" /> Try again
        </Button>
        <Button asChild variant="outline">
          <Link href="/">Return home</Link>
        </Button>
      </div>
    </div>
  );
}
