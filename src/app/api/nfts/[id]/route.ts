import { NextRequest } from "next/server";
import { getNftDetail } from "@/lib/server/nfts";
import { notFound } from "@/lib/server/errors";
import { ok, readOptionalPubkey, route } from "@/lib/server/http";
import { runMaintenance } from "@/lib/server/maintenance";

export const dynamic = "force-dynamic";

export const GET = route(async (_req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  await runMaintenance();
  const { id } = await params;
  const viewer = await readOptionalPubkey();
  const nft = await getNftDetail(id, viewer);
  if (!nft) throw notFound("That work");
  return ok({ nft });
});
