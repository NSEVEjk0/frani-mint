import type {
  AccountPublic,
  OfferPublic,
  OfferWithNft,
  OrderPublic,
} from "@/lib/shared/types";
import { OFFER_PAYMENT_WINDOW_MS } from "@/lib/shared/constants";
import { buildOfferAcceptMessage } from "@/lib/shared/messages";
import {
  dbBatch,
  dbOne,
  dbQuery,
  dbRun,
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
import { createNotification } from "@/lib/server/notifications";
import { createOrder } from "@/lib/server/orders";
import { verifyWalletSignature } from "@/lib/server/signing";

type Row = Record<string, unknown>;

function rowToOffer(row: Row): OfferPublic {
  return {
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
  };
}

export async function createOffer(
  account: AccountPublic,
  input: { nftId: string; price: string; expiresInHours: number; message?: string }
): Promise<OfferPublic> {
  const nft = await getNftOwnership(input.nftId);
  if (!nft) throw notFound("That work");
  if (nft.status !== "active") throw badRequest("This work is not available for offers.");
  if (nft.ownerPubkey === account.chainPubkey) {
    throw badRequest("You cannot make an offer on your own work.", "OWN_ITEM");
  }
  const now = nowIso();
  await dbRun(`UPDATE fm_offers SET status = 'expired', updated_at = ? WHERE status = 'pending' AND expires_at <= ?`, [now, now]);
  const existing = await dbOne<Row>(
    `SELECT id FROM fm_offers WHERE nft_id = ? AND bidder_pubkey = ? AND status = 'pending' LIMIT 1`,
    [input.nftId, account.chainPubkey]
  );
  if (existing) {
    throw conflict("You already have a pending offer on this work. Withdraw it before making another.", "OFFER_EXISTS");
  }
  const activeListing = await dbOne<Row>(
    `SELECT id FROM fm_listings WHERE nft_id = ? AND status = 'active' LIMIT 1`,
    [input.nftId]
  );
  const activeListingId = activeListing ? str(activeListing, "id") : null;
  const id = newId("off", 10);
  const expiresAt = new Date(Date.now() + input.expiresInHours * 3_600_000).toISOString();
  const owner = await getAccountByPubkey(nft.ownerPubkey);
  try {
    await dbBatch([
    {
      sql: `INSERT INTO fm_offers
        (id, nft_id, listing_id, bidder_pubkey, bidder_address, price, message, status, expires_at,
         accept_signature, order_id, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, NULL, NULL, ?, ?)`,
      args: [
        id,
        input.nftId,
        activeListingId,
        account.chainPubkey,
        account.directAddress,
        input.price,
        (input.message ?? "").trim(),
        expiresAt,
        now,
        now,
      ],
    },
    (() => {
      const act = activityStatement({
        type: "offer",
        actorPubkey: account.chainPubkey,
        actorAddress: account.directAddress,
        actorHandle: account.handle,
        nftId: input.nftId,
        collectionId: nft.collectionId,
        offerId: id,
        listingId: activeListingId,
        price: input.price,
        title: `Offered ${input.price} UCT for ${nft.name}`,
        detail: `${account.displayName} made an offer of ${input.price} UCT on ${nft.name}.`,
      });
      return { sql: act.sql, args: act.args };
    })(),
    ]);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/UNIQUE|constraint/i.test(message)) {
      throw conflict("You already have a pending offer on this work. Withdraw it before making another.", "OFFER_EXISTS");
    }
    throw error;
  }
  if (owner) {
    await createNotification({
      accountPubkey: owner.chainPubkey,
      type: "offer",
      title: "New offer on your work",
      body: `${account.displayName} offered ${input.price} UCT for ${nft.name}. Review it in your studio.`,
      href: `/studio?tab=offers`,
    });
  }
  const row = await dbOne<Row>(
    `SELECT o.*, a.handle AS bidder_handle, a.display_name AS bidder_name, a.avatar_url AS bidder_avatar_url
     FROM fm_offers o LEFT JOIN fm_accounts a ON a.chain_pubkey = o.bidder_pubkey WHERE o.id = ?`,
    [id]
  );
  return rowToOffer(row!);
}

