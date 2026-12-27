import { NextRequest } from "next/server";
import { listingUpdateSchema } from "@/lib/shared/validation";
import { cancelListing, getListingPublic, listBidsForListing } from "@/lib/server/listings";
import { badRequest, notFound } from "@/lib/server/errors";
import {
  ok,
  parseJson,
  readOptionalPubkey,
  requireMutationAccount,
  route,
} from "@/lib/server/http";
import { runMaintenance } from "@/lib/server/maintenance";

export const dynamic = "force-dynamic";

export const GET = route(async (_req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  await runMaintenance();
  const { id } = await params;
  const viewer = await readOptionalPubkey();
  const result = await getListingPublic(id, viewer);
  if (!result) throw notFound("That listing");
  const bids = await listBidsForListing(id);
  return ok({ ...result, bids });
});

export const PATCH = route(async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const account = await requireMutationAccount(req);
  const { id } = await params;
  const input = await parseJson(req, listingUpdateSchema);
  if (input.action === "update_price") {
    throw badRequest("Cancel the listing and create a new one to change its price.");
  }
  await cancelListing(id, account);
  return ok({ ok: true });
});
