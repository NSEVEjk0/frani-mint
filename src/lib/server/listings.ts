import type { InStatement } from "@libsql/client";
import type {
  AccountPublic,
  BidPublic,
  ListingPublic,
  NftCardData,
  OrderPublic,
  SaleType,
} from "@/lib/shared/types";
import {
  AUCTION_EXTENSION_MS,
  AUCTION_EXTENSION_WINDOW_MS,
  AUCTION_PAYMENT_WINDOW_MS,
  ORDER_PAYMENT_WINDOW_MS,
} from "@/lib/shared/constants";
import { canonicalJson } from "@/lib/shared/canonical";
import { buildBidMessage, buildListingMessage } from "@/lib/shared/messages";
import {
  compareUct,
  defaultMinIncrement,
  minimumNextBid,
} from "@/lib/shared/money";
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
import { activityStatement, logActivity } from "@/lib/server/activity";
import { getAccountByPubkey } from "@/lib/server/accounts";
import { fetchCardsByIds, getNftOwnership, getNftRow } from "@/lib/server/nfts";
import { createNotification, notifyFollowers } from "@/lib/server/notifications";
import { createOrder } from "@/lib/server/orders";
import { verifyWalletSignature } from "@/lib/server/signing";

type Row = Record<string, unknown>;

export interface ListingPrepareInput {
  nftId: string;
  saleType: SaleType;
  price: string;
  durationHours: number;
  reservePrice?: string | null;
  buyoutPrice?: string | null;
  minIncrement?: string | null;
}

export async function prepareListingDraft(account: AccountPublic, input: ListingPrepareInput) {
  const nft = await getNftOwnership(input.nftId);
  if (!nft) throw notFound("That work");
  if (nft.ownerPubkey !== account.chainPubkey) {
    throw forbidden("Only the current owner can list this work.");
  }
  if (nft.status !== "active") throw badRequest("This work cannot be listed right now.");
  const existing = await dbOne<Row>(
    `SELECT id, status FROM fm_listings WHERE nft_id = ? AND status IN ('active', 'pending_payment')`,
    [input.nftId]
  );
  if (existing) {
    throw conflict(
      str(existing, "status") === "pending_payment"
        ? "A checkout is already in progress for this work."
        : "This work already has an active listing. Cancel it before creating another.",
      "LISTING_EXISTS"
    );
  }
  const orderInProgress = await dbOne<Row>(
    `SELECT id FROM fm_orders WHERE nft_id = ? AND status = 'awaiting_payment'`,
    [input.nftId]
  );
  if (orderInProgress) throw conflict("A checkout is already in progress for this work.", "ORDER_IN_PROGRESS");

  const listedAt = nowIso();
  let expiresAt: string | null = null;
  if (input.saleType === "fixed") {
    if (input.durationHours > 0) {
      expiresAt = new Date(Date.now() + input.durationHours * 3_600_000).toISOString();
    }
  } else {
    if (input.durationHours < 1 || input.durationHours > 336) {
      throw badRequest("Auctions run between 1 and 336 hours.");
    }
    expiresAt = new Date(Date.now() + input.durationHours * 3_600_000).toISOString();
  }

  let reservePrice: string | null = null;
  let buyoutPrice: string | null = null;
  let minIncrement: string | null = null;
  if (input.saleType === "auction") {
    reservePrice = input.reservePrice ?? null;
    buyoutPrice = input.buyoutPrice ?? null;
    minIncrement = input.minIncrement ?? defaultMinIncrement(input.price);
    if (reservePrice && compareUct(reservePrice, input.price) < 0) {
      throw badRequest("The reserve price cannot be lower than the starting price.");
    }
    if (buyoutPrice && compareUct(buyoutPrice, reservePrice ?? input.price) < 0) {
      throw badRequest("The buyout price must be at least the reserve price.");
    }
    if (compareUct(minIncrement, "0") <= 0) {
      throw badRequest("The minimum increment must be greater than zero.");
    }
  }

  const draftId = newId("lsd", 10);
  const listingId = `lst_${draftId.slice(4)}`;
  const message = buildListingMessage({
    listingId,
    nftId: input.nftId,
    sellerPubkey: account.chainPubkey,
    saleType: input.saleType,
    price: input.price,
    reservePrice,
    buyoutPrice,
    minIncrement,
    listedAt,
    expiresAt,
  });
  const manifest = canonicalJson({
    version: "franimint-listing/1",
    listingId,
    nftId: input.nftId,
    sellerPubkey: account.chainPubkey,
    saleType: input.saleType,
    price: input.price,
    reservePrice,
    buyoutPrice,
    minIncrement,
    listedAt,
    expiresAt,
  });
  const draftExpiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  await dbRun(`DELETE FROM fm_listing_drafts WHERE draft_expires_at < ?`, [nowIso()]);
  await dbRun(
    `INSERT INTO fm_listing_drafts
     (id, chain_pubkey, direct_address, nft_id, sale_type, payload_json, manifest_json, message,
      listed_at, listing_expires_at, draft_expires_at, consumed_at, result_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?)`,
    [
      draftId,
      account.chainPubkey,
      account.directAddress,
      input.nftId,
      input.saleType,
      JSON.stringify({
        price: input.price,
        reservePrice,
        buyoutPrice,
        minIncrement,
        expiresAt,
      }),
      manifest,
      message,
      listedAt,
      expiresAt,
      draftExpiresAt,
      listedAt,
    ]
  );
  return {
    draftId,
    listingId,
    message,
    listedAt,
    expiresAt,
    saleType: input.saleType,
    price: input.price,
    reservePrice,
    buyoutPrice,
    minIncrement,
  };
}

