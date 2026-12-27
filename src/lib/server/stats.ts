import type {
  AccountPublic,
  HomeData,
  ListingPublic,
  NftCardData,
  OrderPublic,
  PlatformStats,
  StudioData,
} from "@/lib/shared/types";
import { fromBaseUnits, toBaseUnits } from "@/lib/shared/money";
import { dbOne, dbQuery, jsonOr, num, optStr, str } from "@/lib/server/db";
import { getAccountLites, listTopCreators } from "@/lib/server/accounts";
import {
  featuredOrRecentNfts,
  fetchCardsByIds,
  listFavoriteNfts,
  listNftCards,
} from "@/lib/server/nfts";
import { listCollectionCards } from "@/lib/server/collections";
import { listActivity, getActivityForAccount } from "@/lib/server/activity";
import { listOffersForAccount } from "@/lib/server/offers";
import { listOrdersForAccount } from "@/lib/server/orders";
import { listNotifications } from "@/lib/server/notifications";

type Row = Record<string, unknown>;

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export async function getPlatformStats(): Promise<PlatformStats> {
  const [
    worksRow,
    collectionsRow,
    creatorsRow,
    ownersRow,
    listingsRow,
    auctionsRow,
    salesRow,
    floorRows,
    recentSales,
  ] = await Promise.all([
    dbOne<Row>(`SELECT COUNT(*) AS n FROM fm_nfts WHERE status = 'active'`),
    dbOne<Row>(`SELECT COUNT(*) AS n FROM fm_collections`),
    dbOne<Row>(`SELECT COUNT(DISTINCT creator_pubkey) AS n FROM fm_nfts WHERE status = 'active'`),
    dbOne<Row>(`SELECT COUNT(DISTINCT owner_pubkey) AS n FROM fm_nfts WHERE status = 'active'`),
    dbOne<Row>(`SELECT COUNT(*) AS n FROM fm_listings WHERE status = 'active'`),
    dbOne<Row>(`SELECT COUNT(*) AS n FROM fm_listings WHERE status = 'active' AND sale_type = 'auction'`),
    dbOne<Row>(`SELECT COUNT(*) AS n FROM fm_orders WHERE status = 'completed'`),
    dbQuery<Row>(
      `SELECT price FROM fm_listings WHERE status = 'active' AND sale_type = 'fixed' ORDER BY CAST(price AS REAL) ASC LIMIT 30`
    ),
    dbQuery<Row>(
      `SELECT price, completed_at FROM fm_orders WHERE status = 'completed' AND completed_at IS NOT NULL`
    ),
  ]);

  let floorBase: bigint | null = null;
  for (const row of floorRows) {
    try {
      const base = toBaseUnits(str(row, "price"));
      if (floorBase == null || base < floorBase) floorBase = base;
    } catch {
      /* ignore */
    }
  }

  const now = new Date();
  const dayMs = 86_400_000;
  const todayStart = startOfUtcDay(now).getTime();
  const cutoff7 = todayStart - 6 * dayMs;
  const cutoff30 = todayStart - 29 * dayMs;
  const seriesStart = todayStart - 13 * dayMs;
  const volumeTotal = { value: 0n };
  let volume7 = 0n;
  let volume30 = 0n;
  const seriesMap = new Map<string, { base: bigint; sales: number }>();
  for (let i = 0; i < 14; i++) {
    const key = new Date(seriesStart + i * dayMs).toISOString().slice(0, 10);
    seriesMap.set(key, { base: 0n, sales: 0 });
  }

  for (const row of recentSales) {
    const completed = optStr(row, "completed_at");
    if (!completed) continue;
    const ts = new Date(completed).getTime();
    if (!Number.isFinite(ts)) continue;
    let base: bigint;
    try {
      base = toBaseUnits(str(row, "price"));
    } catch {
      continue;
    }
    volumeTotal.value += base;
    if (ts >= cutoff30) volume30 += base;
    if (ts >= cutoff7) volume7 += base;
    if (ts >= seriesStart) {
      const key = new Date(ts).toISOString().slice(0, 10);
      const entry = seriesMap.get(key);
      if (entry) {
        entry.base += base;
        entry.sales += 1;
      }
    }
  }

  const volumeSeries = [...seriesMap.entries()].map(([date, entry]) => ({
    date,
    volume: fromBaseUnits(entry.base),
    sales: entry.sales,
  }));

  return {
    works: worksRow ? num(worksRow, "n") : 0,
    collections: collectionsRow ? num(collectionsRow, "n") : 0,
    creators: creatorsRow ? num(creatorsRow, "n") : 0,
    owners: ownersRow ? num(ownersRow, "n") : 0,
    activeListings: listingsRow ? num(listingsRow, "n") : 0,
    liveAuctions: auctionsRow ? num(auctionsRow, "n") : 0,
    sales: salesRow ? num(salesRow, "n") : 0,
    volume: fromBaseUnits(volumeTotal.value),
    volume7d: fromBaseUnits(volume7),
    volume30d: fromBaseUnits(volume30),
    volumeSeries,
    floor: floorBase == null ? null : fromBaseUnits(floorBase),
  };
}

export async function getHomeData(viewerPubkey?: string | null): Promise<HomeData> {
  const [stats, featured, auctionsRaw, collections, creators, activity, recent] = await Promise.all([
    getPlatformStats(),
    featuredOrRecentNfts(8),
    listNftCards({ sale: "auction", sort: "ending_soon", limit: 6, viewerPubkey }),
    listCollectionCards({ sort: "volume", limit: 6 }),
    listTopCreators(6),
    listActivity({ limit: 12, excludeTypes: ["cancel", "profile", "collection"] }),
    listNftCards({ sort: "newest", limit: 8, viewerPubkey }),
  ]);
  const cardsWithListing = featured.map((card) => ({
    ...card,
    listing: card.listing!,
  }));
  const auctions = auctionsRaw.items.filter((c) => c.listing);
  return {
    stats,
    featured: cardsWithListing,
    auctions: auctions as Array<NftCardData & { listing: ListingPublic }>,
    collections,
    creators,
    activity: activity.items,
    recent: recent.items,
  };
}

