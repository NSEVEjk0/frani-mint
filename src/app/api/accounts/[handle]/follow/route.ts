import { NextRequest } from "next/server";
import { toggleFollow } from "@/lib/server/accounts";
import { ok, requireMutationAccount, route } from "@/lib/server/http";

export const POST = route(async (req: NextRequest, { params }: { params: Promise<{ handle: string }> }) => {
  const account = await requireMutationAccount(req);
  const { handle } = await params;
  const result = await toggleFollow(account.chainPubkey, handle);
  return ok(result);
});
