import type { InStatement } from "@libsql/client";
import {
  type OrderPublic,
  type OrderSource,
  type PaymentLeg,
} from "@/lib/shared/types";
import { OFFER_PAYMENT_WINDOW_MS } from "@/lib/shared/constants";
import { canonicalJson } from "@/lib/shared/canonical";
import { buildOrderSettlementMessage, type SettlementProofLeg } from "@/lib/shared/messages";
import { buildPaymentSplit, toBaseUnits } from "@/lib/shared/money";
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
import { getAccountByPubkey } from "@/lib/server/accounts";
import { fetchCardsByIds, getNftOwnership, getNftRow } from "@/lib/server/nfts";
import { createNotification } from "@/lib/server/notifications";
import {
  isValidDirectAddress,
  normalizeDirectAddress,
  sha256Hex,
  signRegistryPayload,
  transferRegistryPayload,
  verifyWalletSignature,
} from "@/lib/server/signing";

type Row = Record<string, unknown>;

// Final outcomes plus the SDK's indeterminate confirmation state, which is
// recorded without retrying the transfer to avoid double payment.
const ALLOWED_PROOF_STATUSES = new Set(["completed", "delivered", "confirmed", "pending_confirmation"]);

function platformFeeConfig(): { bps: number; address: string | null } {
  const rawBps = Number(process.env.PLATFORM_FEE_BPS ?? "0");
  const bps = Number.isFinite(rawBps) ? Math.max(0, Math.min(500, Math.floor(rawBps))) : 0;
  const rawAddress = process.env.PLATFORM_FEE_ADDRESS?.trim();
  if (bps === 0) return { bps: 0, address: null };
  if (!rawAddress || !isValidDirectAddress(rawAddress)) {
    throw new Error("PLATFORM_FEE_BPS is set but PLATFORM_FEE_ADDRESS is missing or invalid.");
  }
  return { bps, address: normalizeDirectAddress(rawAddress) };
}

export interface CreateOrderInput {
  nftId: string;
  buyerPubkey: string;
  source: OrderSource;
  sourceId?: string | null;
  price: string;
  paymentWindowMs: number;
  listingId?: string | null;
}

export async function createOrder(input: CreateOrderInput): Promise<OrderPublic> {
  const nft = await getNftOwnership(input.nftId);
  if (!nft) throw notFound("That work");
  if (nft.status !== "active") throw badRequest("This work is not available for purchase.");
  const buyer = await getAccountByPubkey(input.buyerPubkey);
  if (!buyer) throw notFound("Your account");
  if (nft.ownerPubkey === buyer.chainPubkey) {
    throw badRequest("You already own this work.", "OWN_ITEM");
  }
  const seller = await getAccountByPubkey(nft.ownerPubkey);
  if (!seller) throw badRequest("The seller account could not be loaded.");
  const creator = await getAccountByPubkey(nft.creatorPubkey);
  if (!creator) throw badRequest("The creator account could not be loaded.");

  const fee = platformFeeConfig();
  const split = buildPaymentSplit({
    price: input.price,
    royaltyBps: nft.royaltyBps,
    feeBps: fee.bps,
    feeAddress: fee.address,
    seller: { pubkey: seller.chainPubkey, address: seller.directAddress, handle: seller.handle },
    creator: { pubkey: creator.chainPubkey, address: creator.directAddress, handle: creator.handle },
  });

  const id = newId("ord", 10);
  const now = nowIso();
  const deadline = new Date(Date.now() + input.paymentWindowMs).toISOString();

  try {
    await dbRun(
      `INSERT INTO fm_orders
       (id, nft_id, collection_id, seller_pubkey, seller_address, buyer_pubkey, buyer_address, source, source_id, listing_id,
        price, price_base, royalty_bps, creator_pubkey, creator_address, legs_json, status, payment_deadline,
        payment_proof_json, buyer_signature, transaction_ref, paid_at, completed_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'awaiting_payment', ?, NULL, NULL, NULL, NULL, NULL, ?, ?)`,
      [
        id,
        input.nftId,
        nft.collectionId,
        seller.chainPubkey,
        seller.directAddress,
        buyer.chainPubkey,
        buyer.directAddress,
        input.source,
        input.sourceId ?? input.listingId ?? null,
        input.listingId ?? (input.source !== "offer" ? input.sourceId ?? null : null),
        input.price,
        split.priceBase.toString(),
        nft.royaltyBps,
        creator.chainPubkey,
        creator.directAddress,
        JSON.stringify(split.legs),
        deadline,
        now,
        now,
      ]
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/UNIQUE|constraint/i.test(message)) {
      throw conflict("Another checkout is already in progress for this work.", "ORDER_IN_PROGRESS");
    }
    throw error;
  }

  const row = await dbOne<Row>(`SELECT * FROM fm_orders WHERE id = ?`, [id]);
  return orderFromRow(row!, buyer.chainPubkey, {
    nftIds: [input.nftId],
    seller,
    buyer,
  });
}

