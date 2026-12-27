import { ok } from "@/lib/server/http";
import { registryInfo } from "@/lib/server/signing";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return ok(registryInfo());
  } catch (error) {
    return ok({
      name: "Frani Mint Registry",
      publicKey: null,
      network: "testnet2",
      version: "1.0",
      certificateVersion: "franimint-cert/1",
      configured: false,
      error: error instanceof Error ? error.message : "Registry key unavailable",
    });
  }
}
