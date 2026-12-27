import { RESERVED_HANDLES } from "@/lib/shared/constants";
import { HANDLE_RE } from "@/lib/shared/validation";
import { fromBaseUnits, toBaseUnits } from "@/lib/shared/money";
import type { AccountLite, AccountProfile, AccountPublic } from "@/lib/shared/types";
import { dbOne, dbQuery, dbRun, newId, nowIso, optStr, str, num } from "@/lib/server/db";
import { badRequest, conflict, notFound } from "@/lib/server/errors";
import { normalizeDirectAddress, sha256Hex } from "@/lib/server/signing";
import { createNotification } from "@/lib/server/notifications";
import { getCollectionCardsByCreator } from "@/lib/server/collections";

type Row = Record<string, unknown>;

export function rowToAccountPublic(row: Row): AccountPublic {
  return {
    chainPubkey: str(row, "chain_pubkey"),
    directAddress: str(row, "direct_address"),
    handle: str(row, "handle"),
    displayName: str(row, "display_name"),
    bio: str(row, "bio"),
    avatarUrl: optStr(row, "avatar_url"),
    bannerUrl: optStr(row, "banner_url"),
    website: optStr(row, "website"),
    xHandle: optStr(row, "x_handle"),
    verified: num(row, "verified") === 1,
    onboarded: num(row, "onboarded") === 1,
    createdAt: str(row, "created_at"),
  };
}

export function rowToAccountLite(row: Row): AccountLite {
  return {
    chainPubkey: str(row, "chain_pubkey"),
    directAddress: str(row, "direct_address"),
    handle: str(row, "handle"),
    displayName: str(row, "display_name"),
    avatarUrl: optStr(row, "avatar_url"),
    verified: num(row, "verified") === 1,
  };
}

export async function getAccountByPubkey(pubkey: string): Promise<AccountPublic | null> {
  const row = await dbOne<Row>(`SELECT * FROM fm_accounts WHERE chain_pubkey = ?`, [pubkey.toLowerCase()]);
  return row ? rowToAccountPublic(row) : null;
}

export async function getAccountByHandle(handle: string): Promise<AccountPublic | null> {
  const row = await dbOne<Row>(`SELECT * FROM fm_accounts WHERE handle = ?`, [handle.trim().toLowerCase()]);
  return row ? rowToAccountPublic(row) : null;
}

function titleCaseHandle(handle: string): string {
  const clean = handle.replace(/[-_]+/g, " ").trim();
  if (!clean) return "Unicity Collector";
  return clean.replace(/\b\w/g, (c) => c.toUpperCase());
}

function isUsableHandle(handle: string): boolean {
  return HANDLE_RE.test(handle) && !RESERVED_HANDLES.has(handle);
}

async function handleAvailable(handle: string): Promise<boolean> {
  const existing = await dbOne<Row>(`SELECT 1 AS present FROM fm_accounts WHERE handle = ?`, [handle]);
  return !existing;
}

async function pickHandle(pubkey: string, nametag?: string | null): Promise<string> {
  const candidate = (nametag ?? "").trim().toLowerCase().replace(/^@/, "");
  if (candidate && isUsableHandle(candidate) && (await handleAvailable(candidate))) {
    return candidate;
  }
  const base = `collector-${sha256Hex(pubkey).slice(0, 6)}`;
  if (await handleAvailable(base)) return base;
  for (let i = 0; i < 12; i++) {
    const suffix = sha256Hex(`${pubkey}:${i}`).slice(0, 4);
    const next = `${base}-${suffix}`.slice(0, 20);
    if (isUsableHandle(next) && (await handleAvailable(next))) return next;
  }
  return `collector-${sha256Hex(pubkey).slice(0, 12)}`.slice(0, 20);
}

/** Create or refresh the account attached to a verified Unicity key. */
export async function ensureAccount(
  chainPubkey: string,
  directAddress: string,
  nametag?: string | null
): Promise<AccountPublic> {
  const pubkey = chainPubkey.toLowerCase();
  const address = normalizeDirectAddress(directAddress);
  const existing = await dbOne<Row>(`SELECT * FROM fm_accounts WHERE chain_pubkey = ?`, [pubkey]);
  const now = nowIso();
  if (existing) {
    if (str(existing, "direct_address") !== address) {
      await dbRun(
        `UPDATE fm_accounts SET direct_address = ?, updated_at = ?, last_seen_at = ? WHERE chain_pubkey = ?`,
        [address, now, now, pubkey]
      );
    } else {
      await dbRun(`UPDATE fm_accounts SET last_seen_at = ? WHERE chain_pubkey = ?`, [now, pubkey]);
    }
    return rowToAccountPublic({
      ...existing,
      direct_address: address,
      updated_at: now,
      last_seen_at: now,
    });
  }

  const cleanNametag = (nametag ?? "").trim().replace(/^@/, "");
  const handle = await pickHandle(pubkey, cleanNametag);
  const displayName = cleanNametag && cleanNametag.length >= 2 ? titleCaseHandle(cleanNametag) : "Unicity Collector";
  try {
    await dbRun(
      `INSERT INTO fm_accounts
       (chain_pubkey, direct_address, handle, display_name, bio, avatar_url, banner_url, website, x_handle, verified, onboarded, created_at, updated_at, last_seen_at)
       VALUES (?, ?, ?, ?, '', NULL, NULL, NULL, NULL, 0, 0, ?, ?, ?)`,
      [pubkey, address, handle, displayName, now, now, now]
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/UNIQUE/i.test(message)) throw error;
    const fallback = `collector-${sha256Hex(`${pubkey}:${now}`).slice(0, 10)}`.slice(0, 20);
    await dbRun(
      `INSERT INTO fm_accounts
       (chain_pubkey, direct_address, handle, display_name, bio, avatar_url, banner_url, website, x_handle, verified, onboarded, created_at, updated_at, last_seen_at)
       VALUES (?, ?, ?, ?, '', NULL, NULL, NULL, NULL, 0, 0, ?, ?, ?)`,
      [pubkey, address, fallback, "Unicity Collector", now, now, now]
    );
  }
  return (await getAccountByPubkey(pubkey))!;
}