export async function listOffersForAccount(accountPubkey: string): Promise<{
  received: OfferWithNft[];
  sent: OfferWithNft[];
}> {
  const key = accountPubkey.toLowerCase();
  await expireOffers();
  const [receivedRows, sentRows] = await Promise.all([
    dbQuery<Row>(
      `SELECT o.*, a.handle AS bidder_handle, a.display_name AS bidder_name, a.avatar_url AS bidder_avatar_url
       FROM fm_offers o
       JOIN fm_nfts n ON n.id = o.nft_id
       LEFT JOIN fm_accounts a ON a.chain_pubkey = o.bidder_pubkey
       WHERE n.owner_pubkey = ? ORDER BY o.created_at DESC LIMIT 80`,
      [key]
    ),
    dbQuery<Row>(
      `SELECT o.*, a.handle AS bidder_handle, a.display_name AS bidder_name, a.avatar_url AS bidder_avatar_url
       FROM fm_offers o
       LEFT JOIN fm_accounts a ON a.chain_pubkey = o.bidder_pubkey
       WHERE o.bidder_pubkey = ? ORDER BY o.created_at DESC LIMIT 80`,
      [key]
    ),
  ]);
  const ids = [...new Set([...receivedRows, ...sentRows].map((r) => str(r, "nft_id")))];
  const cards = await fetchCardsByIds(ids, key, true);
  const cardMap = new Map(cards.map((c) => [c.id, c]));
  const attach = (rows: Row[], role: "received" | "sent"): OfferWithNft[] =>
    rows
      .map((row) => {
        const nft = cardMap.get(str(row, "nft_id"));
        if (!nft) return null;
        return { ...rowToOffer(row), nft, role } as OfferWithNft;
      })
      .filter((x): x is OfferWithNft => Boolean(x));
  return { received: attach(receivedRows, "received"), sent: attach(sentRows, "sent") };
}