function orderFromRow(
  row: Row,
  viewerPubkey: string | null,
  extras?: {
    nftIds?: string[];
    seller?: Awaited<ReturnType<typeof getAccountByPubkey>>;
    buyer?: Awaited<ReturnType<typeof getAccountByPubkey>>;
  }
): OrderPublic {
  const legs = jsonOr<PaymentLeg[]>(row.legs_json, []);
  return {
    id: str(row, "id"),
    nftId: str(row, "nft_id"),
    collectionId: str(row, "collection_id"),
    sellerPubkey: str(row, "seller_pubkey"),
    sellerAddress: str(row, "seller_address"),
    sellerHandle: extras?.seller?.handle,
    sellerName: extras?.seller?.displayName,
    buyerPubkey: str(row, "buyer_pubkey"),
    buyerAddress: str(row, "buyer_address"),
    buyerHandle: extras?.buyer?.handle,
    buyerName: extras?.buyer?.displayName,
    source: str(row, "source") as OrderSource,
    sourceId: optStr(row, "source_id"),
    price: str(row, "price"),
    priceBase: str(row, "price_base"),
    royaltyBps: num(row, "royalty_bps", 0),
    creatorPubkey: str(row, "creator_pubkey"),
    creatorAddress: str(row, "creator_address"),
    legs,
    status: str(row, "status") as OrderPublic["status"],
    paymentDeadline: str(row, "payment_deadline"),
    paymentProof: jsonOr<unknown>(row.payment_proof_json, null),
    buyerSignature: optStr(row, "buyer_signature"),
    transactionRef: optStr(row, "transaction_ref"),
    paidAt: optStr(row, "paid_at"),
    completedAt: optStr(row, "completed_at"),
    createdAt: str(row, "created_at"),
    role:
      viewerPubkey == null
        ? undefined
        : viewerPubkey.toLowerCase() === str(row, "buyer_pubkey")
          ? "buyer"
          : viewerPubkey.toLowerCase() === str(row, "seller_pubkey")
            ? "seller"
            : undefined,
  };
}

export async function getOrderForViewer(orderId: string, viewerPubkey: string): Promise<OrderPublic | null> {
  const row = await dbOne<Row>(`SELECT * FROM fm_orders WHERE id = ?`, [orderId]);
  if (!row) return null;
  const viewer = viewerPubkey.toLowerCase();
  if (viewer !== str(row, "buyer_pubkey") && viewer !== str(row, "seller_pubkey")) {
    throw forbidden("This checkout belongs to another wallet.");
  }
  const [cards, seller, buyer] = await Promise.all([
    fetchCardsByIds([str(row, "nft_id")], viewer, true),
    getAccountByPubkey(str(row, "seller_pubkey")),
    getAccountByPubkey(str(row, "buyer_pubkey")),
  ]);
  const order = orderFromRow(row, viewer, {
    nftIds: [str(row, "nft_id")],
    seller: seller ?? undefined,
    buyer: buyer ?? undefined,
  });
  order.nft = cards[0];
  return order;
}

