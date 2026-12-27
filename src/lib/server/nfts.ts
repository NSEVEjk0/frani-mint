import type { InStatement } from "@libsql/client";
import {
  type AccountPublic,
  type BidPublic,
  type NftCardData,
  type NftDetail,
  type OfferPublic,
  type Paginated,
  type TransferRecord,
  type Trait,
} from "@/lib/shared/types";
import { MAX_EDITION_SIZE } from "@/lib/shared/constants";
import { canonicalJson } from "@/lib/shared/canonical";
import {
  deriveGenerativeTraits,
  generativeMediaHash,
  artSpec,
  normalizeArtSeed,
} from "@/lib/shared/generative";
import { buildMintMessage } from "@/lib/shared/messages";
import { fromBaseUnits, minimumNextBid, toBaseUnits } from "@/lib/shared/money";
import {
  dbBatch,
  dbOne,
  dbQuery,
  dbRun,
  jsonOr,
  newId,
  nowIso,
  num,
  optStr,
  str,
} from "@/lib/server/db";
import { badRequest, conflict, forbidden, notFound } from "@/lib/server/errors";
import { activityStatement } from "@/lib/server/activity";
import { getActivityForNft } from "@/lib/server/activity";
import { getAccountByPubkey, getAccountLites } from "@/lib/server/accounts";
import { ensureCollection, getCollectionById } from "@/lib/server/collections";
import { requireMedia } from "@/lib/server/media";
import { sha256Hex, signRegistryPayload, transferRegistryPayload, verifyWalletSignature } from "@/lib/server/signing";
import { notifyFollowers } from "@/lib/server/notifications";

type Row = Record<string, unknown>;

const LISTING_COLUMNS = `
  l.id AS l_id,
  l.seller_pubkey AS l_seller_pubkey,
  l.seller_address AS l_seller_address,
  l.sale_type AS l_sale_type,
  l.price AS l_price,
  l.reserve_price AS l_reserve_price,
  l.buyout_price AS l_buyout_price,
  l.min_increment AS l_min_increment,
  l.status AS l_status,
  l.listed_at AS l_listed_at,
  l.expires_at AS l_expires_at,
  l.ended_at AS l_ended_at,
  l.buyer_pubkey AS l_buyer_pubkey,
  l.buyer_address AS l_buyer_address,
  l.sold_at AS l_sold_at,
  l.sold_price AS l_sold_price,
  l.highest_bid_id AS l_highest_bid_id,
  l.highest_bid_price AS l_highest_bid_price,
  l.highest_bidder_pubkey AS l_highest_bidder_pubkey,
  l.bid_count AS l_bid_count,
  l.reserve_met AS l_reserve_met,
  l.royalty_bps AS l_royalty_bps,
  l.source AS l_source,
  l.order_id AS l_order_id,
  o.price AS l_order_price
`;

function selectFor(includeReserved: boolean): string {
  const statuses = includeReserved ? "('active', 'pending_payment')" : "('active')";
  return `
    SELECT
      n.*,
      c.slug AS collection_slug,
      c.name AS collection_name,
      c.verified AS collection_verified,
      cr.handle AS creator_handle,
      cr.display_name AS creator_name,
      cr.avatar_url AS creator_avatar_url,
      cr.verified AS creator_verified,
      ow.handle AS owner_handle,
      ow.display_name AS owner_name,
      ow.avatar_url AS owner_avatar_url,
      ow.verified AS owner_verified,
      ${LISTING_COLUMNS}
    FROM fm_nfts n
    JOIN fm_collections c ON c.id = n.collection_id
    JOIN fm_accounts cr ON cr.chain_pubkey = n.creator_pubkey
    JOIN fm_accounts ow ON ow.chain_pubkey = n.owner_pubkey
    LEFT JOIN fm_listings l ON l.nft_id = n.id AND l.status IN ${statuses}
    LEFT JOIN fm_orders o ON o.id = l.order_id
  `;
}

