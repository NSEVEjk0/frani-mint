import type { ActivityItem, MediaType } from "@/lib/shared/types";
import { dbOne, dbQuery, dbRun, jsonOr, newId, nowIso, num, optStr, str } from "@/lib/server/db";
import { normalizeDirectAddress } from "@/lib/server/signing";

type Row = Record<string, unknown>;

export interface ActivityInput {
  type: string;
  actorPubkey?: string | null;
  actorAddress?: string | null;
  actorHandle?: string | null;
  nftId?: string | null;
  collectionId?: string | null;
  listingId?: string | null;
  offerId?: string | null;
  orderId?: string | null;
  price?: string | null;
  title: string;
  detail: string;
  meta?: Record<string, unknown>;
}

export function activityStatement(
  input: ActivityInput,
  id = newId("act", 10),
  at = nowIso()
): { sql: string; args: Array<string | null> } {
  return {
    sql: `INSERT INTO fm_activity
     (id, type, at, actor_pubkey, actor_address, actor_handle, nft_id, collection_id, listing_id, offer_id, order_id, price, title, detail, meta_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      id,
      input.type,
      at,
      input.actorPubkey?.toLowerCase() ?? null,
      input.actorAddress ? normalizeDirectAddress(input.actorAddress) : null,
      input.actorHandle ?? null,
      input.nftId ?? null,
      input.collectionId ?? null,
      input.listingId ?? null,
      input.offerId ?? null,
      input.orderId ?? null,
      input.price ?? null,
      input.title,
      input.detail,
      input.meta ? JSON.stringify(input.meta) : null,
    ],
  };
}

export async function logActivity(input: ActivityInput): Promise<void> {
  const statement = activityStatement(input);
  await dbRun(statement.sql, statement.args);
}

const SELECT = `
  SELECT
    ac.*,
    n.name AS nft_name,
    n.media_type AS nft_media_type,
    n.image_url AS nft_image_url,
    n.animation_url AS nft_animation_url,
    n.art_seed AS nft_art_seed,
    n.art_style AS nft_art_style,
    n.art_palette AS nft_art_palette,
    c.slug AS collection_slug,
    c.name AS collection_name,
    c.verified AS collection_verified,
    a.handle AS joined_actor_handle,
    a.display_name AS joined_actor_name,
    a.avatar_url AS joined_actor_avatar,
    a.direct_address AS joined_actor_address
  FROM fm_activity ac
  LEFT JOIN fm_nfts n ON n.id = ac.nft_id
  LEFT JOIN fm_collections c ON c.id = COALESCE(ac.collection_id, n.collection_id)
  LEFT JOIN fm_accounts a ON a.chain_pubkey = ac.actor_pubkey
`;

function mapActivity(row: Row): ActivityItem {
  const nftId = optStr(row, "nft_id");
  const slug = optStr(row, "collection_slug");
  const handle = optStr(row, "joined_actor_handle") ?? optStr(row, "actor_handle");
  const href = nftId ? `/asset/${nftId}` : slug ? `/collections/${slug}` : handle ? `/creators/${handle}` : null;
  const mediaType = (optStr(row, "nft_media_type") ?? "generative") as MediaType;
  const nft = nftId
    ? {
        id: nftId,
        name: optStr(row, "nft_name") ?? "Untitled work",
        imageUrl: optStr(row, "nft_image_url"),
        animationUrl: optStr(row, "nft_animation_url"),
        mediaType,
        artSeed: row.nft_art_seed == null ? null : num(row, "nft_art_seed"),
        artStyle: optStr(row, "nft_art_style"),
        artPalette: optStr(row, "nft_art_palette"),
      }
    : null;
  return {
    id: str(row, "id"),
    type: str(row, "type"),
    at: str(row, "at"),
    actor: {
      pubkey: optStr(row, "actor_pubkey"),
      address: optStr(row, "joined_actor_address") ?? optStr(row, "actor_address"),
      handle,
      displayName: optStr(row, "joined_actor_name") ?? handle,
    },
    nft,
    collection: slug
      ? {
          slug,
          name: optStr(row, "collection_name") ?? "Collection",
          verified: num(row, "collection_verified") === 1,
        }
      : null,
    price: optStr(row, "price"),
    title: str(row, "title"),
    detail: str(row, "detail"),
    href,
  };
}

export async function listActivity(options?: {
  types?: string[];
  actorPubkey?: string;
  nftId?: string;
  collectionId?: string;
  excludeTypes?: string[];
  limit?: number;
  offset?: number;
}): Promise<{ items: ActivityItem[]; total: number }> {
  const where: string[] = ["1=1"];
  const args: Array<string | number> = [];
  if (options?.types?.length) {
    where.push(`ac.type IN (${options.types.map(() => "?").join(",")})`);
    args.push(...options.types);
  }
  if (options?.excludeTypes?.length) {
    where.push(`ac.type NOT IN (${options.excludeTypes.map(() => "?").join(",")})`);
    args.push(...options.excludeTypes);
  }
  if (options?.actorPubkey) {
    where.push("ac.actor_pubkey = ?");
    args.push(options.actorPubkey.toLowerCase());
  }
  if (options?.nftId) {
    where.push("ac.nft_id = ?");
    args.push(options.nftId);
  }
  if (options?.collectionId) {
    where.push("COALESCE(ac.collection_id, n.collection_id) = ?");
    args.push(options.collectionId);
  }
  const whereSql = where.join(" AND ");
  const limit = Math.min(100, Math.max(1, options?.limit ?? 30));
  const offset = Math.max(0, options?.offset ?? 0);
  const [rows, countRow] = await Promise.all([
    dbQuery<Row>(`${SELECT} WHERE ${whereSql} ORDER BY ac.at DESC LIMIT ? OFFSET ?`, [...args, limit, offset]),
    dbOne<Row>(
      `SELECT COUNT(*) AS n FROM fm_activity ac LEFT JOIN fm_nfts n ON n.id = ac.nft_id WHERE ${whereSql}`,
      args
    ),
  ]);
  return { items: rows.map(mapActivity), total: countRow ? num(countRow, "n") : 0 };
}

export async function getActivityForNft(nftId: string, limit = 40): Promise<ActivityItem[]> {
  const result = await listActivity({ nftId, limit });
  return result.items;
}

export async function getActivityForAccount(pubkey: string, limit = 30): Promise<ActivityItem[]> {
  const result = await listActivity({ actorPubkey: pubkey, limit });
  return result.items;
}

export function activityMeta(row: Row): Record<string, unknown> {
  return jsonOr<Record<string, unknown>>(row.meta_json, {});
}