export async function listOrdersForAccount(pubkey: string, limit = 40): Promise<OrderPublic[]> {
  const key = pubkey.toLowerCase();
  const rows = await dbQuery<Row>(
    `SELECT * FROM fm_orders WHERE buyer_pubkey = ? OR seller_pubkey = ? ORDER BY created_at DESC LIMIT ?`,
    [key, key, limit]
  );
  const cards = await fetchCardsByIds(rows.map((r) => str(r, "nft_id")), key, true);
  const cardMap = new Map(cards.map((c) => [c.id, c]));
  const pubkeys = [
    ...new Set(rows.flatMap((r) => [str(r, "seller_pubkey"), str(r, "buyer_pubkey")])),
  ];
  const accounts = await Promise.all(pubkeys.map((p) => getAccountByPubkey(p)));
  const accountMap = new Map(accounts.filter(Boolean).map((a) => [a!.chainPubkey, a!]));
  return rows.map((row) => {
    const order = orderFromRow(row, key, {
      seller: accountMap.get(str(row, "seller_pubkey")),
      buyer: accountMap.get(str(row, "buyer_pubkey")),
    });
    order.nft = cardMap.get(str(row, "nft_id"));
    return order;
  });
}

export async function confirmOrder(input: {
  orderId: string;
  buyerPubkey: string;
  proofs: SettlementProofLeg[];
  signature: string;
}): Promise<OrderPublic> {
  const order = await dbOne<Row>(`SELECT * FROM fm_orders WHERE id = ?`, [input.orderId]);
  if (!order) throw notFound("That checkout");
  if (str(order, "buyer_pubkey") !== input.buyerPubkey.toLowerCase()) {
    throw forbidden("Only the buyer can confirm this payment.");
  }
  const currentStatus = str(order, "status");
  if (currentStatus === "expired") {
    throw conflict("The payment window for this checkout has closed. Start a new purchase.", "ORDER_EXPIRED");
  }
  if (currentStatus === "cancelled") {
    throw conflict("This checkout was cancelled.", "ORDER_CANCELLED");
  }
  if (currentStatus === "completed") {
    throw conflict("This checkout has already been completed.", "ORDER_COMPLETED");
  }
  if (currentStatus !== "awaiting_payment") {
    throw conflict("This checkout is no longer awaiting payment.", "ORDER_NOT_OPEN");
  }
  if (str(order, "payment_deadline") < nowIso()) {
    throw conflict("The payment window for this checkout has closed. Start a new purchase.", "ORDER_EXPIRED");
  }

  const expectedLegs = jsonOr<PaymentLeg[]>(order.legs_json, []);
  if (input.proofs.length !== expectedLegs.length) {
    throw badRequest("The payment proof does not include every required transfer leg.", "PROOF_MISMATCH");
  }
  const seen = new Set<string>();
  const normalizedProofs: SettlementProofLeg[] = [];
  for (let i = 0; i < expectedLegs.length; i++) {
    const expected = expectedLegs[i];
    const proof = input.proofs.find((p) => p.role === expected.role);
    if (!proof) {
      throw badRequest(`The payment transfer for ${expected.label.toLowerCase()} is missing.`, "PROOF_MISMATCH");
    }
    if (seen.has(proof.role)) throw badRequest("The payment proof repeats a leg.", "PROOF_MISMATCH");
    seen.add(proof.role);
    if (proof.amountBase !== expected.amountBase) {
      throw badRequest(`The amount sent for ${expected.label.toLowerCase()} does not match the order.`, "PROOF_AMOUNT");
    }
    if (normalizeDirectAddress(proof.recipientAddress) !== normalizeDirectAddress(expected.recipientAddress)) {
      throw badRequest(`The recipient for ${expected.label.toLowerCase()} does not match the order.`, "PROOF_RECIPIENT");
    }
    if (!proof.transferId || proof.transferId.length < 4 || proof.transferId.length > 200) {
      throw badRequest("The payment transfer reference is not valid.", "PROOF_REFERENCE");
    }
    if (!ALLOWED_PROOF_STATUSES.has(proof.status.toLowerCase())) {
      throw badRequest("One of the UCT transfers did not complete. Check your wallet and try again.", "PROOF_STATUS");
    }
    if (normalizedProofs.some((existing) => existing.transferId === proof.transferId)) {
      throw badRequest("The same transfer reference cannot be used for two payment legs.", "PROOF_DUPLICATE");
    }
    normalizedProofs.push({
      role: proof.role,
      amountBase: proof.amountBase,
      recipientAddress: normalizeDirectAddress(proof.recipientAddress),
      transferId: proof.transferId,
      status: proof.status.toLowerCase(),
    });
  }

  const message = buildOrderSettlementMessage({
    orderId: input.orderId,
    nftId: str(order, "nft_id"),
    priceBase: str(order, "price_base"),
    legs: normalizedProofs,
  });
  if (!verifyWalletSignature(message, input.signature, input.buyerPubkey)) {
    throw badRequest("The buyer settlement signature did not match this payment.", "INVALID_SIGNATURE");
  }

  const nftRow = await getNftRow(str(order, "nft_id"));
  if (!nftRow) throw notFound("That work");
  if (str(nftRow, "owner_pubkey") !== str(order, "seller_pubkey")) {
    throw conflict("This work has changed owners since the checkout began. The order cannot be completed.", "OWNER_CHANGED");
  }
  const buyer = await getAccountByPubkey(str(order, "buyer_pubkey"));
  const seller = await getAccountByPubkey(str(order, "seller_pubkey"));
  const creator = await getAccountByPubkey(str(order, "creator_pubkey"));
  if (!buyer || !seller) throw badRequest("The participating accounts could not be loaded.");

  let listingSignature: string | null = null;
  let listingId: string | null = null;
  if (str(order, "source") === "offer") {
    const offer = await dbOne<Row>(
      `SELECT * FROM fm_offers WHERE id = ? AND nft_id = ?`,
      [optStr(order, "source_id"), str(order, "nft_id")]
    );
    if (offer) {
      listingSignature = optStr(offer, "accept_signature");
      listingId = optStr(offer, "listing_id");
    }
  } else {
    const listing = await dbOne<Row>(
      `SELECT * FROM fm_listings WHERE id = ?`,
      [optStr(order, "source_id")]
    );
    if (listing) {
      listingSignature = optStr(listing, "listing_signature");
      listingId = str(listing, "id");
    }
  }
  if (!listingSignature) {
    const fallback = await dbOne<Row>(
      `SELECT listing_signature FROM fm_listings WHERE order_id = ? LIMIT 1`,
      [input.orderId]
    );
    listingSignature = fallback ? optStr(fallback, "listing_signature") : null;
  }
  if (!listingSignature) {
    throw conflict("The seller's authorization for this sale could not be located.", "MISSING_AUTHORIZATION");
  }

  const now = nowIso();
  const txRef = sha256Hex(
    `sale:${input.orderId}:${str(order, "nft_id")}:${input.buyerPubkey}:${canonicalJson(normalizedProofs)}`
  );
  const registrySignature = signRegistryPayload(
    transferRegistryPayload({
      nftId: str(order, "nft_id"),
      from: str(order, "seller_pubkey"),
      to: str(order, "buyer_pubkey"),
      price: str(order, "price"),
      txRef,
      at: now,
    })
  );
  const transferId = `trf_${sha256Hex(`sale-transfer:${input.orderId}`).slice(0, 16)}`;
  const nftName = str(nftRow, "name");
  const price = str(order, "price");
  const collectionId = str(nftRow, "collection_id");
  const act = activityStatement({
    type: "sale",
    actorPubkey: seller.chainPubkey,
    actorAddress: seller.directAddress,
    actorHandle: seller.handle,
    nftId: str(order, "nft_id"),
    collectionId,
    orderId: input.orderId,
    listingId,
    price,
    title: `Sold ${nftName}`,
    detail: `${seller.displayName} sold ${nftName} to ${buyer.displayName} for ${price} UCT.`,
    meta: { source: str(order, "source"), buyer: buyer.chainPubkey },
  });

  const guard = `EXISTS (SELECT 1 FROM fm_orders WHERE id = ? AND status = 'awaiting_payment' AND payment_deadline >= ?)`;
  const guardArgs = [input.orderId, now];
  const statements: InStatement[] = [
    {
      sql: `UPDATE fm_nfts
            SET owner_pubkey = ?, owner_address = ?, last_sale_price = ?, last_sale_at = ?, updated_at = ?
            WHERE id = ? AND owner_pubkey = ? AND ${guard}`,
      args: [
        buyer.chainPubkey,
        buyer.directAddress,
        price,
        now,
        now,
        str(order, "nft_id"),
        str(order, "seller_pubkey"),
        ...guardArgs,
      ],
    },
    {
      sql: `UPDATE fm_listings
            SET status = 'sold', sold_price = ?, sold_at = ?, buyer_pubkey = ?, buyer_address = ?,
                ended_at = COALESCE(ended_at, ?), updated_at = ?
            WHERE nft_id = ? AND status IN ('pending_payment', 'active') AND ${guard}`,
      args: [
        price,
        now,
        buyer.chainPubkey,
        buyer.directAddress,
        now,
        now,
        str(order, "nft_id"),
        ...guardArgs,
      ],
    },
    {
      sql: `UPDATE fm_offers
            SET status = 'rejected', updated_at = ?
            WHERE nft_id = ? AND status = 'pending' AND ${guard}`,
      args: [now, str(order, "nft_id"), ...guardArgs],
    },
  ];
  if (str(order, "source") === "offer" && optStr(order, "source_id")) {
    statements.push({
      sql: `UPDATE fm_offers SET status = 'completed', updated_at = ? WHERE id = ? AND ${guard}`,
      args: [now, optStr(order, "source_id"), ...guardArgs],
    });
  }
  statements.push(
    {
      sql: `INSERT INTO fm_transfers
            (id, nft_id, from_pubkey, from_address, to_pubkey, to_address, price, order_id,
             authorization_signature, payment_signature, registry_signature, tx_ref, created_at)
            SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE ${guard}`,
      args: [
        transferId,
        str(order, "nft_id"),
        seller.chainPubkey,
        seller.directAddress,
        buyer.chainPubkey,
        buyer.directAddress,
        price,
        input.orderId,
        listingSignature,
        input.signature,
        registrySignature,
        txRef,
        now,
        ...guardArgs,
      ],
    },
    {
      sql: `INSERT INTO fm_activity
            (id, type, at, actor_pubkey, actor_address, actor_handle, nft_id, collection_id, listing_id,
             offer_id, order_id, price, title, detail, meta_json)
            SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE ${guard}`,
      args: [...act.args, ...guardArgs],
    }
  );
  for (const proof of normalizedProofs) {
    statements.push({
      sql: `INSERT INTO fm_payment_proofs (transfer_id, order_id, role, created_at)
            SELECT ?, ?, ?, ? WHERE ${guard}`,
      args: [proof.transferId, input.orderId, proof.role, now, ...guardArgs],
    });
  }
  statements.push({
    sql: `UPDATE fm_orders
          SET status = 'completed', payment_proof_json = ?, buyer_signature = ?, transaction_ref = ?,
              paid_at = ?, completed_at = ?, updated_at = ?
          WHERE id = ? AND status = 'awaiting_payment' AND payment_deadline >= ?`,
    args: [
      JSON.stringify(normalizedProofs),
      input.signature,
      txRef,
      now,
      now,
      now,
      input.orderId,
      now,
    ],
  });

  try {
    await dbBatch(statements);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/UNIQUE|constraint/i.test(message)) {
      throw conflict(
        "One of these payment references has already been used to settle another checkout.",
        "PROOF_REUSED"
      );
    }
    throw error;
  }

  const settledRow = await dbOne<Row>(`SELECT * FROM fm_orders WHERE id = ?`, [input.orderId]);
  if (!settledRow || str(settledRow, "status") !== "completed") {
    const state = settledRow ? str(settledRow, "status") : "missing";
    if (state === "expired") {
      throw conflict("The payment window closed before the settlement could be recorded. No ownership change was made.", "ORDER_EXPIRED");
    }
    if (state === "completed") {
      throw conflict("This checkout has already been completed.", "ORDER_COMPLETED");
    }
    if (state === "cancelled") {
      throw conflict("This checkout was cancelled before settlement could be recorded.", "ORDER_CANCELLED");
    }
    throw conflict("The checkout changed state while payment was being confirmed. Reload it and check its status.", "ORDER_CONFLICT");
  }
  await createNotification({
    accountPubkey: seller.chainPubkey,
    type: "sale",
    title: "Your work sold",
    body: `${buyer.displayName} completed the purchase of ${nftName} for ${price} UCT.`,
    href: `/asset/${str(order, "nft_id")}`,
  });
  await createNotification({
    accountPubkey: buyer.chainPubkey,
    type: "purchase",
    title: "Purchase complete",
    body: `${nftName} is now part of your collection. The signed provenance record has been updated.`,
    href: `/asset/${str(order, "nft_id")}`,
  });
  if (creator && creator.chainPubkey !== seller.chainPubkey && num(order, "royalty_bps") > 0) {
    const royalty = expectedLegs.find((leg) => leg.role === "creator_royalty");
    if (royalty) {
      await createNotification({
        accountPubkey: creator.chainPubkey,
        type: "royalty",
        title: "Creator royalty received",
        body: `${seller.displayName} sold ${nftName} for ${price} UCT, and your royalty of ${royalty.amount} UCT was settled in the same checkout.`,
        href: `/asset/${str(order, "nft_id")}`,
      });
    }
  }

  const updated = await getOrderForViewer(input.orderId, input.buyerPubkey);
  return updated!;
}