export async function getStudioData(account: AccountPublic): Promise<StudioData> {
  const key = account.chainPubkey;
  const [
    ownedCards,
    listingRows,
    offers,
    orders,
    collections,
    activity,
    favorites,
    notifications,
    salesRows,
    purchaseRows,
    royaltyRows,
    pendingRow,
  ] = await Promise.all([
    listNftCards({ ownerPubkey: key, includeReserved: true, viewerPubkey: key, limit: 100, sort: "newest" }),
    dbQuery<Row>(
      `SELECT l.*, o.price AS order_price FROM fm_listings l
       LEFT JOIN fm_orders o ON o.id = l.order_id
       WHERE l.seller_pubkey = ? ORDER BY l.updated_at DESC LIMIT 80`,
      [key]
    ),
    listOffersForAccount(key),
    listOrdersForAccount(key, 60),
    listCollectionCards({ creatorPubkey: key, sort: "new" }),
    getActivityForAccount(key, 40),
    listFavoriteNfts(key),
    listNotifications(key, 40),
    dbQuery<Row>(`SELECT price FROM fm_orders WHERE seller_pubkey = ? AND status = 'completed'`, [key]),
    dbQuery<Row>(`SELECT price FROM fm_orders WHERE buyer_pubkey = ? AND status = 'completed'`, [key]),
    dbQuery<Row>(
      `SELECT legs_json, price FROM fm_orders WHERE creator_pubkey = ? AND status = 'completed'`,
      [key]
    ),
    dbOne<Row>(
      `SELECT COUNT(*) AS n FROM fm_orders WHERE buyer_pubkey = ? AND status = 'awaiting_payment'`,
      [key]
    ),
  ]);

  const sumPrices = (rows: Row[]) => {
    let base = 0n;
    for (const row of rows) {
      try {
        base += toBaseUnits(str(row, "price"));
      } catch {
        /* skip */
      }
    }
    return base;
  };

  let royaltyBase = 0n;
  for (const row of royaltyRows) {
    const legs = jsonOr<Array<{ role: string; amountBase?: string; amount?: string }>>(row.legs_json, []);
    for (const leg of legs) {
      if (leg.role === "creator_royalty") {
        try {
          royaltyBase += BigInt(leg.amountBase ?? toBaseUnits(leg.amount ?? "0").toString());
        } catch {
          /* skip */
        }
      }
    }
  }

  let portfolioBase = 0n;
  for (const card of ownedCards.items) {
    if (card.listing?.status === "active" && card.listing.saleType === "fixed") {
      try {
        portfolioBase += toBaseUnits(card.listing.price);
      } catch {
        /* skip */
      }
    }
  }

  const cardIds = [...new Set(listingRows.map((r) => str(r, "nft_id")))];
  const listingCards = await fetchCardsByIds(cardIds, key, true);
  const cardMap = new Map(listingCards.map((c) => [c.id, c]));
  const orderMap = new Map(orders.map((o) => [o.id, o]));
  const listings: Array<ListingPublic & { nft: NftCardData; order: OrderPublic | null }> = listingRows
    .flatMap((row) => {
      const nft = cardMap.get(str(row, "nft_id"));
      if (!nft) return [];
      const saleType = str(row, "sale_type") as "fixed" | "auction";
      const listing: ListingPublic = {
        id: str(row, "id"),
        nftId: str(row, "nft_id"),
        sellerPubkey: str(row, "seller_pubkey"),
        sellerAddress: str(row, "seller_address"),
        sellerHandle: account.handle,
        sellerName: account.displayName,
        sellerVerified: account.verified,
        saleType,
        price: str(row, "price"),
        hasReserve: Boolean(optStr(row, "reserve_price")),
        buyoutPrice: optStr(row, "buyout_price"),
        minIncrement: optStr(row, "min_increment"),
        status: str(row, "status") as ListingPublic["status"],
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
        orderPrice: optStr(row, "order_price"),
      };
      return [{ ...listing, nft, order: listing.orderId ? orderMap.get(listing.orderId) ?? null : null }];
    });

  const [sellerLites] = await Promise.all([getAccountLites([key])]);
  void sellerLites;

  return {
    account,
    stats: {
      portfolioFloor: fromBaseUnits(portfolioBase),
      minted: collections.reduce((sum, c) => sum + c.stats.items, 0),
      owned: ownedCards.total,
      activeListings: listings.filter((l) => l.status === "active").length,
      liveAuctions: listings.filter((l) => l.status === "active" && l.saleType === "auction").length,
      offersReceived: offers.received.filter((o) => o.status === "pending").length,
      offersSent: offers.sent.filter((o) => o.status === "pending").length,
      totalSales: fromBaseUnits(sumPrices(salesRows)),
      totalPurchases: fromBaseUnits(sumPrices(purchaseRows)),
      royaltiesEarned: fromBaseUnits(royaltyBase),
      pendingPayments: pendingRow ? num(pendingRow, "n") : 0,
    },
    owned: ownedCards.items,
    listings,
    receivedOffers: offers.received,
    sentOffers: offers.sent,
    orders,
    collections,
    activity,
    favorites,
    notifications,
  };
}
