import { NextRequest } from "next/server";
import { mintCreateSchema } from "@/lib/shared/validation";
import { listNftCards, createNftsFromDraft } from "@/lib/server/nfts";
import { created, ok, parseJson, readOptionalPubkey, requireMutationAccount, route } from "@/lib/server/http";
import { runMaintenance } from "@/lib/server/maintenance";

export const dynamic = "force-dynamic";

const SORTS = new Set(["newest", "oldest", "price_asc", "price_desc", "ending_soon", "recently_sold", "featured"]);

export const GET = route(async (req: NextRequest) => {
  await runMaintenance();
  const url = req.nextUrl;
  const viewer = await readOptionalPubkey();
  const traitMap = new Map<string, string[]>();
  for (const raw of url.searchParams.getAll("trait")) {
    const idx = raw.indexOf(":");
    if (idx <= 0) continue;
    const type = raw.slice(0, idx);
    const value = raw.slice(idx + 1);
    const list = traitMap.get(type) ?? [];
    list.push(value);
    traitMap.set(type, list);
  }
  const sortParam = url.searchParams.get("sort") ?? "newest";
  const saleParam = url.searchParams.get("sale");
  const result = await listNftCards({
    q: url.searchParams.get("q") ?? undefined,
    collectionSlug: url.searchParams.get("collection") ?? undefined,
    creatorPubkey: url.searchParams.get("creator") ?? undefined,
    ownerPubkey: url.searchParams.get("owner") ?? undefined,
    sale: saleParam === "fixed" || saleParam === "auction" ? saleParam : undefined,
    listed: url.searchParams.get("listed") === "1",
    unlisted: url.searchParams.get("unlisted") === "1",
    sold: url.searchParams.get("sold") === "1",
    mediaType: url.searchParams.get("media") ?? undefined,
    minPrice: url.searchParams.get("min") ?? undefined,
    maxPrice: url.searchParams.get("max") ?? undefined,
    featured: url.searchParams.get("featured") === "1",
    ids: [...url.searchParams.getAll("id"), ...url.searchParams.getAll("ids")]
      .flatMap((v) => v.split(","))
      .map((v) => v.trim())
      .filter(Boolean),
    sort: (SORTS.has(sortParam) ? sortParam : "newest") as NonNullable<Parameters<typeof listNftCards>[0]>["sort"],
    traits: [...traitMap.entries()].map(([traitType, values]) => ({ traitType, values })),
    limit: Number(url.searchParams.get("limit") ?? 24),
    offset: Number(url.searchParams.get("offset") ?? 0),
    viewerPubkey: viewer,
    includeReserved: url.searchParams.get("includeReserved") === "1",
  });
  return ok(result);
});

export const POST = route(async (req: NextRequest) => {
  const account = await requireMutationAccount(req);
  const input = await parseJson(req, mintCreateSchema);
  const result = await createNftsFromDraft(account, input.draftId, input.signature);
  return created(result);
});
