import type { CollectionCard, CollectionDetail, CollectionStats } from "@/lib/shared/types";
import { COLLECTION_CATEGORIES } from "@/lib/shared/constants";
import { fromBaseUnits, toBaseUnits } from "@/lib/shared/money";
import { dbOne, dbQuery, dbRun, newId, nowIso, num, optStr, str } from "@/lib/server/db";
import { badRequest, conflict, forbidden, notFound } from "@/lib/server/errors";
import { getAccountByPubkey } from "@/lib/server/accounts";
import { logActivity } from "@/lib/server/activity";

type Row = Record<string, unknown>;

export interface CollectionInput {
  name: string;
  description?: string;
  category?: string;
  royaltyBps?: number;
  avatarMediaId?: string | null;
  coverMediaId?: string | null;
  website?: string | null;
  xHandle?: string | null;
}

const BASE_SELECT = `
  SELECT c.*,
    a.handle AS creator_handle,
    a.display_name AS creator_name,
    a.avatar_url AS creator_avatar_url,
    a.verified AS creator_verified
  FROM fm_collections c
  JOIN fm_accounts a ON a.chain_pubkey = c.creator_pubkey
`;

function rowToCollectionCard(row: Row): CollectionCard {
  return {
    id: str(row, "id"),
    slug: str(row, "slug"),
    name: str(row, "name"),
    description: str(row, "description"),
    category: str(row, "category", "Art"),
    creatorPubkey: str(row, "creator_pubkey"),
    creatorAddress: str(row, "creator_address"),
    creatorHandle: str(row, "creator_handle"),
    creatorName: str(row, "creator_name"),
    creatorAvatarUrl: optStr(row, "creator_avatar_url"),
    creatorVerified: num(row, "creator_verified") === 1,
    avatarUrl: optStr(row, "avatar_url"),
    coverUrl: optStr(row, "cover_url"),
    royaltyBps: num(row, "royalty_bps", 500),
    verified: num(row, "verified") === 1,
    website: optStr(row, "website"),
    xHandle: optStr(row, "x_handle"),
    createdAt: str(row, "created_at"),
    stats: {
      items: 0,
      owners: 0,
      listed: 0,
      floorPrice: null,
      volume: "0",
      bestOffer: null,
      royaltyBps: num(row, "royalty_bps", 500),
    },
  };
}

async function attachStats(cards: CollectionCard[]): Promise<CollectionCard[]> {
  if (cards.length === 0) return cards;
  const ids = cards.map((c) => c.id);
  const placeholders = ids.map(() => "?").join(",");

  const [itemRows, listingRows, offerRows, saleRows] = await Promise.all([
    dbQuery<Row>(
      `SELECT collection_id,
              COUNT(*) AS item_count,
              COUNT(DISTINCT owner_pubkey) AS owner_count
       FROM fm_nfts
       WHERE status = 'active' AND collection_id IN (${placeholders})
       GROUP BY collection_id`,
      ids
    ),
    dbQuery<Row>(
      `SELECT n.collection_id, l.sale_type, l.price
       FROM fm_listings l
       JOIN fm_nfts n ON n.id = l.nft_id
       WHERE l.status = 'active' AND n.collection_id IN (${placeholders})`,
      ids
    ),
    dbQuery<Row>(
      `SELECT n.collection_id, o.price
       FROM fm_offers o
       JOIN fm_nfts n ON n.id = o.nft_id
       WHERE o.status = 'pending' AND o.expires_at > ? AND n.collection_id IN (${placeholders})`,
      [nowIso(), ...ids]
    ),
    dbQuery<Row>(
      `SELECT n.collection_id, o.price
       FROM fm_orders o
       JOIN fm_nfts n ON n.id = o.nft_id
       WHERE o.status = 'completed' AND n.collection_id IN (${placeholders})`,
      ids
    ),
  ]);

  const map = new Map<string, {
    items: number;
    owners: number;
    listed: number;
    floorBase: bigint | null;
    bestOfferBase: bigint | null;
    volumeBase: bigint;
  }>();
  for (const id of ids) {
    map.set(id, { items: 0, owners: 0, listed: 0, floorBase: null, bestOfferBase: null, volumeBase: 0n });
  }
  for (const row of itemRows) {
    const entry = map.get(str(row, "collection_id"));
    if (entry) {
      entry.items = num(row, "item_count");
      entry.owners = num(row, "owner_count");
    }
  }
  for (const row of listingRows) {
    const entry = map.get(str(row, "collection_id"));
    if (!entry) continue;
    entry.listed += 1;
    if (str(row, "sale_type") === "fixed") {
      try {
        const base = toBaseUnits(str(row, "price"));
        if (entry.floorBase == null || base < entry.floorBase) entry.floorBase = base;
      } catch {
        /* skip malformed row */
      }
    }
  }
  for (const row of offerRows) {
    const entry = map.get(str(row, "collection_id"));
    if (!entry) continue;
    try {
      const base = toBaseUnits(str(row, "price"));
      if (entry.bestOfferBase == null || base > entry.bestOfferBase) entry.bestOfferBase = base;
    } catch {
      /* skip malformed row */
    }
  }
  for (const row of saleRows) {
    const entry = map.get(str(row, "collection_id"));
    if (!entry) continue;
    try {
      entry.volumeBase += toBaseUnits(str(row, "price"));
    } catch {
      /* skip malformed row */
    }
  }

  return cards.map((card) => {
    const entry = map.get(card.id)!;
    const stats: CollectionStats = {
      items: entry.items,
      owners: entry.owners,
      listed: entry.listed,
      floorPrice: entry.floorBase == null ? null : fromBaseUnits(entry.floorBase),
      volume: fromBaseUnits(entry.volumeBase),
      bestOffer: entry.bestOfferBase == null ? null : fromBaseUnits(entry.bestOfferBase),
      royaltyBps: card.royaltyBps,
    };
    return { ...card, stats };
  });
}

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 44);
  return base || "collection";
}

