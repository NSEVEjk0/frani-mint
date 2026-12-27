import { NextRequest } from "next/server";
import { authChallengeSchema } from "@/lib/shared/validation";
import { createAuthChallenge } from "@/lib/server/auth";
import { getRequestOrigin, ok, parseJson, route } from "@/lib/server/http";

export const POST = route(async (req: NextRequest) => {
  const input = await parseJson(req, authChallengeSchema);
  const challenge = await createAuthChallenge({
    chainPubkey: input.chainPubkey,
    directAddress: input.directAddress,
    origin: getRequestOrigin(req),
  });
  return ok(challenge);
});