function rowToCard(row: Row): NftCardData {
  const listing = row.l_id
    ? {
        id: str(row, "l_id"),
        nftId: str(row, "id"),
        sellerPubkey: str(row, "l_seller_pubkey", str(row, "owner_pubkey")),
        sellerAddress: str(row, "l_seller_address", str(row, "owner_address")),
        sellerHandle: str(row, "owner_handle"),
        sellerName: str(row, "owner_name"),
        sellerVerified: num(row, "owner_verified") === 1,
        saleType: str(row, "l_sale_type") as "fixed" | "auction",
        price: str(row, "l_price"),
        hasReserve: Boolean(optStr(row, "l_reserve_price")),
        buyoutPrice: optStr(row, "l_buyout_price"),
        minIncrement: optStr(row, "l_min_increment"),
        minNextBid:
          str(row, "l_sale_type") === "auction"
            ? minimumNextBid({
                startPrice: str(row, "l_price"),
                highestBid: optStr(row, "l_highest_bid_price"),
                minIncrement: optStr(row, "l_min_increment"),
              })
            : null,
        status: str(row, "l_status") as NftCardData["listing"] extends infer L
          ? L extends { status: infer S }
            ? S
            : never
          : never,
        listedAt: str(row, "l_listed_at"),
        expiresAt: optStr(row, "l_expires_at"),
        endedAt: optStr(row, "l_ended_at"),
        buyerPubkey: optStr(row, "l_buyer_pubkey"),
        buyerAddress: optStr(row, "l_buyer_address"),
        soldAt: optStr(row, "l_sold_at"),
        soldPrice: optStr(row, "l_sold_price"),
        highestBidId: optStr(row, "l_highest_bid_id"),
        highestBidPrice: optStr(row, "l_highest_bid_price"),
        highestBidderPubkey: optStr(row, "l_highest_bidder_pubkey"),
        bidCount: num(row, "l_bid_count"),
        reserveMet: num(row, "l_reserve_met") === 1,
        royaltyBps: num(row, "l_royalty_bps"),
        source: str(row, "l_source", "listing"),
        orderId: optStr(row, "l_order_id"),
        orderPrice: optStr(row, "l_order_price"),
      }
    : null;

  const traits = jsonOr<Trait[]>(row.traits_json, []);
  return {
    id: str(row, "id"),
    tokenId: str(row, "token_id"),
    name: str(row, "name"),
    description: str(row, "description"),
    collectionId: str(row, "collection_id"),
    collectionSlug: str(row, "collection_slug"),
    collectionName: str(row, "collection_name"),
    collectionVerified: num(row, "collection_verified") === 1,
    creatorPubkey: str(row, "creator_pubkey"),
    creatorAddress: str(row, "creator_address"),
    creatorHandle: str(row, "creator_handle"),
    creatorName: str(row, "creator_name"),
    creatorAvatarUrl: optStr(row, "creator_avatar_url"),
    creatorVerified: num(row, "creator_verified") === 1,
    ownerPubkey: str(row, "owner_pubkey"),
    ownerAddress: str(row, "owner_address"),
    ownerHandle: str(row, "owner_handle"),
    ownerName: str(row, "owner_name"),
    ownerAvatarUrl: optStr(row, "owner_avatar_url"),
    ownerVerified: num(row, "owner_verified") === 1,
    mediaType: str(row, "media_type") as NftCardData["mediaType"],
    imageUrl: optStr(row, "image_url"),
    animationUrl: optStr(row, "animation_url"),
    artSeed: row.art_seed == null ? null : num(row, "art_seed"),
    artStyle: optStr(row, "art_style"),
    artPalette: optStr(row, "art_palette"),
    mediaHash: str(row, "media_hash"),
    metadataHash: str(row, "metadata_hash"),
    editionNumber: num(row, "edition_number", 1),
    editionSize: num(row, "edition_size", 1),
    royaltyBps: num(row, "royalty_bps", 500),
    traits,
    mintedAt: str(row, "minted_at"),
    status: str(row, "status", "active"),
    featured: num(row, "featured") === 1,
    lastSalePrice: optStr(row, "last_sale_price"),
    lastSaleAt: optStr(row, "last_sale_at"),
    listing,
    offersCount: 0,
    highestOffer: null,
    favoriteCount: 0,
    isFavorite: false,
  };
}

async function attachCardMeta(cards: NftCardData[], viewerPubkey?: string | null): Promise<NftCardData[]> {
  if (cards.length === 0) return cards;
  const ids = cards.map((c) => c.id);
  const placeholders = ids.map(() => "?").join(",");
  const now = nowIso();
  const [traitRows, offerRows, favoriteRows, myFavoriteRows] = await Promise.all([
    dbQuery<Row>(
      `SELECT nft_id, trait_type, value FROM fm_nft_traits WHERE nft_id IN (${placeholders}) ORDER BY trait_type ASC`,
      ids
    ),
    dbQuery<Row>(
      `SELECT nft_id, price, bidder_pubkey, expires_at FROM fm_offers WHERE nft_id IN (${placeholders}) AND status = 'pending' AND expires_at > ?`,
      [...ids, now]
    ),
    dbQuery<Row>(
      `SELECT nft_id, COUNT(*) AS n FROM fm_favorites WHERE nft_id IN (${placeholders}) GROUP BY nft_id`,
      ids
    ),
    viewerPubkey
      ? dbQuery<Row>(
          `SELECT nft_id FROM fm_favorites WHERE account_pubkey = ? AND nft_id IN (${placeholders})`,
          [viewerPubkey.toLowerCase(), ...ids]
        )
      : Promise.resolve([] as Row[]),
  ]);

  const traitMap = new Map<string, Trait[]>();
  for (const row of traitRows) {
    const key = str(row, "nft_id");
    const list = traitMap.get(key) ?? [];
    list.push({ traitType: str(row, "trait_type"), value: str(row, "value") });
    traitMap.set(key, list);
  }
  const offerCount = new Map<string, number>();
  const highestOffer = new Map<string, bigint>();
  for (const row of offerRows) {
    const key = str(row, "nft_id");
    offerCount.set(key, (offerCount.get(key) ?? 0) + 1);
    try {
      const base = toBaseUnits(str(row, "price"));
      if (!highestOffer.has(key) || base > highestOffer.get(key)!) highestOffer.set(key, base);
    } catch {
      /* skip malformed offer */
    }
  }
  const favCount = new Map<string, number>();
  for (const row of favoriteRows) favCount.set(str(row, "nft_id"), num(row, "n"));
  const mine = new Set(myFavoriteRows.map((r) => str(r, "nft_id")));

  return cards.map((card) => ({
    ...card,
    traits: traitMap.get(card.id) ?? card.traits,
    offersCount: offerCount.get(card.id) ?? 0,
    highestOffer: highestOffer.has(card.id) ? fromBaseUnits(highestOffer.get(card.id)!) : null,
    favoriteCount: favCount.get(card.id) ?? 0,
    isFavorite: mine.has(card.id),
  }));
}

