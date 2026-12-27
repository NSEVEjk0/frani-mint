import type { NotificationItem } from "@/lib/shared/types";
import { dbOne, dbQuery, dbRun, newId, nowIso, optStr, str, num } from "@/lib/server/db";

export async function createNotification(input: {
  accountPubkey: string;
  type: string;
  title: string;
  body: string;
  href?: string | null;
}): Promise<void> {
  const id = newId("ntf");
  await dbRun(
    `INSERT INTO fm_notifications (id, account_pubkey, type, title, body, href, read_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, NULL, ?)`,
    [id, input.accountPubkey, input.type, input.title, input.body, input.href ?? null, nowIso()]
  );
}

function rowToNotification(row: Record<string, unknown>): NotificationItem {
  return {
    id: str(row, "id"),
    type: str(row, "type"),
    title: str(row, "title"),
    body: str(row, "body"),
    href: optStr(row, "href"),
    readAt: optStr(row, "read_at"),
    createdAt: str(row, "created_at"),
  };
}

export async function notifyFollowers(
  studioPubkey: string,
  input: { type: string; title: string; body: string; href: string }
): Promise<number> {
  const rows = await dbQuery<Record<string, unknown>>(
    `SELECT follower_pubkey FROM fm_follows WHERE following_pubkey = ? ORDER BY created_at DESC LIMIT 200`,
    [studioPubkey.toLowerCase()]
  );
  for (const row of rows) {
    await createNotification({
      accountPubkey: str(row, "follower_pubkey"),
      type: input.type,
      title: input.title,
      body: input.body,
      href: input.href,
    });
  }
  return rows.length;
}

export async function listNotifications(accountPubkey: string, limit = 40): Promise<NotificationItem[]> {
  const rows = await dbQuery<Record<string, unknown>>(
    `SELECT * FROM fm_notifications WHERE account_pubkey = ? ORDER BY created_at DESC LIMIT ?`,
    [accountPubkey, limit]
  );
  return rows.map(rowToNotification);
}

export async function unreadNotificationCount(accountPubkey: string): Promise<number> {
  const row = await dbOne<Record<string, unknown>>(
    `SELECT COUNT(*) AS n FROM fm_notifications WHERE account_pubkey = ? AND read_at IS NULL`,
    [accountPubkey]
  );
  return row ? num(row, "n") : 0;
}

export async function markNotificationsRead(accountPubkey: string, id?: string): Promise<void> {
  const at = nowIso();
  if (id) {
    await dbRun(
      `UPDATE fm_notifications SET read_at = ? WHERE id = ? AND account_pubkey = ? AND read_at IS NULL`,
      [at, id, accountPubkey]
    );
  } else {
    await dbRun(
      `UPDATE fm_notifications SET read_at = ? WHERE account_pubkey = ? AND read_at IS NULL`,
      [at, accountPubkey]
    );
  }
}
