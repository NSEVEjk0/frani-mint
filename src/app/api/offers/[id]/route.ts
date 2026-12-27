import { NextRequest } from "next/server";
import { offerActionSchema } from "@/lib/shared/validation";
import { actOnOffer } from "@/lib/server/offers";
import { ok, parseJson, requireMutationAccount, route } from "@/lib/server/http";
import { runMaintenance } from "@/lib/server/maintenance";

export const PATCH = route(async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const account = await requireMutationAccount(req);
  const { id } = await params;
  const input = await parseJson(req, offerActionSchema);
  await runMaintenance({ force: true });
  const result = await actOnOffer({
    offerId: id,
    account,
    action: input.action,
    signature: input.signature,
  });
  return ok(result);
});
