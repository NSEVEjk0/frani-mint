import { NextRequest } from "next/server";
import { profileUpdateSchema } from "@/lib/shared/validation";
import { updateAccountProfile } from "@/lib/server/accounts";
import { ok, parseJson, requireMutationAccount, requireSessionAccount, route } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const account = await requireSessionAccount();
  return ok({ account });
});

export const PATCH = route(async (req: NextRequest) => {
  const session = await requireMutationAccount(req);
  const input = await parseJson(req, profileUpdateSchema);
  const account = await updateAccountProfile(session.chainPubkey, input);
  return ok({ account });
});
