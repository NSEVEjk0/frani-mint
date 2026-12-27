import { NextRequest } from "next/server";
import { collectionCreateSchema } from "@/lib/shared/validation";
import { createCollection, listCollectionCards } from "@/lib/server/collections";
import {
  created,
  ok,
  parseJson,
  requireMutationAccount,
  route,
} from "@/lib/server/http";
import { runMaintenance } from "@/lib/server/maintenance";

export const dynamic = "force-dynamic";

export const GET = route(async (req: NextRequest) => {
  await runMaintenance();
  const url = req.nextUrl;
  const sortParam = url.searchParams.get("sort");
  const sort = sortParam === "items" || sortParam === "new" || sortParam === "floor" ? sortParam : "volume";
  const rawLimit = Number(url.searchParams.get("limit") ?? 60);
  const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, Math.floor(rawLimit))) : 60;
  const cards = await listCollectionCards({
    q: url.searchParams.get("q") ?? undefined,
    category: url.searchParams.get("category") ?? undefined,
    creatorPubkey: url.searchParams.get("creator") ?? undefined,
    sort,
    limit,
  });
  return ok({ collections: cards });
});

export const POST = route(async (req: NextRequest) => {
  const account = await requireMutationAccount(req);
  const input = await parseJson(req, collectionCreateSchema);
  const collection = await createCollection(account.chainPubkey, input);
  return created({ collection });
});