async function releaseOrder(order: Row, nextStatus: "cancelled" | "expired"): Promise<void> {
  const now = nowIso();
  const orderId = str(order, "id");
  const nftId = str(order, "nft_id");
  const source = str(order, "source");
  const sourceId = optStr(order, "source_id");

  // Atomically claim the transition. A concurrent confirmation, cancellation,
  // or expiry run that loses this guard must not touch listings or offers.
  const claimed = await dbRun(
    `UPDATE fm_orders SET status = ?, updated_at = ? WHERE id = ? AND status = 'awaiting_payment'`,
    [nextStatus, now, orderId]
  );
  if (claimed.rowsAffected === 0) return;

  let listingId: string | null = optStr(order, "listing_id");
  if (source === "offer" && sourceId) {
    const offer = await dbOne<Row>(`SELECT * FROM fm_offers WHERE id = ?`, [sourceId]);
    if (offer) {
      listingId = listingId ?? optStr(offer, "listing_id");
      await dbRun(
        `UPDATE fm_offers SET status = ?, updated_at = ? WHERE id = ? AND status = 'accepted'`,
        [nextStatus === "cancelled" ? "cancelled" : "expired", now, sourceId]
      );
    }
  } else if (!listingId && sourceId) {
    listingId = sourceId;
  }

  if (!listingId) {
    const reserved = await dbOne<Row>(
      `SELECT id FROM fm_listings WHERE order_id = ? AND status = 'pending_payment' LIMIT 1`,
      [orderId]
    );
    listingId = reserved ? str(reserved, "id") : null;
  }

  if (listingId) {
    const listing = await dbOne<Row>(`SELECT * FROM fm_listings WHERE id = ?`, [listingId]);
    if (listing && str(listing, "status") === "pending_payment" && optStr(listing, "order_id") === orderId) {
      const saleType = str(listing, "sale_type");
      const expiresAt = optStr(listing, "expires_at");
      let nextListingStatus: string;
      let endedAt: string | null = null;
      if (saleType === "auction") {
        if (source === "auction") {
          nextListingStatus = "ended_unsold";
          endedAt = now;
        } else {
          // A buyout or accepted offer reserved an auction that is still live or
          // just elapsed. Restore it so maintenance can settle the highest bid.
          nextListingStatus = "active";
          endedAt = null;
        }
      } else if (expiresAt && expiresAt <= now) {
        nextListingStatus = "expired";
        endedAt = now;
      } else {
        nextListingStatus = "active";
      }
      await dbRun(
        `UPDATE fm_listings
         SET status = ?, order_id = NULL, buyer_pubkey = NULL, buyer_address = NULL,
             ended_at = ?, updated_at = ?
         WHERE id = ? AND status = 'pending_payment' AND order_id = ?`,
        [nextListingStatus, endedAt, now, listingId, orderId]
      );
    } else if (listing && str(listing, "status") === "pending_payment" && optStr(listing, "order_id") === null) {
      // Legacy orders created before listing_id was stored.
      const enabled = await dbRun(
        `UPDATE fm_listings
         SET status = 'active', order_id = NULL, buyer_pubkey = NULL, buyer_address = NULL, ended_at = NULL, updated_at = ?
         WHERE id = ? AND status = 'pending_payment' AND order_id IS NULL`,
        [now, listingId]
      );
      void enabled;
    }
  } else {
    await dbRun(
      `UPDATE fm_listings
       SET status = CASE WHEN sale_type = 'auction' AND ? = 'auction' THEN 'ended_unsold' ELSE 'active' END,
           order_id = NULL, buyer_pubkey = NULL, buyer_address = NULL,
           ended_at = CASE WHEN sale_type = 'auction' AND ? = 'auction' THEN COALESCE(ended_at, ?) ELSE NULL END,
           updated_at = ?
       WHERE order_id = ? AND status = 'pending_payment'`,
      [source, source, now, now, orderId]
    );
  }

  if (nextStatus === "expired") {
    await createNotification({
      accountPubkey: str(order, "buyer_pubkey"),
      type: "order_expired",
      title: "Checkout expired",
      body: "The payment window for your checkout closed before it was confirmed. No ownership change was recorded.",
      href: `/asset/${nftId}`,
    });
  }
}

export async function cancelOrder(orderId: string, buyerPubkey: string): Promise<OrderPublic> {
  const order = await dbOne<Row>(`SELECT * FROM fm_orders WHERE id = ?`, [orderId]);
  if (!order) throw notFound("That checkout");
  if (str(order, "buyer_pubkey") !== buyerPubkey.toLowerCase()) {
    throw forbidden("Only the buyer can cancel this checkout.");
  }
  if (str(order, "status") !== "awaiting_payment") {
    throw conflict("This checkout can no longer be cancelled.", "ORDER_NOT_OPEN");
  }
  await releaseOrder(order, "cancelled");
  return (await getOrderForViewer(orderId, buyerPubkey))!;
}

export async function expireOrders(): Promise<number> {
  const due = await dbQuery<Row>(
    `SELECT * FROM fm_orders WHERE status = 'awaiting_payment' AND payment_deadline <= ? ORDER BY created_at ASC LIMIT 40`,
    [nowIso()]
  );
  for (const order of due) {
    await releaseOrder(order, "expired");
  }
  return due.length;
}

export { OFFER_PAYMENT_WINDOW_MS, toBaseUnits };