export async function createListingFromDraft(
  account: AccountPublic,
  draftId: string,
  signature: string
): Promise<{ listing: ListingPublic; nft: NftCardData }> {
  const draft = await dbOne<Row>(`SELECT * FROM fm_listing_drafts WHERE id = ?`, [draftId]);
  if (!draft) throw notFound("That listing request");
  if (str(draft, "chain_pubkey") !== account.chainPubkey) {
    throw forbidden("This listing request belongs to a different wallet.");
  }
  if (str(draft, "consumed_at")) {
    const result = jsonOr<{ listingId?: string; nftId?: string }>(draft.result_json, {});
    return loadListingResult(result.listingId ?? "", result.nftId ?? str(draft, "nft_id"), account.chainPubkey);
  }
  if (str(draft, "draft_expires_at") < nowIso()) {
    throw badRequest("This listing request expired. Prepare the listing again.", "LISTING_DRAFT_EXPIRED");
  }
  if (!verifyWalletSignature(str(draft, "message"), signature, account.chainPubkey)) {
    throw badRequest("The seller signature did not match this listing.", "INVALID_SIGNATURE");
  }
  const nftRow = await getNftRow(str(draft, "nft_id"));
  if (!nftRow) throw notFound("That work");
  if (str(nftRow, "owner_pubkey") !== account.chainPubkey) {
    throw forbidden("You no longer own this work.");
  }
  const existingListing = await dbOne<Row>(
    `SELECT id FROM fm_listings WHERE nft_id = ? AND status IN ('active', 'pending_payment')`,
    [str(draft, "nft_id")]
  );
  if (existingListing) {
    throw conflict("This work already has an active listing or checkout.", "LISTING_EXISTS");
  }
  const existingOrder = await dbOne<Row>(
    `SELECT id FROM fm_orders WHERE nft_id = ? AND status = 'awaiting_payment'`,
    [str(draft, "nft_id")]
  );
  if (existingOrder) {
    throw conflict("A checkout is already in progress for this work.", "ORDER_IN_PROGRESS");
  }
  const payload = jsonOr<{
    price: string;
    reservePrice: string | null;
    buyoutPrice: string | null;
    minIncrement: string | null;
    expiresAt: string | null;
  }>(draft.payload_json, {
    price: "0",
    reservePrice: null,
    buyoutPrice: null,
    minIncrement: null,
    expiresAt: null,
  });
  const nft = await getNftRow(str(draft, "nft_id"));
  if (!nft) throw notFound("That work");
  const id = `lst_${str(draft, "id").slice(4)}`;
  const now = nowIso();
  const saleType = str(draft, "sale_type") as SaleType;
  const expiresAt = optStr(draft, "listing_expires_at");
  const royaltyBps = num(nft, "royalty_bps", 500);
  const nftName = str(nft, "name");
  const price = payload.price;

  const nftId = str(draft, "nft_id");
  const statements: InStatement[] = [
    {
      sql: `INSERT INTO fm_listings
        (id, nft_id, seller_pubkey, seller_address, sale_type, price, reserve_price, buyout_price,
         min_increment, status, listed_at, expires_at, ended_at, buyer_pubkey, buyer_address, sold_at,
         sold_price, highest_bid_id, highest_bid_price, highest_bidder_pubkey, bid_count, reserve_met,
         royalty_bps, listing_signature, listing_manifest_json, order_id, source, created_at, updated_at)
        SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 0, ?, ?, ?, NULL, 'listing', ?, ?
        WHERE NOT EXISTS (SELECT 1 FROM fm_orders WHERE nft_id = ? AND status = 'awaiting_payment')
          AND NOT EXISTS (SELECT 1 FROM fm_listings WHERE nft_id = ? AND status IN ('active', 'pending_payment'))`,
      args: [
        id,
        nftId,
        account.chainPubkey,
        account.directAddress,
        saleType,
        price,
        payload.reservePrice,
        payload.buyoutPrice,
        payload.minIncrement,
        str(draft, "listed_at"),
        expiresAt,
        royaltyBps,
        signature,
        str(draft, "manifest_json"),
        now,
        now,
        nftId,
        nftId,
      ],
    },
    {
      sql: `UPDATE fm_listing_drafts SET consumed_at = ?, result_json = ?
            WHERE id = ? AND consumed_at IS NULL AND EXISTS (SELECT 1 FROM fm_listings WHERE id = ?)`,
      args: [
        now,
        JSON.stringify({ listingId: id, nftId }),
        draftId,
        id,
      ],
    },
  ];

  try {
    const results = await dbBatch(statements);
    if (!results[0] || results[0].rowsAffected !== 1) {
      const openOrder = await dbOne<Row>(
        `SELECT id FROM fm_orders WHERE nft_id = ? AND status = 'awaiting_payment'`,
        [nftId]
      );
      if (openOrder) throw conflict("A checkout is already in progress for this work.", "ORDER_IN_PROGRESS");
      throw conflict("This work already has an active listing or checkout.", "LISTING_EXISTS");
    }
    await notifyFollowers(account.chainPubkey, {
      type: "follow_listing",
      title: saleType === "auction" ? "New auction from a studio you follow" : "New listing from a studio you follow",
      body:
        saleType === "auction"
          ? `${account.displayName} opened an auction for ${nftName} starting at ${price} UCT.`
          : `${account.displayName} listed ${nftName} for ${price} UCT.`,
      href: `/asset/${nftId}`,
    });
    await logActivity({
      type: "list",
      actorPubkey: account.chainPubkey,
      actorAddress: account.directAddress,
      actorHandle: account.handle,
      nftId,
      collectionId: str(nft, "collection_id"),
      listingId: id,
      price,
      title: saleType === "auction" ? `Opened auction for ${nftName}` : `Listed ${nftName}`,
      detail:
        saleType === "auction"
          ? `${account.displayName} opened an auction for ${nftName} with a starting bid of ${price} UCT.`
          : `${account.displayName} listed ${nftName} for ${price} UCT.`,
      meta: { saleType, expiresAt },
    });
  } catch (error) {
    if (error && typeof error === "object" && "status" in error) throw error;
    const refreshed = await dbOne<Row>(`SELECT consumed_at, result_json FROM fm_listing_drafts WHERE id = ?`, [draftId]);
    if (refreshed && str(refreshed, "consumed_at")) {
      const stored = jsonOr<{ listingId?: string; nftId?: string }>(refreshed.result_json, {});
      return loadListingResult(stored.listingId ?? id, stored.nftId ?? str(draft, "nft_id"), account.chainPubkey);
    }
    const message = error instanceof Error ? error.message : String(error);
    if (/UNIQUE|constraint/i.test(message)) {
      throw conflict("This work already has an active listing or checkout.", "LISTING_EXISTS");
    }
    throw error;
  }

  return loadListingResult(id, str(draft, "nft_id"), account.chainPubkey);
}