export async function fetchCardsByIds(
  ids: string[],
  viewerPubkey?: string | null,
  includeReserved = false
): Promise<NftCardData[]> {
  if (ids.length === 0) return [];
  const unique = [...new Set(ids)];
  const placeholders = unique.map(() => "?").join(",");
  const rows = await dbQuery<Row>(
    `${selectFor(includeReserved)} WHERE n.id IN (${placeholders})`,
    unique
  );
  const cards = await attachCardMeta(rows.map(rowToCard), viewerPubkey);
  const byId = new Map(cards.map((c) => [c.id, c]));
  return ids.map((id) => byId.get(id)).filter((c): c is NftCardData => Boolean(c));
}

export async function getNftCard(
  id: string,
  viewerPubkey?: string | null,
  includeReserved = true
): Promise<NftCardData | null> {
  const cards = await fetchCardsByIds([id], viewerPubkey, includeReserved);
  return cards[0] ?? null;
}

export interface NftListFilters {
  q?: string;
  collectionId?: string;
  collectionSlug?: string;
  creatorPubkey?: string;
  ownerPubkey?: string;
  sellerPubkey?: string;
  sale?: "fixed" | "auction";
  listed?: boolean;
  unlisted?: boolean;
  sold?: boolean;
  mediaType?: string;
  minPrice?: string;
  maxPrice?: string;
  traits?: Array<{ traitType: string; values: string[] }>;
  featured?: boolean;
  ids?: string[];
  sort?: "newest" | "oldest" | "price_asc" | "price_desc" | "ending_soon" | "recently_sold" | "featured";
  limit?: number;
  offset?: number;
  includeReserved?: boolean;
  viewerPubkey?: string | null;
  status?: string;
}

export async function listNftCards(filters: NftListFilters = {}): Promise<Paginated<NftCardData>> {
  const includeReserved = filters.includeReserved ?? false;
  const base = selectFor(includeReserved);
  const where: string[] = ["1=1"];
  const args: Array<string | number> = [];

  if (filters.status) {
    where.push("n.status = ?");
    args.push(filters.status);
  } else {
    where.push("n.status = 'active'");
  }
  if (filters.collectionId) {
    where.push("n.collection_id = ?");
    args.push(filters.collectionId);
  }
  if (filters.collectionSlug) {
    where.push("c.slug = ?");
    args.push(filters.collectionSlug);
  }
  if (filters.creatorPubkey) {
    where.push("n.creator_pubkey = ?");
    args.push(filters.creatorPubkey.toLowerCase());
  }
  if (filters.ownerPubkey) {
    where.push("n.owner_pubkey = ?");
    args.push(filters.ownerPubkey.toLowerCase());
  }
  if (filters.sellerPubkey) {
    where.push("l.seller_pubkey = ?");
    args.push(filters.sellerPubkey.toLowerCase());
  }
  if (filters.sale) {
    where.push("l.sale_type = ?");
    args.push(filters.sale);
  }
  if (filters.ids && filters.ids.length > 0) {
    const ids = filters.ids.slice(0, 100);
    where.push(`n.id IN (${ids.map(() => "?").join(",")})`);
    args.push(...ids);
  }
  if (filters.listed) where.push("l.id IS NOT NULL");
  if (filters.unlisted) where.push("l.id IS NULL");
  if (filters.sold) where.push("n.last_sale_at IS NOT NULL");
  if (filters.mediaType) {
    where.push("n.media_type = ?");
    args.push(filters.mediaType);
  }
  if (filters.featured) where.push("n.featured = 1");
  if (filters.minPrice) {
    where.push("l.id IS NOT NULL AND CAST(l.price AS REAL) >= ?");
    args.push(Number(filters.minPrice));
  }
  if (filters.maxPrice) {
    where.push("l.id IS NOT NULL AND CAST(l.price AS REAL) <= ?");
    args.push(Number(filters.maxPrice));
  }
  if (filters.q?.trim()) {
    const term = `%${filters.q.trim()}%`;
    where.push(
      "(n.name LIKE ? OR n.description LIKE ? OR c.name LIKE ? OR cr.handle LIKE ? OR cr.display_name LIKE ? OR ow.handle LIKE ? OR ow.display_name LIKE ?)"
    );
    args.push(term, term, term, term, term, term, term);
  }
  for (const trait of filters.traits ?? []) {
    if (!trait.values.length) continue;
    where.push(
      `EXISTS (SELECT 1 FROM fm_nft_traits t WHERE t.nft_id = n.id AND t.trait_type = ? AND t.value IN (${trait.values
        .map(() => "?")
        .join(",")}))`
    );
    args.push(trait.traitType, ...trait.values);
  }

  const whereSql = where.join(" AND ");
  let orderBy = "n.created_at DESC";
  switch (filters.sort) {
    case "oldest":
      orderBy = "n.created_at ASC";
      break;
    case "price_asc":
      orderBy = "l.id IS NULL ASC, CAST(l.price AS REAL) ASC, n.created_at DESC";
      break;
    case "price_desc":
      orderBy = "l.id IS NULL ASC, CAST(l.price AS REAL) DESC, n.created_at DESC";
      break;
    case "ending_soon":
      orderBy = "l.expires_at IS NULL ASC, l.expires_at ASC, n.created_at DESC";
      break;
    case "recently_sold":
      orderBy = "n.last_sale_at DESC, n.created_at DESC";
      break;
    case "featured":
      orderBy = "n.featured DESC, n.created_at DESC";
      break;
    default:
      orderBy = "n.created_at DESC";
  }

  const limit = Math.min(100, Math.max(1, filters.limit ?? 24));
  const offset = Math.max(0, filters.offset ?? 0);
  const [rows, countRow] = await Promise.all([
    dbQuery<Row>(`${base} WHERE ${whereSql} ORDER BY ${orderBy} LIMIT ? OFFSET ?`, [
      ...args,
      limit,
      offset,
    ]),
    dbOne<Row>(
      `SELECT COUNT(*) AS n FROM fm_nfts n
       JOIN fm_collections c ON c.id = n.collection_id
       JOIN fm_accounts cr ON cr.chain_pubkey = n.creator_pubkey
       JOIN fm_accounts ow ON ow.chain_pubkey = n.owner_pubkey
       LEFT JOIN fm_listings l ON l.nft_id = n.id AND l.status IN ${includeReserved ? "('active', 'pending_payment')" : "('active')"}
       WHERE ${whereSql}`,
      args
    ),
  ]);
  const cards = await attachCardMeta(rows.map(rowToCard), filters.viewerPubkey);
  const total = countRow ? num(countRow, "n") : 0;
  return { items: cards, total, limit, offset, hasMore: offset + cards.length < total };
}