export async function getAccountLites(pubkeys: Array<string | null | undefined>): Promise<Map<string, AccountLite>> {
  const unique = [...new Set(pubkeys.filter((v): v is string => Boolean(v)).map((v) => v.toLowerCase()))];
  const map = new Map<string, AccountLite>();
  if (unique.length === 0) return map;
  const placeholders = unique.map(() => "?").join(",");
  const rows = await dbQuery<Row>(
    `SELECT chain_pubkey, direct_address, handle, display_name, avatar_url, verified
     FROM fm_accounts WHERE chain_pubkey IN (${placeholders})`,
    unique
  );
  for (const row of rows) {
    const lite = rowToAccountLite(row);
    map.set(lite.chainPubkey, lite);
  }
  return map;
}

async function assertMediaExists(id: string | null | undefined): Promise<void> {
  if (!id) return;
  const row = await dbOne<Row>(`SELECT 1 AS present FROM fm_media WHERE id = ?`, [id]);
  if (!row) throw badRequest("That image upload could not be found. Upload it again and retry.");
}

export interface ProfileUpdateInput {
  displayName: string;
  handle: string;
  bio?: string;
  avatarMediaId?: string | null;
  bannerMediaId?: string | null;
  website?: string | null;
  xHandle?: string | null;
}

export async function updateAccountProfile(pubkey: string, input: ProfileUpdateInput): Promise<AccountPublic> {
  const current = await getAccountByPubkey(pubkey);
  if (!current) throw notFound("Your account");
  const handle = input.handle.trim().toLowerCase();
  if (!isUsableHandle(handle)) {
    throw badRequest("That handle is not available. Use 3–20 lowercase letters, numbers, hyphens, or underscores.", "HANDLE_UNAVAILABLE");
  }
  const owner = await getAccountByHandle(handle);
  if (owner && owner.chainPubkey !== current.chainPubkey) {
    throw conflict("That handle is already in use. Choose another one.", "HANDLE_TAKEN");
  }
  await assertMediaExists(input.avatarMediaId);
  await assertMediaExists(input.bannerMediaId);

  const avatarUrl =
    input.avatarMediaId === undefined
      ? current.avatarUrl
      : input.avatarMediaId === null
        ? null
        : `/api/media/${input.avatarMediaId}`;
  const bannerUrl =
    input.bannerMediaId === undefined
      ? current.bannerUrl
      : input.bannerMediaId === null
        ? null
        : `/api/media/${input.bannerMediaId}`;

  const now = nowIso();
  await dbRun(
    `UPDATE fm_accounts
     SET display_name = ?, handle = ?, bio = ?, avatar_url = ?, banner_url = ?, website = ?, x_handle = ?, onboarded = 1, updated_at = ?
     WHERE chain_pubkey = ?`,
    [
      input.displayName.trim(),
      handle,
      (input.bio ?? "").trim(),
      avatarUrl ?? null,
      bannerUrl ?? null,
      input.website ?? null,
      input.xHandle ?? null,
      now,
      pubkey,
    ]
  );
  return (await getAccountByPubkey(pubkey))!;
}

