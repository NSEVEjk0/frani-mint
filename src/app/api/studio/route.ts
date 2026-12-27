import { ok, requireSessionAccount, route } from "@/lib/server/http";
import { runMaintenance } from "@/lib/server/maintenance";
import { getStudioData } from "@/lib/server/stats";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const account = await requireSessionAccount();
  await runMaintenance();
  const data = await getStudioData(account);
  return ok({ studio: data });
});
