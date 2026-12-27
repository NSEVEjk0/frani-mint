import { dbOne } from "@/lib/server/db";
import { ok, route } from "@/lib/server/http";
import { registryInfo } from "@/lib/server/signing";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const started = Date.now();
  const row = await dbOne<Record<string, unknown>>(`SELECT 1 AS ok`);
  let registry: { ok: boolean; publicKey?: string; error?: string } = { ok: false };
  try {
    const info = registryInfo();
    registry = { ok: true, publicKey: info.publicKey };
  } catch (error) {
    registry = { ok: false, error: error instanceof Error ? error.message : "Registry key unavailable" };
  }
  return ok({
    status: row ? "ok" : "degraded",
    service: "frani-mint",
    network: "testnet2",
    database: Boolean(row),
    registry,
    latencyMs: Date.now() - started,
    time: new Date().toISOString(),
  });
});
