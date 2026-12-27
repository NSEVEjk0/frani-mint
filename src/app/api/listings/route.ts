import { NextRequest } from "next/server";
import { listingCreateSchema } from "@/lib/shared/validation";
import { createListingFromDraft } from "@/lib/server/listings";
import { created, ok, parseJson, readOptionalPubkey, requireMutationAccount, route } from "@/lib/server/http";
import { listNftCards } from "@/lib/server/nfts";
import { runMaintenance } from "@/lib/server/maintenance";

export const dynamic = "force-dynamic";

export const GET = route(async (req: NextRequest) => {
  await runMaintenance();
  const url = req.nextUrl;
  const viewer = await readOptionalPubkey();
  const saleParam = url.searchParams.get("sale");
  const result = await listNftCards({
    listed: true,
    sale: saleParam === "fixed" || saleParam === "auction" ? saleParam : undefined,
    q: url.searchParams.get("q") ?? undefined,
    sort: "newest",
    limit: Math.min(60, Number(url.searchParams.get("limit") ?? 24)),
    offset: Math.max(0, Number(url.searchParams.get("offset") ?? 0)),
    viewerPubkey: viewer,
  });
  return ok({ ...result, listings: result.items.map((c) => c.listing).filter(Boolean) });
});

export const POST = route(async (req: NextRequest) => {
  const account = await requireMutationAccount(req);
  const input = await parseJson(req, listingCreateSchema);
  const result = await createListingFromDraft(account, input.draftId, input.signature);
  return created(result);
});