async function uniqueSlug(name: string): Promise<string> {
  const base = slugify(name);
  for (let i = 0; i < 30; i++) {
    const candidate = i === 0 ? base : `${base}-${i + 1}`;
    const row = await dbOne<Row>(`SELECT 1 AS present FROM fm_collections WHERE slug = ?`, [candidate]);
    if (!row) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
}

async function assertMedia(id: string | null | undefined): Promise<void> {
  if (!id) return;
  const row = await dbOne<Row>(`SELECT 1 AS present FROM fm_media WHERE id = ?`, [id]);
  if (!row) throw badRequest("An uploaded image could not be found. Upload it again and retry.");
}

export async function createCollection(
  creatorPubkey: string,
  input: CollectionInput
): Promise<CollectionCard> {
  const creator = await getAccountByPubkey(creatorPubkey);
  if (!creator) throw notFound("Your account");
  const category = input.category && (COLLECTION_CATEGORIES as readonly string[]).includes(input.category)
    ? input.category
    : "Art";
  const royaltyBps = Math.max(0, Math.min(1500, Math.floor(input.royaltyBps ?? 500)));
  await assertMedia(input.avatarMediaId);
  await assertMedia(input.coverMediaId);
  const slug = await uniqueSlug(input.name);
  const id = newId("col");
  const now = nowIso();
  const avatarUrl = input.avatarMediaId ? `/api/media/${input.avatarMediaId}` : null;
  const coverUrl = input.coverMediaId ? `/api/media/${input.coverMediaId}` : null;
  await dbRun(
    `INSERT INTO fm_collections
     (id, slug, name, description, category, creator_pubkey, creator_address, avatar_url, cover_url, royalty_bps, verified, website, x_handle, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)`,
    [
      id,
      slug,
      input.name.trim(),
      (input.description ?? "").trim(),
      category,
      creator.chainPubkey,
      creator.directAddress,
      avatarUrl,
      coverUrl,
      royaltyBps,
      input.website ?? null,
      input.xHandle ?? null,
      now,
      now,
    ]
  );
  await logActivity({
    type: "collection",
    actorPubkey: creator.chainPubkey,
    actorAddress: creator.directAddress,
    actorHandle: creator.handle,
    collectionId: id,
    title: `Created ${input.name.trim()}`,
    detail: `${creator.displayName} opened a new ${category.toLowerCase()} collection on Frani Mint.`,
    meta: { slug },
  });
  return (await getCollectionById(id))!;
}

export async function updateCollection(
  idOrSlug: string,
  actorPubkey: string,
  input: Partial<CollectionInput>
): Promise<CollectionCard> {
  const existing = await dbOne<Row>(
    `SELECT * FROM fm_collections WHERE id = ? OR slug = ?`,
    [idOrSlug, idOrSlug]
  );
  if (!existing) throw notFound("That collection");
  if (str(existing, "creator_pubkey") !== actorPubkey.toLowerCase()) {
    throw forbidden("Only the collection creator can edit these details.");
  }
  await assertMedia(input.avatarMediaId);
  await assertMedia(input.coverMediaId);
  const now = nowIso();
  const category =
    input.category && (COLLECTION_CATEGORIES as readonly string[]).includes(input.category)
      ? input.category
      : str(existing, "category", "Art");
  const royaltyBps =
    input.royaltyBps === undefined
      ? num(existing, "royalty_bps", 500)
      : Math.max(0, Math.min(1500, Math.floor(input.royaltyBps)));
  const avatarUrl =
    input.avatarMediaId === undefined
      ? optStr(existing, "avatar_url")
      : input.avatarMediaId === null
        ? null
        : `/api/media/${input.avatarMediaId}`;
  const coverUrl =
    input.coverMediaId === undefined
      ? optStr(existing, "cover_url")
      : input.coverMediaId === null
        ? null
        : `/api/media/${input.coverMediaId}`;
  await dbRun(
    `UPDATE fm_collections
     SET name = ?, description = ?, category = ?, royalty_bps = ?, avatar_url = ?, cover_url = ?, website = ?, x_handle = ?, updated_at = ?
     WHERE id = ?`,
    [
      input.name?.trim() || str(existing, "name"),
      input.description === undefined ? str(existing, "description") : input.description.trim(),
      category,
      royaltyBps,
      avatarUrl,
      coverUrl,
      input.website === undefined ? optStr(existing, "website") : input.website,
      input.xHandle === undefined ? optStr(existing, "x_handle") : input.xHandle,
      now,
      str(existing, "id"),
    ]
  );
  return (await getCollectionById(str(existing, "id")))!;
}

export async function getCollectionById(id: string): Promise<CollectionCard | null> {
  const row = await dbOne<Row>(`${BASE_SELECT} WHERE c.id = ?`, [id]);
  if (!row) return null;
  const [card] = await attachStats([rowToCollectionCard(row)]);
  return card;
}

export async function getCollectionBySlug(slug: string): Promise<CollectionCard | null> {
  const row = await dbOne<Row>(`${BASE_SELECT} WHERE c.slug = ?`, [slug]);
  if (!row) return null;
  const [card] = await attachStats([rowToCollectionCard(row)]);
  return card;
}

export async function getCollectionCardsByCreator(creatorPubkey: string): Promise<CollectionCard[]> {
  const rows = await dbQuery<Row>(
    `${BASE_SELECT} WHERE c.creator_pubkey = ? ORDER BY c.created_at DESC`,
    [creatorPubkey.toLowerCase()]
  );
  return attachStats(rows.map(rowToCollectionCard));
}

export async function listCollectionCards(options?: {
  q?: string;
  category?: string;
  creatorPubkey?: string;
  sort?: "volume" | "items" | "new" | "floor";
  limit?: number;
}): Promise<CollectionCard[]> {
  const where: string[] = [];
  const args: Array<string | number> = [];
  if (options?.q?.trim()) {
    where.push("(c.name LIKE ? OR c.description LIKE ? OR c.category LIKE ?)");
    const term = `%${options.q.trim()}%`;
    args.push(term, term, term);
  }
  if (options?.category) {
    where.push("c.category = ?");
    args.push(options.category);
  }
  if (options?.creatorPubkey) {
    where.push("c.creator_pubkey = ?");
    args.push(options.creatorPubkey.toLowerCase());
  }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const rows = await dbQuery<Row>(
    `${BASE_SELECT} ${whereSql} ORDER BY c.created_at DESC LIMIT ?`,
    [...args, Math.min(100, Math.max(1, options?.limit ?? 60))]
  );
  const cards = await attachStats(rows.map(rowToCollectionCard));
  const sort = options?.sort ?? "volume";
  if (sort === "new") return cards.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (sort === "items") return cards.sort((a, b) => b.stats.items - a.stats.items || b.createdAt.localeCompare(a.createdAt));
  if (sort === "floor") {
    return cards.sort((a, b) => {
      if (!a.stats.floorPrice && !b.stats.floorPrice) return 0;
      if (!a.stats.floorPrice) return 1;
      if (!b.stats.floorPrice) return -1;
      return toBaseUnits(a.stats.floorPrice) > toBaseUnits(b.stats.floorPrice) ? 1 : -1;
    });
  }
  return cards.sort((a, b) => {
    const av = toBaseUnits(a.stats.volume);
    const bv = toBaseUnits(b.stats.volume);
    if (av === bv) return b.stats.items - a.stats.items;
    return av > bv ? -1 : 1;
  });
}

export async function getCollectionDetail(
  slug: string,
  viewerPubkey?: string | null
): Promise<CollectionDetail | null> {
  const collection = await getCollectionBySlug(slug);
  if (!collection) return null;
  const [traitRows, followRow] = await Promise.all([
    dbQuery<Row>(
      `SELECT t.trait_type, t.value, COUNT(*) AS n
       FROM fm_nft_traits t
       JOIN fm_nfts n ON n.id = t.nft_id
       WHERE n.collection_id = ? AND n.status = 'active'
       GROUP BY t.trait_type, t.value
       ORDER BY t.trait_type ASC, n DESC`,
      [collection.id]
    ),
    viewerPubkey
      ? dbOne<Row>(
          `SELECT 1 AS present FROM fm_follows WHERE follower_pubkey = ? AND following_pubkey = ?`,
          [viewerPubkey.toLowerCase(), collection.creatorPubkey]
        )
      : Promise.resolve(null),
  ]);
  const traitsMap = new Map<string, Array<{ value: string; count: number }>>();
  for (const row of traitRows) {
    const key = str(row, "trait_type");
    const list = traitsMap.get(key) ?? [];
    list.push({ value: str(row, "value"), count: num(row, "n") });
    traitsMap.set(key, list);
  }
  return {
    ...collection,
    traits: [...traitsMap.entries()].map(([traitType, values]) => ({ traitType, values })),
    isFollowingCreator: Boolean(followRow),
  };
}

export async function ensureCollection(id: string): Promise<CollectionCard> {
  const collection = await getCollectionById(id);
  if (!collection) throw notFound("That collection");
  return collection;
}

export { conflict };