export async function getNftDetail(
  id: string,
  viewerPubkey?: string | null
): Promise<NftDetail | null> {
  const card = await getNftCard(id, viewerPubkey, true);
  if (!card) return null;
  const [collection, creatorAccount, ownerAccount, listingRows, transferRows, activity, offerRows] =
    await Promise.all([
      getCollectionById(card.collectionId),
      getAccountByPubkey(card.creatorPubkey),
      getAccountByPubkey(card.ownerPubkey),
      dbQuery<Row>(`SELECT * FROM fm_listings WHERE nft_id = ? ORDER BY created_at DESC`, [id]),
      dbQuery<Row>(
        `SELECT t.*, fa.handle AS from_handle, ta.handle AS to_handle
         FROM fm_transfers t
         LEFT JOIN fm_accounts fa ON fa.chain_pubkey = t.from_pubkey
         LEFT JOIN fm_accounts ta ON ta.chain_pubkey = t.to_pubkey
         WHERE t.nft_id = ? ORDER BY t.created_at ASC`,
        [id]
      ),
      getActivityForNft(id, 40),
      dbQuery<Row>(
        `SELECT o.*, a.handle AS bidder_handle, a.display_name AS bidder_name, a.avatar_url AS bidder_avatar_url
         FROM fm_offers o
         LEFT JOIN fm_accounts a ON a.chain_pubkey = o.bidder_pubkey
         WHERE o.nft_id = ? AND o.status IN ('pending', 'accepted')
         ORDER BY o.created_at DESC LIMIT 30`,
        [id]
      ),
    ]);
  if (!collection) return null;

  const listingForBids =
    listingRows.find((r) => str(r, "status") === "active") ??
    listingRows.find((r) => str(r, "status") === "pending_payment") ??
    listingRows[0] ??
    null;
  const bidRows = listingForBids
    ? await dbQuery<Row>(
        `SELECT b.*, a.handle AS bidder_handle, a.display_name AS bidder_name, a.avatar_url AS bidder_avatar_url
         FROM fm_bids b LEFT JOIN fm_accounts a ON a.chain_pubkey = b.bidder_pubkey
         WHERE b.listing_id = ? ORDER BY b.created_at DESC LIMIT 40`,
        [str(listingForBids, "id")]
      )
    : [];

  const bids: BidPublic[] = bidRows.map((row) => ({
    id: str(row, "id"),
    listingId: str(row, "listing_id"),
    bidderPubkey: str(row, "bidder_pubkey"),
    bidderAddress: str(row, "bidder_address"),
    bidderHandle: optStr(row, "bidder_handle") ?? undefined,
    bidderName: optStr(row, "bidder_name") ?? undefined,
    bidderAvatarUrl: optStr(row, "bidder_avatar_url"),
    amount: str(row, "amount"),
    createdAt: str(row, "created_at"),
  }));

  const offers: OfferPublic[] = offerRows.map((row) => ({
    id: str(row, "id"),
    nftId: str(row, "nft_id"),
    listingId: optStr(row, "listing_id"),
    bidderPubkey: str(row, "bidder_pubkey"),
    bidderAddress: str(row, "bidder_address"),
    bidderHandle: optStr(row, "bidder_handle") ?? undefined,
    bidderName: optStr(row, "bidder_name") ?? undefined,
    bidderAvatarUrl: optStr(row, "bidder_avatar_url"),
    price: str(row, "price"),
    message: str(row, "message"),
    status: str(row, "status") as OfferPublic["status"],
    expiresAt: str(row, "expires_at"),
    acceptSignature: optStr(row, "accept_signature"),
    orderId: optStr(row, "order_id"),
    createdAt: str(row, "created_at"),
    updatedAt: str(row, "updated_at"),
  }));

  const listingHistory = await buildListingHistory(listingRows);
  const transfers: TransferRecord[] = transferRows.map((row) => ({
    id: str(row, "id"),
    nftId: str(row, "nft_id"),
    fromPubkey: optStr(row, "from_pubkey"),
    fromAddress: optStr(row, "from_address"),
    fromHandle: optStr(row, "from_handle"),
    toPubkey: str(row, "to_pubkey"),
    toAddress: str(row, "to_address"),
    toHandle: optStr(row, "to_handle"),
    price: optStr(row, "price"),
    orderId: optStr(row, "order_id"),
    txRef: str(row, "tx_ref"),
    createdAt: str(row, "created_at"),
  }));

  const relatedRaw = await listNftCards({
    collectionId: card.collectionId,
    limit: 5,
    viewerPubkey,
  });
  const related = relatedRaw.items.filter((item) => item.id !== card.id).slice(0, 4);

  return {
    ...card,
    collection,
    creator: {
      chainPubkey: card.creatorPubkey,
      directAddress: card.creatorAddress,
      handle: card.creatorHandle,
      displayName: card.creatorName,
      avatarUrl: card.creatorAvatarUrl,
      verified: card.creatorVerified,
      bio: creatorAccount?.bio ?? "",
    },
    owner: {
      chainPubkey: card.ownerPubkey,
      directAddress: card.ownerAddress,
      handle: card.ownerHandle,
      displayName: card.ownerName,
      avatarUrl: card.ownerAvatarUrl,
      verified: card.ownerVerified,
      bio: ownerAccount?.bio ?? "",
    },
    bids,
    offers,
    listingHistory,
    activity,
    transfers,
    related,
    certificateAvailable: true,
  };
}

