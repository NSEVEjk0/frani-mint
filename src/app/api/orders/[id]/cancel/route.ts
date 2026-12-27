import { NextRequest } from "next/server";
import { ok, requireMutationAccount, route } from "@/lib/server/http";
import { runMaintenance } from "@/lib/server/maintenance";
import { cancelOrder } from "@/lib/server/orders";

export const POST = route(async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const account = await requireMutationAccount(req);
  const { id } = await params;
  await runMaintenance({ force: true });
  const order = await cancelOrder(id, account.chainPubkey);
  return ok({ order });
});
