import { NextRequest } from "next/server";
import { searchAll } from "@/lib/server/search";
import { ok, readOptionalPubkey, route } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export const GET = route(async (req: NextRequest) => {
  const viewer = await readOptionalPubkey();
  const q = (req.nextUrl.searchParams.get("q") ?? "").slice(0, 80);
  const result = await searchAll(q, viewer);
  return ok(result);
});
