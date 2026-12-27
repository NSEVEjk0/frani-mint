import { NextRequest } from "next/server";
import { notFound } from "@/lib/server/errors";
import { ok, requireSessionAccount, route } from "@/lib/server/http";
import { runMaintenance } from "@/lib/server/maintenance";
import { getOrderForViewer } from "@/lib/server/orders";

export const dynamic = "force-dynamic";

export const GET = route(async (_req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const account = await requireSessionAccount();
  const { id } = await params;
  await runMaintenance({ force: true });
  const order = await getOrderForViewer(id, account.chainPubkey);
  if (!order) throw notFound("That checkout");
  return ok({ order });
});
