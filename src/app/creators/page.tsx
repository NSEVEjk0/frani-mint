import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Users } from "lucide-react";
import { CreatorCard } from "@/components/creator-card";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { listTopCreators } from "@/lib/server/accounts";
import { runMaintenance } from "@/lib/server/maintenance";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Creators",
  description:
    "Discover the artists, studios, and collectors creating bodies of work on Frani Mint and Unicity.",
};

export default async function CreatorsPage() {
  await runMaintenance();
  const creators = await listTopCreators(48);

  return (
    <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
      <div className="mb-12 max-w-3xl">
        <p className="mb-4 inline-flex items-center gap-2.5">
          <span className="h-px w-8 bg-gradient-to-r from-primary via-ember-light/80 to-petrol-light/70" />
          <span className="h-1 w-1 rotate-45 bg-primary/90" />
          <span className="eyebrow">Creators</span>
        </p>
        <h1 className="display text-[2.5rem] leading-[1.04] text-foreground sm:text-[3.5rem]">
          Discover the studios creating
          <br className="hidden sm:block" />{" "}
          <span className="display-italic text-foil text-[1.08em] leading-[0.9]">bodies of work</span> on Unicity.
        </h1>
        <p className="mt-5 max-w-2xl text-[15px] leading-relaxed text-muted-foreground sm:text-base">
          Frani Mint is built for independent practice. Each creator page gathers an artist&apos;s collections, current
          listings, complete provenance history, and a short statement about the work. Follow a studio to keep its new
          releases close.
        </p>
      </div>

      {creators.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="No studios yet."
          body="Creator profiles appear once the first work is minted. Create a wallet, publish a collection, and your studio will be listed here automatically."
          action={
            <Button asChild className="gap-2">
              <Link href="/create">Open your studio <ArrowRight className="h-4 w-4" /></Link>
            </Button>
          }
        />
      ) : (
        <div className="stagger grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {creators.map((creator) => (
            <CreatorCard key={creator.chainPubkey} creator={creator} />
          ))}
        </div>
      )}
    </div>
  );
}
