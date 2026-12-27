import { ok, readOptionalPubkey, route } from "@/lib/server/http";
import { runMaintenance } from "@/lib/server/maintenance";
import { getHomeData } from "@/lib/server/stats";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  await runMaintenance();
  const viewer = await readOptionalPubkey();
  const data = await getHomeData(viewer);
  return ok(data);
});
