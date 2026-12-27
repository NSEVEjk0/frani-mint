import { NextRequest } from "next/server";
import { badRequest } from "@/lib/server/errors";
import {
  verifyCertificateAgainstRegistry,
  verifyNftCertificate,
} from "@/lib/server/certificates";
import { ok, route } from "@/lib/server/http";

export const POST = route(async (req: NextRequest) => {
  let body: { certificate?: unknown; nftId?: string };
  try {
    body = (await req.json()) as { certificate?: unknown; nftId?: string };
  } catch {
    throw badRequest("Send a JSON body with either a certificate object or an nftId.");
  }
  if (typeof body.nftId === "string" && body.nftId.trim()) {
    const result = await verifyNftCertificate(body.nftId.trim());
    return ok(result);
  }
  if (body.certificate !== undefined) {
    const result = await verifyCertificateAgainstRegistry(body.certificate);
    return ok(result);
  }
  throw badRequest("Send a JSON body with either a certificate object or an nftId.");
});
