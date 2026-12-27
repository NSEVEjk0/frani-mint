import { NextRequest } from "next/server";
import { listNotifications, markNotificationsRead } from "@/lib/server/notifications";
import {
  ok,
  requireMutationAccount,
  requireSessionAccount,
  route,
} from "@/lib/server/http";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const account = await requireSessionAccount();
  const notifications = await listNotifications(account.chainPubkey, 50);
  return ok({
    notifications,
    unread: notifications.filter((n) => !n.readAt).length,
  });
});

export const PATCH = route(async (req: NextRequest) => {
  const account = await requireMutationAccount(req);
  let id: string | undefined;
  try {
    const body = (await req.json()) as { id?: string };
    id = body?.id;
  } catch {
    /* mark all */
  }
  await markNotificationsRead(account.chainPubkey, id);
  return ok({ ok: true });
});