export async function actOnOffer(input: {
  offerId: string;
  account: AccountPublic;
  action: "accept" | "reject" | "withdraw";
  signature?: string;
}): Promise<{ offer: OfferPublic; order?: OrderPublic }> {
  const row = await dbOne<Row>(`SELECT * FROM fm_offers WHERE id = ?`, [input.offerId]);
  if (!row) throw notFound("That offer");
  const now = nowIso();
  const nftId = str(row, "nft_id");
  const nft = await getNftRow(nftId);
  if (!nft) throw notFound("That work");
  const nftName = str(nft, "name");

  if (input.action === "withdraw") {
    if (str(row, "bidder_pubkey") !== input.account.chainPubkey) {
      throw forbidden("Only the bidder can withdraw this offer.");
    }
    if (str(row, "status") !== "pending") throw conflict("This offer can no longer be withdrawn.", "OFFER_NOT_PENDING");
    const withdrawn = await dbRun(`UPDATE fm_offers SET status = 'withdrawn', updated_at = ? WHERE id = ? AND status = 'pending'`, [now, input.offerId]);
    if (withdrawn.rowsAffected !== 1) throw conflict("This offer is no longer pending.", "OFFER_NOT_PENDING");
    const updated = await loadOffer(input.offerId);
    return { offer: updated };
  }

  if (str(row, "status") !== "pending") {
    throw conflict("This offer is no longer pending.", "OFFER_NOT_PENDING");
  }
  if (str(row, "expires_at") <= now) {
    await dbRun(`UPDATE fm_offers SET status = 'expired', updated_at = ? WHERE id = ? AND status = 'pending'`, [now, input.offerId]);
    throw conflict("This offer has expired.", "OFFER_EXPIRED");
  }
  if (str(nft, "owner_pubkey") !== input.account.chainPubkey) {
    throw forbidden("Only the current owner can respond to offers on this work.");
  }
  if (str(nft, "status") !== "active") throw conflict("This work is no longer available.", "ITEM_UNAVAILABLE");

  if (input.action === "reject") {
    const rejected = await dbRun(`UPDATE fm_offers SET status = 'rejected', updated_at = ? WHERE id = ? AND status = 'pending'`, [now, input.offerId]);
    if (rejected.rowsAffected !== 1) throw conflict("This offer is no longer pending.", "OFFER_NOT_PENDING");
    const bidder = await getAccountByPubkey(str(row, "bidder_pubkey"));
    if (bidder) {
      await createNotification({
        accountPubkey: bidder.chainPubkey,
        type: "offer_rejected",
        title: "Your offer was declined",
        body: `Your offer of ${str(row, "price")} UCT for ${nftName} was declined.`,
        href: `/asset/${nftId}`,
      });
    }
    await logActivity({
      type: "offer_rejected",
      actorPubkey: input.account.chainPubkey,
      actorAddress: input.account.directAddress,
      actorHandle: input.account.handle,
      nftId,
      collectionId: str(nft, "collection_id"),
      offerId: input.offerId,
      price: str(row, "price"),
      title: `Declined an offer on ${nftName}`,
      detail: `${input.account.displayName} declined an offer of ${str(row, "price")} UCT for ${nftName}.`,
    });
    const updated = await loadOffer(input.offerId);
    return { offer: updated };
  }

  // Accept offer.
  const signature = input.signature;
  if (!signature) throw badRequest("Your wallet signature is required to accept an offer.", "INVALID_SIGNATURE");
  const price = str(row, "price");
  const message = buildOfferAcceptMessage({
    offerId: input.offerId,
    nftId,
    sellerPubkey: input.account.chainPubkey,
    price,
  });
  if (!verifyWalletSignature(message, signature, input.account.chainPubkey)) {
    throw badRequest("The acceptance signature did not match this offer.", "INVALID_SIGNATURE");
  }
  const orderInProgress = await dbOne<Row>(
    `SELECT id FROM fm_orders WHERE nft_id = ? AND status = 'awaiting_payment'`,
    [nftId]
  );
  if (orderInProgress) {
    throw conflict("A checkout is already in progress for this work. Finish or cancel it first.", "ORDER_IN_PROGRESS");
  }
  const activeListing = await dbOne<Row>(
    `SELECT * FROM fm_listings WHERE nft_id = ? AND status = 'active'`,
    [nftId]
  );

  let order: OrderPublic;
  try {
    order = await createOrder({
      nftId,
      buyerPubkey: str(row, "bidder_pubkey"),
      source: "offer",
      sourceId: input.offerId,
      price,
      paymentWindowMs: OFFER_PAYMENT_WINDOW_MS,
      listingId: activeListing ? str(activeListing, "id") : null,
    });
  } catch (error) {
    throw error;
  }

  let listingReserved = false;
  if (activeListing) {
    const updatedListing = await dbRun(
      `UPDATE fm_listings SET status = 'pending_payment', order_id = ?, buyer_pubkey = ?, buyer_address = ?, updated_at = ?
       WHERE id = ? AND status = 'active'`,
      [order.id, order.buyerPubkey, order.buyerAddress, now, str(activeListing, "id")]
    );
    if (updatedListing.rowsAffected === 0) {
      await dbRun(`UPDATE fm_orders SET status = 'cancelled', updated_at = ? WHERE id = ?`, [now, order.id]);
      throw conflict("The listing changed while the offer was being accepted. Please try again.", "LISTING_CHANGED");
    }
    listingReserved = true;
  }
  void listingReserved;

  const bidder = await getAccountByPubkey(str(row, "bidder_pubkey"));

  // Claim the offer only after the order and listing reservation exist. If a
  // concurrent withdraw, decline, expiry, or second acceptance won the race,
  // unwind this attempt completely instead of leaving a phantom checkout.
  const claimedOffer = await dbRun(
    `UPDATE fm_offers SET status = 'accepted', accept_signature = ?, order_id = ?, updated_at = ?
     WHERE id = ? AND status = 'pending' AND expires_at > ?`,
    [signature, order.id, now, input.offerId, now]
  );
  if (claimedOffer.rowsAffected !== 1) {
    await dbRun(`UPDATE fm_orders SET status = 'cancelled', updated_at = ? WHERE id = ?`, [now, order.id]);
    if (activeListing) {
      await dbRun(
        `UPDATE fm_listings
         SET status = 'active', order_id = NULL, buyer_pubkey = NULL, buyer_address = NULL, updated_at = ?
         WHERE id = ? AND status = 'pending_payment' AND order_id = ?`,
        [now, str(activeListing, "id"), order.id]
      );
    }
    throw conflict("This offer is no longer pending. Refresh and try again.", "OFFER_NOT_PENDING");
  }

  await logActivity({
    type: "offer_accepted",
    actorPubkey: input.account.chainPubkey,
    actorAddress: input.account.directAddress,
    actorHandle: input.account.handle,
    nftId,
    collectionId: str(nft, "collection_id"),
    offerId: input.offerId,
    orderId: order.id,
    price,
    title: `Accepted an offer on ${nftName}`,
    detail: `${input.account.displayName} accepted ${bidder?.displayName ?? "a collector"}'s offer of ${price} UCT for ${nftName}. Payment is due within 24 hours.`,
  });

  if (bidder) {
    await createNotification({
      accountPubkey: bidder.chainPubkey,
      type: "offer_accepted",
      title: "Your offer was accepted",
      body: `${input.account.displayName} accepted your offer of ${price} UCT for ${nftName}. Complete payment within 24 hours to claim it.`,
      href: `/checkout/${order.id}`,
    });
  }
  const updated = await loadOffer(input.offerId);
  return { offer: updated, order };
}

async function loadOffer(offerId: string): Promise<OfferPublic> {
  const row = await dbOne<Row>(
    `SELECT o.*, a.handle AS bidder_handle, a.display_name AS bidder_name, a.avatar_url AS bidder_avatar_url
     FROM fm_offers o LEFT JOIN fm_accounts a ON a.chain_pubkey = o.bidder_pubkey WHERE o.id = ?`,
    [offerId]
  );
  if (!row) throw notFound("That offer");
  return rowToOffer(row);
}

export async function expireOffers(): Promise<number> {
  const result = await dbRun(
    `UPDATE fm_offers SET status = 'expired', updated_at = ? WHERE status = 'pending' AND expires_at <= ?`,
    [nowIso(), nowIso()]
  );
  return result.rowsAffected;
}

export { num };
