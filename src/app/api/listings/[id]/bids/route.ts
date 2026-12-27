import { NextRequest } from "next/server";
import { bidCreateSchema } from "@/lib/shared/validation";
import { listBidsForListing, placeBid } from "@/lib/server/listings";
import { created, ok, parseJson, requireMutationAccount, route } from "@/lib/server/http";
import { runMaintenance } from "@/lib/server/maintenance";

export const dynamic = "force-dynamic";

export const GET = route(async (_req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const bids = await listBidsForListing(id);
  return ok({ bids });
});

export const POST = route(async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const account = await requireMutationAccount(req);
  const { id } = await params;
  const input = await parseJson(req, bidCreateSchema);
  await runMaintenance({ force: true });
  const result = await placeBid({
    listingId: id,
    bidderPubkey: account.chainPubkey,
    amount: input.amount,
    signature: input.signature,
  });
  return created(result);
});
