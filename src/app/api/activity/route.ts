import { NextRequest } from "next/server";
import { listActivity } from "@/lib/server/activity";
import { ok, paginationFrom, route } from "@/lib/server/http";
import { runMaintenance } from "@/lib/server/maintenance";

export const dynamic = "force-dynamic";

export const GET = route(async (req: NextRequest) => {
  await runMaintenance();
  const { limit, offset } = paginationFrom(req, { limit: 30, max: 60 });
  const types = req.nextUrl.searchParams.getAll("type").filter(Boolean);
  const result = await listActivity({
    types: types.length ? types : undefined,
    actorPubkey: req.nextUrl.searchParams.get("actor") ?? undefined,
    nftId: req.nextUrl.searchParams.get("nft") ?? undefined,
    collectionId: req.nextUrl.searchParams.get("collection") ?? undefined,
    limit,
    offset,
  });
  return ok({ items: result.items, total: result.total, limit, offset, hasMore: offset + result.items.length < result.total });
});