async function buildListingHistory(rows: Row[]): Promise<NftDetail["listingHistory"]> {
  if (rows.length === 0) return [];
  const sellerLites = await getAccountLites(rows.map((r) => str(r, "seller_pubkey")));
  return rows.map((row) => {
    const seller = sellerLites.get(str(row, "seller_pubkey"));
    const saleType = str(row, "sale_type") as "fixed" | "auction";
    return {
      id: str(row, "id"),
      nftId: str(row, "nft_id"),
      sellerPubkey: str(row, "seller_pubkey"),
      sellerAddress: str(row, "seller_address"),
      sellerHandle: seller?.handle,
      sellerName: seller?.displayName,
      sellerVerified: seller?.verified,
      saleType,
      price: str(row, "price"),
      hasReserve: Boolean(optStr(row, "reserve_price")),
      buyoutPrice: optStr(row, "buyout_price"),
      minIncrement: optStr(row, "min_increment"),
      minNextBid:
        saleType === "auction"
          ? minimumNextBid({
              startPrice: str(row, "price"),
              highestBid: optStr(row, "highest_bid_price"),
              minIncrement: optStr(row, "min_increment"),
            })
          : null,
      status: str(row, "status") as NonNullable<NftCardData["listing"]>["status"],
      listedAt: str(row, "listed_at"),
      expiresAt: optStr(row, "expires_at"),
      endedAt: optStr(row, "ended_at"),
      buyerPubkey: optStr(row, "buyer_pubkey"),
      buyerAddress: optStr(row, "buyer_address"),
      soldAt: optStr(row, "sold_at"),
      soldPrice: optStr(row, "sold_price"),
      highestBidId: optStr(row, "highest_bid_id"),
      highestBidPrice: optStr(row, "highest_bid_price"),
      highestBidderPubkey: optStr(row, "highest_bidder_pubkey"),
      bidCount: num(row, "bid_count"),
      reserveMet: num(row, "reserve_met") === 1,
      royaltyBps: num(row, "royalty_bps"),
      source: str(row, "source", "listing"),
      orderId: optStr(row, "order_id"),
    };
  });
}

export async function getNftRow(id: string): Promise<Row | null> {
  return dbOne<Row>(`SELECT * FROM fm_nfts WHERE id = ?`, [id]);
}

export async function getNftOwnership(id: string) {
  const row = await getNftRow(id);
  if (!row) return null;
  return {
    id: str(row, "id"),
    name: str(row, "name"),
    collectionId: str(row, "collection_id"),
    creatorPubkey: str(row, "creator_pubkey"),
    creatorAddress: str(row, "creator_address"),
    ownerPubkey: str(row, "owner_pubkey"),
    ownerAddress: str(row, "owner_address"),
    royaltyBps: num(row, "royalty_bps", 500),
    status: str(row, "status"),
  };
}

/* ------------------------------ minting ------------------------------ */

