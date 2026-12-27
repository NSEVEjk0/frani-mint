import { NextRequest } from "next/server";
import { buyoutAuction } from "@/lib/server/listings";
import { created, requireMutationAccount, route } from "@/lib/server/http";
import { runMaintenance } from "@/lib/server/maintenance";

export const POST = route(async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const account = await requireMutationAccount(req);
  const { id } = await params;
  await runMaintenance({ force: true });
  const order = await buyoutAuction(id, account.chainPubkey);
  return created({ order });
});
