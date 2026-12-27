import type { Metadata } from "next";
import { VerifyClient } from "@/components/verify-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Verify a certificate",
  description:
    "Verify a Frani Mint provenance certificate. Check creator signatures, metadata digests, transfer countersignatures, and live registry ownership.",
  robots: { index: false, follow: false },
};

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const raw = Array.isArray(sp.nft) ? sp.nft[0] : sp.nft;
  const initialNftId = raw && /^nft_[a-z0-9]{6,40}$/.test(raw) ? raw : undefined;
  return <VerifyClient initialNftId={initialNftId} />;
}