export interface MintPrepareInput {
  collectionId: string;
  name: string;
  description?: string;
  editionSize: number;
  mediaType: "image" | "ai" | "generative" | "video" | "audio";
  mediaId?: string | null;
  animationUrl?: string | null;
  posterMediaId?: string | null;
  artSeed?: number | null;
  artStyle?: string | null;
  artPalette?: string | null;
  traits?: Trait[];
  royaltyBps?: number;
}

interface MintDraftPayload {
  collectionId: string;
  collectionSlug: string;
  collectionName: string;
  name: string;
  description: string;
  editionSize: number;
  mediaType: MintPrepareInput["mediaType"];
  imageUrl: string | null;
  animationUrl: string | null;
  artSeed: number | null;
  artStyle: string | null;
  artPalette: string | null;
  mediaHash: string;
  masterMetadata: Record<string, unknown>;
  masterMetadataHash: string;
  metadataHash: string;
  royaltyBps: number;
  traits: Trait[];
}

export async function prepareMintDraft(account: AccountPublic, input: MintPrepareInput) {
  const collection = await ensureCollection(input.collectionId);
  if (collection.creatorPubkey !== account.chainPubkey) {
    throw forbidden("You can only mint into a collection you created.");
  }
  if (input.editionSize < 1 || input.editionSize > MAX_EDITION_SIZE) {
    throw badRequest(`Editions can contain between 1 and ${MAX_EDITION_SIZE} copies.`);
  }

  let imageUrl: string | null = null;
  let animationUrl: string | null = null;
  let artSeed: number | null = null;
  let artStyle: string | null = null;
  let artPalette: string | null = null;
  let masterMediaHash = "";

  if (input.mediaType === "image" || input.mediaType === "ai") {
    if (!input.mediaId) throw badRequest("Upload an image for this work.");
    const media = await requireMedia(input.mediaId);
    imageUrl = media.url;
    masterMediaHash = media.id;
  } else if (input.mediaType === "generative") {
    const spec = artSpec({ seed: input.artSeed ?? null, style: input.artStyle, palette: input.artPalette });
    artSeed = spec.seed;
    artStyle = spec.style;
    artPalette = spec.palette;
    masterMediaHash = generativeMediaHash(spec.style, spec.palette, spec.seed);
  } else {
    if (!input.animationUrl) throw badRequest("Enter a direct link to the media file.");
    animationUrl = input.animationUrl;
    masterMediaHash = sha256Hex(`external:${animationUrl}`);
    if (input.posterMediaId) {
      const poster = await requireMedia(input.posterMediaId);
      imageUrl = poster.url;
    }
  }

  const customTraits = (input.traits ?? []).map((t) => ({ traitType: t.traitType.trim(), value: t.value.trim() }));
  const royaltyBps = Math.max(0, Math.min(1500, Math.floor(input.royaltyBps ?? collection.royaltyBps)));
  const masterMetadata: Record<string, unknown> = {
    standard: "franimint-metadata/1",
    name: input.name.trim(),
    description: (input.description ?? "").trim(),
    collectionId: collection.id,
    collectionName: collection.name,
    creator: { chainPubkey: account.chainPubkey, directAddress: account.directAddress, handle: account.handle },
    editionSize: input.editionSize,
    mediaType: input.mediaType,
    imageUrl,
    animationUrl,
    art: input.mediaType === "generative" ? { seed: artSeed, style: artStyle, palette: artPalette } : null,
    mediaHash: masterMediaHash,
    royaltyBps,
    traits: customTraits,
  };
  const masterMetadataHash = sha256Hex(canonicalJson(masterMetadata));
  const createdAt = nowIso();
  const draftId = newId("drf");
  const message = buildMintMessage({
    draftId,
    creatorPubkey: account.chainPubkey,
    collectionId: collection.id,
    name: masterMetadata.name as string,
    editionSize: input.editionSize,
    mediaHash: masterMediaHash,
    metadataHash: masterMetadataHash,
    createdAt,
  });
  const payload: MintDraftPayload = {
    collectionId: collection.id,
    collectionSlug: collection.slug,
    collectionName: collection.name,
    name: input.name.trim(),
    description: (input.description ?? "").trim(),
    editionSize: input.editionSize,
    mediaType: input.mediaType,
    imageUrl,
    animationUrl,
    artSeed,
    artStyle,
    artPalette,
    mediaHash: masterMediaHash,
    masterMetadata,
    masterMetadataHash,
    metadataHash: masterMetadataHash,
    royaltyBps,
    traits: customTraits,
  };
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  await dbRun(`DELETE FROM fm_mint_drafts WHERE expires_at < ?`, [nowIso()]);
  await dbRun(
    `INSERT INTO fm_mint_drafts
     (id, chain_pubkey, direct_address, collection_id, payload_json, manifest_json, message, media_hash, metadata_hash, expires_at, consumed_at, result_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?)`,
    [
      draftId,
      account.chainPubkey,
      account.directAddress,
      collection.id,
      JSON.stringify(payload),
      message,
      message,
      masterMediaHash,
      masterMetadataHash,
      expiresAt,
      createdAt,
    ]
  );
  return {
    draftId,
    message,
    expiresAt,
    mediaHash: masterMediaHash,
    metadataHash: masterMetadataHash,
    collection: { id: collection.id, slug: collection.slug, name: collection.name },
  };
}

