import { NextRequest } from "next/server";
import { listingPrepareSchema } from "@/lib/shared/validation";
import { prepareListingDraft } from "@/lib/server/listings";
import { created, parseJson, requireMutationAccount, route } from "@/lib/server/http";

export const POST = route(async (req: NextRequest) => {
  const account = await requireMutationAccount(req);
  const input = await parseJson(req, listingPrepareSchema);
  const draft = await prepareListingDraft(account, input);
  return created(draft);
});