async function loadListingResult(
  listingId: string,
  nftId: string,
  viewer?: string | null
): Promise<{ listing: ListingPublic; nft: NftCardData }> {
  const card = (await fetchCardsByIds([nftId], viewer, true))[0];
  if (!card) throw notFound("That work");
  const row = await dbOne<Row>(`SELECT * FROM fm_listings WHERE id = ?`, [listingId]);
  if (!row) throw notFound("That listing");
  return { listing: listingPublicFromRow(row, card), nft: card };
}

function listingPublicFromRow(row: Row, card?: NftCardData): ListingPublic {
  const saleType = str(row, "sale_type") as SaleType;
  const price = str(row, "price");
  return {
    id: str(row, "id"),
    nftId: str(row, "nft_id"),
    sellerPubkey: str(row, "seller_pubkey"),
    sellerAddress: str(row, "seller_address"),
    sellerHandle: card?.ownerHandle,
    sellerName: card?.ownerName,
    sellerVerified: card?.ownerVerified,
    saleType,
    price,
    hasReserve: Boolean(optStr(row, "reserve_price")),
    buyoutPrice: optStr(row, "buyout_price"),
    minIncrement: optStr(row, "min_increment"),
    minNextBid:
      saleType === "auction"
        ? minimumNextBid({
            startPrice: price,
            highestBid: optStr(row, "highest_bid_price"),
            minIncrement: optStr(row, "min_increment"),
          })
        : null,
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
  };
}

