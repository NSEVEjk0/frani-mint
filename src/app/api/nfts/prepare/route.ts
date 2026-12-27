import { NextRequest } from "next/server";
import { mintPrepareSchema } from "@/lib/shared/validation";
import { prepareMintDraft } from "@/lib/server/nfts";
import { created, parseJson, requireMutationAccount, route } from "@/lib/server/http";

export const POST = route(async (req: NextRequest) => {
  const account = await requireMutationAccount(req);
  const input = await parseJson(req, mintPrepareSchema);
  const draft = await prepareMintDraft(account, input);
  return created(draft);
});
