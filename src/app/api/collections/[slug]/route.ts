import { NextRequest } from "next/server";
import { collectionUpdateSchema } from "@/lib/shared/validation";
import { getCollectionDetail, updateCollection } from "@/lib/server/collections";
import { notFound } from "@/lib/server/errors";
import {
  ok,
  parseJson,
  readOptionalPubkey,
  requireMutationAccount,
  route,
} from "@/lib/server/http";

export const dynamic = "force-dynamic";

export const GET = route(async (_req: NextRequest, { params }: { params: Promise<{ slug: string }> }) => {
  const { slug } = await params;
  const viewer = await readOptionalPubkey();
  const collection = await getCollectionDetail(slug, viewer);
  if (!collection) throw notFound("That collection");
  return ok({ collection });
});

export const PATCH = route(async (req: NextRequest, { params }: { params: Promise<{ slug: string }> }) => {
  const account = await requireMutationAccount(req);
  const { slug } = await params;
  const input = await parseJson(req, collectionUpdateSchema);
  const collection = await updateCollection(slug, account.chainPubkey, input);
  return ok({ collection });
});