function mergeTraits(custom: Trait[], auto: Trait[]): Trait[] {
  const seen = new Set(custom.map((t) => t.traitType.toLowerCase()));
  const merged = [...custom];
  for (const trait of auto) {
    if (!seen.has(trait.traitType.toLowerCase())) {
      seen.add(trait.traitType.toLowerCase());
      merged.push(trait);
    }
  }
  return merged;
}

export async function createNftsFromDraft(
  account: AccountPublic,
  draftId: string,
  signature: string
): Promise<{ nfts: NftCardData[]; collectionSlug: string; draftId: string }> {
  const draft = await dbOne<Row>(`SELECT * FROM fm_mint_drafts WHERE id = ?`, [draftId]);
  if (!draft) throw notFound("That mint request");
  if (str(draft, "chain_pubkey") !== account.chainPubkey) {
    throw forbidden("This mint request belongs to a different wallet.");
  }
  if (str(draft, "consumed_at")) {
    const result = jsonOr<{ nftIds?: string[]; collectionSlug?: string }>(draft.result_json, {});
    const cards = await fetchCardsByIds(result.nftIds ?? [], account.chainPubkey, true);
    return { nfts: cards, collectionSlug: result.collectionSlug ?? "", draftId };
  }
  if (str(draft, "expires_at") < nowIso()) {
    throw badRequest("This mint request expired. Review your work and prepare it again.", "MINT_DRAFT_EXPIRED");
  }
  if (!verifyWalletSignature(str(draft, "message"), signature, account.chainPubkey)) {
    throw badRequest("The creator signature did not match this mint request.", "INVALID_SIGNATURE");
  }

  const payload = jsonOr<MintDraftPayload>(draft.payload_json, null as unknown as MintDraftPayload);
  if (!payload) throw badRequest("The mint request data could not be read.");
  const collection = await ensureCollection(payload.collectionId);
  const mintedAt = str(draft, "created_at");
  const baseSeed = normalizeArtSeed(payload.artSeed ?? 1);
  const now = nowIso();

  const statements: InStatement[] = [];
  const nftIds: string[] = [];

  for (let i = 0; i < payload.editionSize; i++) {
    const editionNumber = i + 1;
    const id = `nft_${sha256Hex(`${draftId}:${editionNumber}`).slice(0, 16)}`;
    const tokenId = `fm1_${sha256Hex(`token:${draftId}:${editionNumber}`).slice(0, 24)}`;
    const seed =
      payload.mediaType === "generative" ? normalizeArtSeed(baseSeed + i * 7919) : null;
    const tokenName =
      payload.editionSize > 1 ? `${payload.name} #${editionNumber}` : payload.name;
    const autoTraits: Trait[] = [];
    if (payload.mediaType === "generative" && payload.artStyle && payload.artPalette && seed) {
      autoTraits.push(...deriveGenerativeTraits(payload.artStyle, payload.artPalette, seed, 0));
    }
    if (payload.editionSize > 1) {
      autoTraits.push({ traitType: "Edition", value: `${editionNumber} of ${payload.editionSize}` });
    }
    const traits = mergeTraits(payload.traits, autoTraits);
    const mediaHash =
      payload.mediaType === "generative" && payload.artStyle && payload.artPalette && seed
        ? generativeMediaHash(payload.artStyle, payload.artPalette, seed)
        : payload.mediaHash;
    const tokenMetadata: Record<string, unknown> = {
      ...payload.masterMetadata,
      name: tokenName,
      editionNumber,
      editionSize: payload.editionSize,
      art:
        payload.mediaType === "generative"
          ? { seed, style: payload.artStyle, palette: payload.artPalette }
          : payload.masterMetadata.art,
      mediaHash,
      traits,
      masterMetadataHash: payload.masterMetadataHash,
      masterMediaHash: payload.mediaHash,
    };
    const metadataHash = sha256Hex(canonicalJson(tokenMetadata));
    const txRef = sha256Hex(`mint:${draftId}:${tokenId}:${mintedAt}`);
    const transferId = `trf_${sha256Hex(`mint-transfer:${draftId}:${editionNumber}`).slice(0, 16)}`;
    const registrySignature = signRegistryPayload(
      transferRegistryPayload({
        nftId: id,
        from: null,
        to: account.chainPubkey,
        price: null,
        txRef,
        at: mintedAt,
      })
    );

    statements.push({
      sql: `INSERT INTO fm_nfts
        (id, token_id, collection_id, creator_pubkey, creator_address, owner_pubkey, owner_address,
         name, description, edition_number, edition_size, media_type, image_url, animation_url,
         art_seed, art_style, art_palette, media_hash, metadata_hash, metadata_json, royalty_bps, traits_json,
         minted_at, mint_signature, mint_manifest_json, status, last_sale_price, last_sale_at,
         featured, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', NULL, NULL, 0, ?, ?)`,
      args: [
        id,
        tokenId,
        payload.collectionId,
        account.chainPubkey,
        account.directAddress,
        account.chainPubkey,
        account.directAddress,
        tokenName,
        payload.description,
        editionNumber,
        payload.editionSize,
        payload.mediaType,
        payload.imageUrl,
        payload.animationUrl,
        seed,
        payload.artStyle,
        payload.artPalette,
        mediaHash,
        metadataHash,
        JSON.stringify(tokenMetadata),
        payload.royaltyBps,
        JSON.stringify(traits),
        mintedAt,
        signature,
        str(draft, "manifest_json"),
        mintedAt,
        now,
      ],
    });
    for (const trait of traits) {
      statements.push({
        sql: `INSERT OR REPLACE INTO fm_nft_traits (nft_id, trait_type, value) VALUES (?, ?, ?)`,
        args: [id, trait.traitType, trait.value],
      });
    }
    statements.push({
      sql: `INSERT INTO fm_transfers
        (id, nft_id, from_pubkey, from_address, to_pubkey, to_address, price, order_id,
         authorization_signature, payment_signature, registry_signature, tx_ref, created_at)
        VALUES (?, ?, NULL, NULL, ?, ?, NULL, NULL, ?, NULL, ?, ?, ?)`,
      args: [
        transferId,
        id,
        account.chainPubkey,
        account.directAddress,
        signature,
        registrySignature,
        txRef,
        mintedAt,
      ],
    });
    const act = activityStatement(
      {
        type: "mint",
        actorPubkey: account.chainPubkey,
        actorAddress: account.directAddress,
        actorHandle: account.handle,
        nftId: id,
        collectionId: payload.collectionId,
        title: `Minted ${tokenName}`,
        detail: `${account.displayName} created ${tokenName} for ${collection.name}.`,
        meta: { tokenId, editionNumber, editionSize: payload.editionSize },
      },
      `act_${sha256Hex(`mint-activity:${draftId}:${editionNumber}`).slice(0, 16)}`,
      mintedAt
    );
    statements.push({ sql: act.sql, args: act.args });
    nftIds.push(id);
  }

  const result = { nftIds, collectionSlug: collection.slug };
  statements.push({
    sql: `UPDATE fm_mint_drafts SET consumed_at = ?, result_json = ? WHERE id = ? AND consumed_at IS NULL`,
    args: [now, JSON.stringify(result), draftId],
  });

  try {
    await dbBatch(statements);
  } catch (error) {
    const refreshed = await dbOne<Row>(`SELECT consumed_at, result_json FROM fm_mint_drafts WHERE id = ?`, [draftId]);
    if (refreshed && str(refreshed, "consumed_at")) {
      const stored = jsonOr<{ nftIds?: string[]; collectionSlug?: string }>(refreshed.result_json, {});
      const cards = await fetchCardsByIds(stored.nftIds ?? [], account.chainPubkey, true);
      return { nfts: cards, collectionSlug: stored.collectionSlug ?? collection.slug, draftId };
    }
    throw error;
  }

  const cards = await fetchCardsByIds(nftIds, account.chainPubkey, true);
  if (cards[0]) {
    await notifyFollowers(account.chainPubkey, {
      type: "follow_release",
      title: "New work from a studio you follow",
      body:
        nftIds.length > 1
          ? `${account.displayName} published ${nftIds.length} new works in ${collection.name}. Open the collection to see them first.`
          : `${account.displayName} minted ${cards[0].name} in ${collection.name}.`,
      href: nftIds.length > 1 ? `/collections/${collection.slug}` : `/asset/${cards[0].id}`,
    });
  }
  return { nfts: cards, collectionSlug: collection.slug, draftId };
}

