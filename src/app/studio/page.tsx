import type { Metadata } from "next";
import { StudioClient } from "@/components/studio-client";
import { STUDIO_TABS, type StudioTab } from "@/lib/shared/constants";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Creator studio",
  description: "Manage your collections, listings, auctions, offers, and sales on Frani Mint.",
  robots: { index: false, follow: false },
};

export default async function StudioPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const raw = Array.isArray(sp.tab) ? sp.tab[0] : sp.tab;
  const initialTab = (STUDIO_TABS as readonly string[]).includes(raw ?? "") ? (raw as StudioTab) : "collection";
  return <StudioClient initialTab={initialTab} />;
}
