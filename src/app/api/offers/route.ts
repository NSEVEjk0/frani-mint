import { NextRequest } from "next/server";
import { offerCreateSchema } from "@/lib/shared/validation";
import { createOffer, listOffersForAccount } from "@/lib/server/offers";
import {
  created,
  ok,
  parseJson,
  requireMutationAccount,
  requireSessionAccount,
  route,
} from "@/lib/server/http";
import { runMaintenance } from "@/lib/server/maintenance";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const account = await requireSessionAccount();
  await runMaintenance();
  const offers = await listOffersForAccount(account.chainPubkey);
  return ok(offers);
});

export const POST = route(async (req: NextRequest) => {
  const account = await requireMutationAccount(req);
  const input = await parseJson(req, offerCreateSchema);
  await runMaintenance({ force: true });
  const offer = await createOffer(account, input);
  return created({ offer });
});