export async function toggleFavorite(accountPubkey: string, nftId: string): Promise<{ favorited: boolean; count: number }> {
  const nft = await getNftRow(nftId);
  if (!nft) throw notFound("That work");
  const existing = await dbOne<Row>(
    `SELECT 1 AS present FROM fm_favorites WHERE account_pubkey = ? AND nft_id = ?`,
    [accountPubkey, nftId]
  );
  if (existing) {
    await dbRun(`DELETE FROM fm_favorites WHERE account_pubkey = ? AND nft_id = ?`, [accountPubkey, nftId]);
  } else {
    await dbRun(
      `INSERT INTO fm_favorites (account_pubkey, nft_id, created_at) VALUES (?, ?, ?)`,
      [accountPubkey, nftId, nowIso()]
    );
  }
  const countRow = await dbOne<Row>(`SELECT COUNT(*) AS n FROM fm_favorites WHERE nft_id = ?`, [nftId]);
  return { favorited: !existing, count: countRow ? num(countRow, "n") : 0 };
}

export async function listFavoriteNfts(accountPubkey: string): Promise<NftCardData[]> {
  const rows = await dbQuery<Row>(
    `SELECT nft_id FROM fm_favorites WHERE account_pubkey = ? ORDER BY created_at DESC`,
    [accountPubkey]
  );
  const ids = rows.map((r) => str(r, "nft_id"));
  return fetchCardsByIds(ids, accountPubkey, true);
}

export async function featuredOrRecentNfts(limit = 8): Promise<NftCardData[]> {
  const featured = await listNftCards({ featured: true, limit, sort: "featured" });
  if (featured.items.length >= Math.min(4, limit)) return featured.items;
  const recent = await listNftCards({ limit, sort: "newest" });
  const map = new Map<string, NftCardData>();
  for (const item of [...featured.items, ...recent.items]) map.set(item.id, item);
  return [...map.values()].slice(0, limit);
}

export { artSpec, conflict };
