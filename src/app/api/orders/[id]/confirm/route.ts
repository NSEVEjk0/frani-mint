import { NextRequest } from "next/server";
import { orderConfirmSchema } from "@/lib/shared/validation";
import { ok, parseJson, requireMutationAccount, route } from "@/lib/server/http";
import { runMaintenance } from "@/lib/server/maintenance";
import { confirmOrder } from "@/lib/server/orders";

export const POST = route(async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const account = await requireMutationAccount(req);
  const { id } = await params;
  const input = await parseJson(req, orderConfirmSchema);
  await runMaintenance({ force: true });
  const order = await confirmOrder({
    orderId: id,
    buyerPubkey: account.chainPubkey,
    proofs: input.legs,
    signature: input.signature,
  });
  return ok({ order });
});
