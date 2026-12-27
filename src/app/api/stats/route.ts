import { ok, route } from "@/lib/server/http";
import { runMaintenance } from "@/lib/server/maintenance";
import { getPlatformStats } from "@/lib/server/stats";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  await runMaintenance({ force: true });
  const stats = await getPlatformStats();
  return ok({ stats });
});
