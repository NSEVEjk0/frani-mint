import { NextRequest } from "next/server";
import { toggleFavorite } from "@/lib/server/nfts";
import { ok, requireMutationAccount, route } from "@/lib/server/http";

export const POST = route(async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const account = await requireMutationAccount(req);
  const { id } = await params;
  const result = await toggleFavorite(account.chainPubkey, id);
  return ok(result);
});
