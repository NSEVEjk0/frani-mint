import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[64vh] max-w-3xl flex-col items-center justify-center px-5 py-24 text-center">
      <span className="eyebrow">404 · Not found</span>
      <h1 className="display mt-4 text-5xl text-foreground sm:text-6xl">This frame is empty.</h1>
      <p className="mt-5 max-w-md text-[15px] leading-relaxed text-muted-foreground">
        The page you requested may have moved, or the work may belong to an earlier version of the marketplace. Explore
        the current collection to continue.
      </p>
      <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
        <Button asChild className="gap-2">
          <Link href="/explore">
            <Compass className="h-4 w-4" /> Explore works
          </Link>
        </Button>
        <Button asChild variant="outline" className="gap-2">
          <Link href="/">
            <ArrowLeft className="h-4 w-4" /> Return home
          </Link>
        </Button>
      </div>
    </div>
  );
}
