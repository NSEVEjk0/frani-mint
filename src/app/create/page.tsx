import type { Metadata } from "next";
import { CreateClient } from "@/components/create-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Create a work",
  description:
    "Mint a new digital collectible on Frani Mint with signed metadata, creator provenance, and a permanent Unicity registry record.",
  robots: { index: false, follow: false },
};

export default async function CreatePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const raw = Array.isArray(sp.collection) ? sp.collection[0] : sp.collection;
  const initialCollectionId = raw && /^col_[a-z0-9]{6,40}$/.test(raw) ? raw : undefined;
  return <CreateClient initialCollectionId={initialCollectionId} />;
}