export async function getListingPublic(listingId: string, viewerPubkey?: string | null) {
  const row = await dbOne<Row>(`SELECT * FROM fm_listings WHERE id = ?`, [listingId]);
  if (!row) return null;
  const card = (await fetchCardsByIds([str(row, "nft_id")], viewerPubkey, true))[0];
  if (!card) return null;
  const listing = listingPublicFromRow(row, card);
  if (listing.orderId) {
    const order = await dbOne<Row>(`SELECT price FROM fm_orders WHERE id = ?`, [listing.orderId]);
    listing.orderPrice = order ? optStr(order, "price") : null;
  }
  return { listing, nft: card };
}

export async function listBidsForListing(listingId: string): Promise<BidPublic[]> {
  const rows = await dbQuery<Row>(
    `SELECT b.*, a.handle AS bidder_handle, a.display_name AS bidder_name, a.avatar_url AS bidder_avatar_url
     FROM fm_bids b LEFT JOIN fm_accounts a ON a.chain_pubkey = b.bidder_pubkey
     WHERE b.listing_id = ? ORDER BY b.created_at DESC LIMIT 80`,
    [listingId]
  );
  return rows.map((row) => ({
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
}

export async function cancelListing(listingId: string, account: PublicAccount): Promise<void> {
  const row = await dbOne<Row>(`SELECT * FROM fm_listings WHERE id = ?`, [listingId]);
  if (!row) throw notFound("That listing");
  if (str(row, "seller_pubkey") !== account.chainPubkey) {
    throw forbidden("Only the seller can cancel this listing.");
  }
  if (str(row, "status") !== "active") {
    throw conflict("Only an active listing can be cancelled.", "LISTING_NOT_ACTIVE");
  }
  const now = nowIso();
  const cancelled = await dbRun(
    `UPDATE fm_listings SET status = 'cancelled', ended_at = ?, updated_at = ? WHERE id = ? AND status = 'active'`,
    [now, now, listingId]
  );
  if (cancelled.rowsAffected !== 1) {
    throw conflict("This listing is no longer active. Refresh to see its current state.", "LISTING_NOT_ACTIVE");
  }
  const nft = await getNftRow(str(row, "nft_id"));
  await logActivity({
    type: "cancel",
    actorPubkey: account.chainPubkey,
    actorAddress: account.directAddress,
    actorHandle: account.handle,
    nftId: str(row, "nft_id"),
    collectionId: nft ? str(nft, "collection_id") : null,
    listingId,
    title: `Cancelled listing for ${nft ? str(nft, "name") : "a work"}`,
    detail: `${account.displayName} withdrew ${nft ? str(nft, "name") : "the listing"} from the marketplace.`,
  });
}

type PublicAccount = AccountPublic;

export async function buyNow(listingId: string, buyerPubkey: string): Promise<OrderPublic> {
  const row = await dbOne<Row>(`SELECT * FROM fm_listings WHERE id = ?`, [listingId]);
  if (!row) throw notFound("That listing");
  if (str(row, "status") !== "active") throw conflict("This listing is no longer active.", "LISTING_NOT_ACTIVE");
  if (str(row, "sale_type") !== "fixed") throw badRequest("This listing is an auction. Place a bid or use Buy Now if available.");
  const expiresAt = optStr(row, "expires_at");
  if (expiresAt && expiresAt <= nowIso()) {
    await dbRun(`UPDATE fm_listings SET status = 'expired', ended_at = ?, updated_at = ? WHERE id = ? AND status = 'active'`, [nowIso(), nowIso(), listingId]);
    throw conflict("This listing has expired.", "LISTING_EXPIRED");
  }
  if (str(row, "seller_pubkey") === buyerPubkey.toLowerCase()) {
    throw badRequest("You cannot buy your own listing.", "OWN_ITEM");
  }
  const order = await createOrder({
    nftId: str(row, "nft_id"),
    buyerPubkey,
    source: "listing",
    sourceId: listingId,
    price: str(row, "price"),
    paymentWindowMs: ORDER_PAYMENT_WINDOW_MS,
  });
  const buyer = await getAccountByPubkey(buyerPubkey);
  const now = nowIso();
  const updated = await dbRun(
    `UPDATE fm_listings
     SET status = 'pending_payment', order_id = ?, buyer_pubkey = ?, buyer_address = ?, updated_at = ?
     WHERE id = ? AND status = 'active'`,
    [order.id, buyerPubkey.toLowerCase(), buyer?.directAddress ?? order.buyerAddress, now, listingId]
  );
  if (updated.rowsAffected === 0) {
    await dbRun(`UPDATE fm_orders SET status = 'cancelled', updated_at = ? WHERE id = ?`, [now, order.id]);
    throw conflict("This listing was just claimed by another checkout.", "LISTING_CLAIMED");
  }
  return { ...order, status: "awaiting_payment" };
}

export async function buyoutAuction(listingId: string, buyerPubkey: string): Promise<OrderPublic> {
  const row = await dbOne<Row>(`SELECT * FROM fm_listings WHERE id = ?`, [listingId]);
  if (!row) throw notFound("That auction");
  if (str(row, "status") !== "active" || str(row, "sale_type") !== "auction") {
    throw conflict("This auction is no longer active.", "AUCTION_NOT_ACTIVE");
  }
  const expiresAt = optStr(row, "expires_at");
  if (expiresAt && expiresAt <= nowIso()) throw conflict("This auction has ended.", "AUCTION_ENDED");
  const buyoutPrice = optStr(row, "buyout_price");
  if (!buyoutPrice) throw badRequest("This auction does not offer an instant buyout.", "NO_BUYOUT");
  if (str(row, "seller_pubkey") === buyerPubkey.toLowerCase()) {
    throw badRequest("You cannot buy your own auction.", "OWN_ITEM");
  }
  const order = await createOrder({
    nftId: str(row, "nft_id"),
    buyerPubkey,
    source: "buyout",
    sourceId: listingId,
    price: buyoutPrice,
    paymentWindowMs: ORDER_PAYMENT_WINDOW_MS,
  });
  const buyer = await getAccountByPubkey(buyerPubkey);
  const now = nowIso();
  const updated = await dbRun(
    `UPDATE fm_listings
     SET status = 'pending_payment', order_id = ?, buyer_pubkey = ?, buyer_address = ?, ended_at = ?, updated_at = ?
     WHERE id = ? AND status = 'active'`,
    [order.id, buyerPubkey.toLowerCase(), buyer?.directAddress ?? order.buyerAddress, now, now, listingId]
  );
  if (updated.rowsAffected === 0) {
    await dbRun(`UPDATE fm_orders SET status = 'cancelled', updated_at = ? WHERE id = ?`, [now, order.id]);
    throw conflict("This auction was just claimed by another checkout.", "AUCTION_CLAIMED");
  }
  return order;
}

export async function placeBid(input: {
  listingId: string;
  bidderPubkey: string;
  amount: string;
  signature: string;
}): Promise<{ listing: ListingPublic; nft: NftCardData }> {
  const row = await dbOne<Row>(`SELECT * FROM fm_listings WHERE id = ?`, [input.listingId]);
  if (!row) throw notFound("That auction");
  if (str(row, "status") !== "active" || str(row, "sale_type") !== "auction") {
    throw conflict("This auction is no longer accepting bids.", "AUCTION_NOT_ACTIVE");
  }
  const now = nowIso();
  const expiresAt = optStr(row, "expires_at");
  if (!expiresAt || expiresAt <= now) throw conflict("This auction has ended.", "AUCTION_ENDED");
  if (str(row, "seller_pubkey") === input.bidderPubkey.toLowerCase()) {
    throw badRequest("You cannot bid on your own auction.", "OWN_ITEM");
  }
  const bidder = await getAccountByPubkey(input.bidderPubkey);
  if (!bidder) throw notFound("Your account");
  const message = buildBidMessage({
    listingId: input.listingId,
    bidderPubkey: bidder.chainPubkey,
    amount: input.amount,
  });
  if (!verifyWalletSignature(message, input.signature, bidder.chainPubkey)) {
    throw badRequest("The bid signature did not match this bidder and amount.", "INVALID_SIGNATURE");
  }
  const minNext = minimumNextBid({
    startPrice: str(row, "price"),
    highestBid: optStr(row, "highest_bid_price"),
    minIncrement: optStr(row, "min_increment"),
  });
  if (compareUct(input.amount, minNext) < 0) {
    throw badRequest(`The next bid must be at least ${minNext} UCT.`, "BID_TOO_LOW");
  }
  const buyout = optStr(row, "buyout_price");
  if (buyout && compareUct(input.amount, buyout) >= 0) {
    throw badRequest(`This bid meets the buyout price of ${buyout} UCT. Use Buy Now to purchase immediately.`, "BID_MEETS_BUYOUT");
  }
  const reserve = optStr(row, "reserve_price");
  const reserveMet = !reserve || compareUct(input.amount, reserve) >= 0;
  const previousBidder = optStr(row, "highest_bidder_pubkey");
  const previousAmount = optStr(row, "highest_bid_price");

  let nextExpiresAt = expiresAt;
  const endMs = new Date(expiresAt).getTime();
  if (endMs - Date.now() <= AUCTION_EXTENSION_WINDOW_MS) {
    nextExpiresAt = new Date(endMs + AUCTION_EXTENSION_MS).toISOString();
  }

  const bidId = newId("bid", 10);
  const nft = await getNftRow(str(row, "nft_id"));
  if (!nft) throw notFound("That work");
  const expectedHighestId = optStr(row, "highest_bid_id") ?? "";
  const stateGuard = `id = ? AND status = 'active' AND expires_at > ? AND COALESCE(highest_bid_id, '') = ?`;
  const guardArgs = [input.listingId, now, expectedHighestId];

  // The bid row and listing update share a compare-and-swap guard. If another
  // bid, cancellation, or settlement changed the auction after our read, both
  // statements become no-ops and we ask the bidder to refresh.
  const results = await dbBatch([
    {
      sql: `INSERT INTO fm_bids (id, listing_id, bidder_pubkey, bidder_address, amount, signature, created_at)
            SELECT ?, ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM fm_listings WHERE ${stateGuard})`,
      args: [
        bidId,
        input.listingId,
        bidder.chainPubkey,
        bidder.directAddress,
        input.amount,
        input.signature,
        now,
        ...guardArgs,
      ],
    },
    {
      sql: `UPDATE fm_listings
            SET highest_bid_id = ?, highest_bid_price = ?, highest_bidder_pubkey = ?,
                bid_count = bid_count + 1, reserve_met = ?, expires_at = ?, updated_at = ?
            WHERE ${stateGuard}`,
      args: [
        bidId,
        input.amount,
        bidder.chainPubkey,
        reserveMet ? 1 : 0,
        nextExpiresAt,
        now,
        ...guardArgs,
      ],
    },
  ]);
  if (!results[1] || results[1].rowsAffected !== 1) {
    throw conflict("Another bid arrived first. Refresh the auction and place your bid against the current amount.", "BID_CONFLICT");
  }

  await logActivity({
    type: "bid",
    actorPubkey: bidder.chainPubkey,
    actorAddress: bidder.directAddress,
    actorHandle: bidder.handle,
    nftId: str(row, "nft_id"),
    collectionId: str(nft, "collection_id"),
    listingId: input.listingId,
    price: input.amount,
    title: `Bid ${input.amount} UCT on ${str(nft, "name")}`,
    detail: `${bidder.displayName} placed a bid of ${input.amount} UCT${reserveMet ? "" : " below the reserve"}.`,
    meta: { bidId, reserveMet, expiresAt: nextExpiresAt },
  });

  if (previousBidder && previousBidder !== bidder.chainPubkey) {
    const prevAccount = await getAccountByPubkey(previousBidder);
    if (prevAccount) {
      await createNotification({
        accountPubkey: previousBidder,
        type: "outbid",
        title: "You have been outbid",
        body: `${bidder.displayName} bid ${input.amount} UCT on ${str(nft, "name")}. The auction now closes ${new Date(nextExpiresAt).toLocaleString("en-US", { timeZone: "UTC", dateStyle: "medium", timeStyle: "short" })} UTC.`,
        href: `/asset/${str(row, "nft_id")}`,
      });
    }
  }
  await createNotification({
    accountPubkey: str(row, "seller_pubkey"),
    type: "bid",
    title: "New bid on your auction",
    body: `${bidder.displayName} bid ${input.amount} UCT on ${str(nft, "name")}.`,
    href: `/asset/${str(row, "nft_id")}`,
  });

  void previousAmount;
  const refreshed = await getListingPublic(input.listingId, input.bidderPubkey);
  if (!refreshed) throw notFound("That auction");
  return refreshed;
}

/** Close any auctions whose timer has elapsed, creating a checkout for the winner. */
export async function settleDueAuctions(): Promise<number> {
  const now = nowIso();
  const due = await dbQuery<Row>(
    `SELECT * FROM fm_listings
     WHERE status = 'active' AND sale_type = 'auction' AND expires_at IS NOT NULL AND expires_at <= ?
     ORDER BY expires_at ASC LIMIT 25`,
    [now]
  );
  let settled = 0;
  for (const row of due) {
    const listingId = str(row, "id");
    const nftId = str(row, "nft_id");
    const nft = await getNftRow(nftId);
    if (!nft) continue;
    const seller = await getAccountByPubkey(str(row, "seller_pubkey"));
    const highestBid = optStr(row, "highest_bid_price");
    const highestBidder = optStr(row, "highest_bidder_pubkey");
    const reserve = optStr(row, "reserve_price");
    const reserveMet = highestBid && (!reserve || compareUct(highestBid, reserve) >= 0);

    if (!highestBid || !highestBidder || !reserveMet) {
      const updated = await dbRun(
        `UPDATE fm_listings SET status = 'ended_unsold', ended_at = ?, updated_at = ?
         WHERE id = ? AND status = 'active' AND expires_at <= ?
           AND COALESCE(highest_bid_id, '') = ? AND COALESCE(highest_bid_price, '') = ?`,
        [
          now,
          now,
          listingId,
          now,
          optStr(row, "highest_bid_id") ?? "",
          highestBid ?? "",
        ]
      );
      if (updated.rowsAffected === 0) continue;
      settled += 1;
      const act = activityStatement({
        type: "auction_ended",
        actorPubkey: seller?.chainPubkey ?? null,
        actorAddress: seller?.directAddress ?? null,
        actorHandle: seller?.handle ?? null,
        nftId,
        collectionId: str(nft, "collection_id"),
        listingId,
        title: `Auction ended for ${str(nft, "name")}`,
        detail: `The auction closed without a sale${reserve ? " because the reserve was not met" : " because no bids were placed"}.`,
      });
      await dbRun(act.sql, act.args);
      if (seller) {
        await createNotification({
          accountPubkey: seller.chainPubkey,
          type: "auction_ended",
          title: "Your auction ended without a sale",
          body: reserve && highestBid
            ? `The highest bid of ${highestBid} UCT on ${str(nft, "name")} did not meet your reserve price.`
            : `No bids were placed on ${str(nft, "name")}. You can relist it whenever you are ready.`,
          href: `/asset/${nftId}`,
        });
      }
      continue;
    }

    const winner = await getAccountByPubkey(highestBidder);
    if (!winner) continue;
    const winnerAddress = winner.directAddress || highestBidder;

    // Claim the auction against the exact snapshot used for this decision. A bid
    // or settlement that landed after the SELECT makes this a no-op; the next
    // maintenance pass will resolve the newer state.
    const claimed = await dbRun(
      `UPDATE fm_listings
       SET status = 'pending_payment', buyer_pubkey = ?, buyer_address = ?, ended_at = ?, updated_at = ?
       WHERE id = ? AND status = 'active' AND expires_at <= ?
         AND COALESCE(highest_bid_id, '') = ? AND COALESCE(highest_bid_price, '') = ?`,
      [
        highestBidder,
        winnerAddress,
        now,
        now,
        listingId,
        now,
        optStr(row, "highest_bid_id") ?? "",
        highestBid,
      ]
    );
    if (claimed.rowsAffected === 0) continue;

    let order: OrderPublic;
    try {
      order = await createOrder({
        nftId,
        buyerPubkey: highestBidder,
        source: "auction",
        sourceId: listingId,
        price: highestBid,
        paymentWindowMs: AUCTION_PAYMENT_WINDOW_MS,
      });
    } catch (error) {
      await dbRun(
        `UPDATE fm_listings
         SET status = 'active', buyer_pubkey = NULL, buyer_address = NULL, ended_at = NULL, updated_at = ?
         WHERE id = ? AND status = 'pending_payment' AND order_id IS NULL`,
        [nowIso(), listingId]
      );
      if (error && typeof error === "object" && "status" in error) continue;
      throw error;
    }
    const linked = await dbRun(
      `UPDATE fm_listings SET order_id = ?, updated_at = ? WHERE id = ? AND status = 'pending_payment' AND order_id IS NULL`,
      [order.id, nowIso(), listingId]
    );
    if (linked.rowsAffected === 0) {
      await dbRun(`UPDATE fm_orders SET status = 'cancelled', updated_at = ? WHERE id = ?`, [nowIso(), order.id]);
      await dbRun(
        `UPDATE fm_listings
         SET status = 'active', buyer_pubkey = NULL, buyer_address = NULL, ended_at = NULL, updated_at = ?
         WHERE id = ? AND status = 'pending_payment' AND order_id IS NULL`,
        [nowIso(), listingId]
      );
      continue;
    }
    settled += 1;
    const act = activityStatement({
      type: "auction_ended",
      actorPubkey: seller?.chainPubkey ?? null,
      actorAddress: seller?.directAddress ?? null,
      actorHandle: seller?.handle ?? null,
      nftId,
      collectionId: str(nft, "collection_id"),
      listingId,
      orderId: order.id,
      price: highestBid,
      title: `Auction won for ${str(nft, "name")}`,
      detail: `${winner.displayName} won ${str(nft, "name")} with a bid of ${highestBid} UCT and has 24 hours to complete payment.`,
    });
    await dbRun(act.sql, act.args);
    await createNotification({
      accountPubkey: highestBidder,
      type: "auction_won",
      title: "You won the auction",
      body: `Your bid of ${highestBid} UCT won ${str(nft, "name")}. Complete payment within 24 hours to claim the work.`,
      href: `/asset/${nftId}`,
    });
    if (seller) {
      await createNotification({
        accountPubkey: seller.chainPubkey,
        type: "auction_ended",
        title: "Your auction has a winner",
        body: `${winner.displayName} won ${str(nft, "name")} for ${highestBid} UCT. Payment is due within 24 hours.`,
        href: `/asset/${nftId}`,
      });
    }
  }
  return settled;
}

export async function expireFixedListings(): Promise<number> {
  const now = nowIso();
  const rows = await dbQuery<Row>(
    `SELECT id, seller_pubkey, nft_id, expires_at FROM fm_listings
     WHERE status = 'active' AND sale_type = 'fixed' AND expires_at IS NOT NULL AND expires_at <= ?
     ORDER BY expires_at ASC LIMIT 50`,
    [now]
  );
  let count = 0;
  for (const row of rows) {
    const updated = await dbRun(
      `UPDATE fm_listings SET status = 'expired', ended_at = ?, updated_at = ? WHERE id = ? AND status = 'active'`,
      [now, now, str(row, "id")]
    );
    if (updated.rowsAffected > 0) {
      count += 1;
      await createNotification({
        accountPubkey: str(row, "seller_pubkey"),
        type: "listing_expired",
        title: "Your listing expired",
        body: "The listing window closed. The work remains in your collection and can be listed again at any time.",
        href: `/asset/${str(row, "nft_id")}`,
      });
    }
  }
  return count;
}