export async function getAccountProfile(handle: string, viewerPubkey?: string | null): Promise<AccountProfile | null> {
  const account = await getAccountByHandle(handle);
  if (!account) return null;
  const pubkey = account.chainPubkey;

  const [createdRow, collectedRow, listedRow, salesRows, followerRow, followingRow, collections] = await Promise.all([
    dbOne<Row>(`SELECT COUNT(*) AS n FROM fm_nfts WHERE creator_pubkey = ? AND status = 'active'`, [pubkey]),
    dbOne<Row>(`SELECT COUNT(*) AS n FROM fm_nfts WHERE owner_pubkey = ? AND status = 'active'`, [pubkey]),
    dbOne<Row>(`SELECT COUNT(*) AS n FROM fm_listings WHERE seller_pubkey = ? AND status = 'active'`, [pubkey]),
    dbQuery<Row>(`SELECT price FROM fm_orders WHERE seller_pubkey = ? AND status = 'completed'`, [pubkey]),
    dbOne<Row>(`SELECT COUNT(*) AS n FROM fm_follows WHERE following_pubkey = ?`, [pubkey]),
    dbOne<Row>(`SELECT COUNT(*) AS n FROM fm_follows WHERE follower_pubkey = ?`, [pubkey]),
    getCollectionCardsByCreator(pubkey),
  ]);

  let volumeBase = 0n;
  for (const row of salesRows) {
    try {
      volumeBase += toBaseUnits(str(row, "price"));
    } catch {
      /* malformed legacy row is skipped */
    }
  }

  let isFollowing = false;
  if (viewerPubkey && viewerPubkey.toLowerCase() !== pubkey) {
    const follow = await dbOne<Row>(
      `SELECT 1 AS present FROM fm_follows WHERE follower_pubkey = ? AND following_pubkey = ?`,
      [viewerPubkey.toLowerCase(), pubkey]
    );
    isFollowing = Boolean(follow);
  }

  return {
    ...account,
    stats: {
      created: createdRow ? num(createdRow, "n") : 0,
      collected: collectedRow ? num(collectedRow, "n") : 0,
      listed: listedRow ? num(listedRow, "n") : 0,
      sales: salesRows.length,
      volume: fromBaseUnits(volumeBase),
      followers: followerRow ? num(followerRow, "n") : 0,
      following: followingRow ? num(followingRow, "n") : 0,
    },
    isFollowing,
    isSelf: Boolean(viewerPubkey && viewerPubkey.toLowerCase() === pubkey),
    collections,
  };
}

export async function toggleFollow(
  followerPubkey: string,
  targetHandle: string
): Promise<{ following: boolean; followers: number }> {
  const follower = await getAccountByPubkey(followerPubkey);
  if (!follower) throw notFound("Your account");
  const target = await getAccountByHandle(targetHandle);
  if (!target) throw notFound("That creator");
  if (target.chainPubkey === follower.chainPubkey) {
    throw badRequest("You cannot follow your own studio.", "SELF_FOLLOW");
  }
  const existing = await dbOne<Row>(
    `SELECT 1 AS present FROM fm_follows WHERE follower_pubkey = ? AND following_pubkey = ?`,
    [follower.chainPubkey, target.chainPubkey]
  );
  let following: boolean;
  if (existing) {
    await dbRun(
      `DELETE FROM fm_follows WHERE follower_pubkey = ? AND following_pubkey = ?`,
      [follower.chainPubkey, target.chainPubkey]
    );
    following = false;
  } else {
    await dbRun(
      `INSERT INTO fm_follows (follower_pubkey, following_pubkey, created_at) VALUES (?, ?, ?)`,
      [follower.chainPubkey, target.chainPubkey, nowIso()]
    );
    following = true;
    await createNotification({
      accountPubkey: target.chainPubkey,
      type: "follow",
      title: "New follower",
      body: `${follower.displayName} (@${follower.handle}) started following your studio.`,
      href: `/creators/${follower.handle}`,
    });
  }
  const countRow = await dbOne<Row>(
    `SELECT COUNT(*) AS n FROM fm_follows WHERE following_pubkey = ?`,
    [target.chainPubkey]
  );
  return { following, followers: countRow ? num(countRow, "n") : 0 };
}

export async function listTopCreators(limit = 6) {
  const rows = await dbQuery<Row>(
    `SELECT a.*,
       (SELECT COUNT(*) FROM fm_nfts n WHERE n.creator_pubkey = a.chain_pubkey AND n.status = 'active') AS created_count,
       (SELECT COUNT(*) FROM fm_follows f WHERE f.following_pubkey = a.chain_pubkey) AS follower_count
     FROM fm_accounts a
     WHERE EXISTS (SELECT 1 FROM fm_nfts n WHERE n.creator_pubkey = a.chain_pubkey AND n.status = 'active')
     ORDER BY created_count DESC, follower_count DESC, a.created_at ASC
     LIMIT ?`,
    [limit]
  );
  const volumeRows = await dbQuery<Row>(
    `SELECT seller_pubkey, price FROM fm_orders WHERE status = 'completed'`
  );
  const volumeMap = new Map<string, bigint>();
  for (const row of volumeRows) {
    const key = str(row, "seller_pubkey");
    try {
      volumeMap.set(key, (volumeMap.get(key) ?? 0n) + toBaseUnits(str(row, "price")));
    } catch {
      /* ignore */
    }
  }
  return rows.map((row) => {
    const lite = rowToAccountLite(row);
    return {
      ...lite,
      stats: {
        created: num(row, "created_count"),
        volume: fromBaseUnits(volumeMap.get(lite.chainPubkey) ?? 0n),
        followers: num(row, "follower_count"),
      },
    };
  });
}

export { newId };
