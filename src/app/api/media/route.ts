import { NextRequest } from "next/server";
import { mediaUploadSchema } from "@/lib/shared/validation";
import { created, parseJson, requireMutationAccount, route } from "@/lib/server/http";
import { saveMediaFromDataUrl } from "@/lib/server/media";

export const POST = route(async (req: NextRequest) => {
  const account = await requireMutationAccount(req);
  const input = await parseJson(req, mediaUploadSchema);
  const saved = await saveMediaFromDataUrl({
    dataUrl: input.dataUrl,
    width: input.width,
    height: input.height,
    blurDataUrl: input.blurDataUrl,
    ownerPubkey: account.chainPubkey,
  });
  return created(saved);
});
