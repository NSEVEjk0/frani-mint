import { NextRequest } from "next/server";
import { getAccountProfile } from "@/lib/server/accounts";
import { ok, readOptionalPubkey, route } from "@/lib/server/http";
import { notFound } from "@/lib/server/errors";

export const dynamic = "force-dynamic";

export const GET = route(async (_req: NextRequest, { params }: { params: Promise<{ handle: string }> }) => {
  const { handle } = await params;
  const viewer = await readOptionalPubkey();
  const profile = await getAccountProfile(handle, viewer);
  if (!profile) throw notFound("That creator");
  return ok({ profile });
});
