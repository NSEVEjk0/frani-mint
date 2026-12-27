import { NextRequest } from "next/server";
import { authVerifySchema } from "@/lib/shared/validation";
import { attachSessionCookies, verifyAuthChallenge } from "@/lib/server/auth";
import { ok, parseJson, route } from "@/lib/server/http";

export const POST = route(async (req: NextRequest) => {
  const input = await parseJson(req, authVerifySchema);
  const { account, csrfToken } = await verifyAuthChallenge({
    message: input.message,
    signature: input.signature,
    chainPubkey: input.chainPubkey,
    directAddress: input.directAddress,
    nametag: input.nametag,
  });
  const response = ok({ account, csrfToken });
  attachSessionCookies(response, account.chainPubkey);
  return response;
});
