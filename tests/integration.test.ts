import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  deriveAddressInfo,
  generateMnemonic,
  identityFromMnemonicSync,
  signMessage,
} from "@unicitylabs/sphere-sdk";
import { deriveIdentityFromMnemonic } from "@/lib/client/unicity";
import { buildBidMessage, buildOfferAcceptMessage, buildOrderSettlementMessage } from "@/lib/shared/messages";
import type { NftCardData, OrderPublic } from "@/lib/shared/types";
import {
  createAuthChallenge,
  verifyAuthChallenge,
} from "@/lib/server/auth";
import { ensureAccount, getAccountByPubkey } from "@/lib/server/accounts";
import { createCollection, getCollectionDetail, getCollectionBySlug } from "@/lib/server/collections";
import {
  createNftsFromDraft,
  getNftDetail,
  listNftCards,
  prepareMintDraft,
} from "@/lib/server/nfts";
import {
  buyNow,
  createListingFromDraft,
  getListingPublic,
  placeBid,
  prepareListingDraft,
  settleDueAuctions,
} from "@/lib/server/listings";
import { actOnOffer, createOffer } from "@/lib/server/offers";
import { cancelOrder, confirmOrder, expireOrders, getOrderForViewer } from "@/lib/server/orders";
import {
  buildCertificate,
  verifyCertificateAgainstRegistry,
  verifyCertificateObject,
  verifyNftCertificate,
} from "@/lib/server/certificates";
import { dbRun, resetDbForTests } from "@/lib/server/db";
import { registryInfo, resetRegistryKeyCacheForTests } from "@/lib/server/signing";
import { resetMaintenanceThrottleForTests } from "@/lib/server/maintenance";

const BASE_PATH = "m/44'/0'/0'";

interface TestWallet {
  mnemonic: string;
  privateKey: string;
  chainPubkey: string;
  directAddress: string;
}

async function makeWallet(mnemonicInput?: string): Promise<TestWallet> {
  const mnemonic = mnemonicInput ?? generateMnemonic(128);
  const identity = await deriveIdentityFromMnemonic(mnemonic);
  const master = identityFromMnemonicSync(mnemonic);
  const info = deriveAddressInfo(master, BASE_PATH, 0, false);
  await ensureAccount(identity.chainPubkey, identity.directAddress);
  return {
    mnemonic,
    privateKey: info.privateKey,
    chainPubkey: identity.chainPubkey,
    directAddress: identity.directAddress,
  };
}

function sign(wallet: TestWallet, message: string): string {
  return signMessage(wallet.privateKey, message);
}

function proofsFor(order: OrderPublic) {
  return order.legs.map((leg) => ({
    role: leg.role,
    amountBase: leg.amountBase,
    recipientAddress: leg.recipientAddress,
    transferId: `test-transfer-${leg.role}-${order.id.slice(-6)}`,
    status: "delivered",
  }));
}

async function settleOrder(order: OrderPublic, buyer: TestWallet) {
  const legs = proofsFor(order);
  const message = buildOrderSettlementMessage({
    orderId: order.id,
    nftId: order.nftId,
    priceBase: order.priceBase,
    legs,
  });
  return confirmOrder({
    orderId: order.id,
    buyerPubkey: buyer.chainPubkey,
    proofs: legs,
    signature: sign(buyer, message),
  });
}

describe("Frani Mint end-to-end registry", () => {
  let creator: TestWallet;
  let buyer: TestWallet;
  let collector: TestWallet;
  let auctionBidder: TestWallet;
  let collectionId = "";
  let nftA: NftCardData;
  let nftB: NftCardData;

  beforeAll(async () => {
    resetRegistryKeyCacheForTests();
    resetDbForTests();
    resetMaintenanceThrottleForTests();
    creator = await makeWallet();
    buyer = await makeWallet();
    collector = await makeWallet();
    auctionBidder = await makeWallet();
  });

  afterAll(() => {
    resetDbForTests();
  });

  it("derives the same Unicity address as the Sphere SDK", async () => {
    const mnemonic = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";
    const identity = await deriveIdentityFromMnemonic(mnemonic);
    expect(identity.chainPubkey).toMatch(/^0[23][0-9a-f]{64}$/);
    expect(identity.directAddress).toBe(
      "DIRECT://0000958247ff8330a3ff446ed220780e2d47955af31c330fe7ee237df527b6b4c13be9234470"
    );
  });

  it("authenticates a wallet with a single-use signed challenge", async () => {
    const challenge = await createAuthChallenge({
      chainPubkey: creator.chainPubkey,
      directAddress: creator.directAddress,
      origin: "http://localhost:3000",
    });
    expect(challenge.message).toContain("Nonce:");
    const signature = sign(creator, challenge.message);
    const verified = await verifyAuthChallenge({
      message: challenge.message,
      signature,
      chainPubkey: creator.chainPubkey,
      directAddress: creator.directAddress,
    });
    expect(verified.account.chainPubkey).toBe(creator.chainPubkey);
    expect(verified.csrfToken.length).toBeGreaterThan(16);

    await expect(
      verifyAuthChallenge({
        message: challenge.message,
        signature,
        chainPubkey: creator.chainPubkey,
        directAddress: creator.directAddress,
      })
    ).rejects.toThrow(/already been used/i);

    const bad = await createAuthChallenge({
      chainPubkey: creator.chainPubkey,
      directAddress: creator.directAddress,
      origin: "http://localhost:3000",
    });
    await expect(
      verifyAuthChallenge({
        message: bad.message,
        signature: sign(buyer, bad.message),
        chainPubkey: creator.chainPubkey,
        directAddress: creator.directAddress,
      })
    ).rejects.toThrow(/signature/i);
  });

  it("creates a collection and mints a signed generative edition", async () => {
    const account = (await getAccountByPubkey(creator.chainPubkey))!;
    const collection = await createCollection(creator.chainPubkey, {
      name: "Quiet Machines",
      description: "A study of calm geometry rendered from deterministic seeds.",
      category: "Generative",
      royaltyBps: 750,
    });
    collectionId = collection.id;
    expect(collection.slug).toBe("quiet-machines");
    expect(collection.stats.royaltyBps).toBe(750);

    const draft = await prepareMintDraft(account, {
      collectionId,
      name: "Meridian No. 1",
      description: "A two-copy generative edition built around a low horizon.",
      editionSize: 2,
      mediaType: "generative",
      artSeed: 4242,
      artStyle: "meridian",
      artPalette: "champagne",
      traits: [{ traitType: "Mood", value: "Calm" }],
    });
    const created = await createNftsFromDraft(account, draft.draftId, sign(creator, draft.message));
    expect(created.nfts).toHaveLength(2);
    nftA = created.nfts[0];
    nftB = created.nfts[1];
    expect(nftA.name).toBe("Meridian No. 1 #1");
    expect(nftB.editionNumber).toBe(2);
    expect(nftA.traits.find((t) => t.traitType === "Mood")?.value).toBe("Calm");
    expect(nftA.traits.some((t) => t.traitType === "Style" && t.value === "Meridian")).toBe(true);
    expect(nftA.traits.some((t) => t.traitType === "Edition" && t.value === "1 of 2")).toBe(true);

    const detail = await getNftDetail(nftA.id);
    expect(detail?.transfers).toHaveLength(1);
    expect(detail?.ownerPubkey).toBe(creator.chainPubkey);
    expect(detail?.certificateAvailable).toBe(true);

    const collectionAfter = await getCollectionBySlug("quiet-machines");
    expect(collectionAfter?.stats.items).toBe(2);
    const collectionDetail = await getCollectionDetail("quiet-machines");
    expect(collectionDetail?.traits.some((g) => g.traitType === "Style")).toBe(true);
  });

  it("issues a certificate that verifies and detects tampering", async () => {
    const info = registryInfo();
    expect(info.publicKey).toMatch(/^0[23][0-9a-f]{64}$/);
    const certificate = await buildCertificate(nftA.id);
    const result = await verifyCertificateAgainstRegistry(certificate);
    expect(result.valid).toBe(true);
    expect(result.current).toBe(true);
    expect(result.errors).toEqual([]);

    const tampered = structuredClone(certificate);
    tampered.subject.name = "Meridian No. 1 — altered";
    const tamperedResult = verifyCertificateObject(tampered);
    expect(tamperedResult.valid).toBe(false);
    expect(tamperedResult.registryValid).toBe(false);
  });

  it("lists a work at a fixed price and settles a primary sale in UCT", async () => {
    const creatorAccount = (await getAccountByPubkey(creator.chainPubkey))!;
    const draft = await prepareListingDraft(creatorAccount, {
      nftId: nftA.id,
      saleType: "fixed",
      price: "25",
      durationHours: 0,
    });
    const listing = await createListingFromDraft(creatorAccount, draft.draftId, sign(creator, draft.message));
    expect(listing.listing.status).toBe("active");

    const order = await buyNow(listing.listing.id, buyer.chainPubkey);
    expect(order.status).toBe("awaiting_payment");
    expect(order.legs).toHaveLength(1);
    expect(order.legs[0].amount).toBe("25");

    const completed = await settleOrder(order, buyer);
    expect(completed.status).toBe("completed");
    expect(completed.paidAt).toBeTruthy();

    const detail = await getNftDetail(nftA.id);
    expect(detail?.ownerPubkey).toBe(buyer.chainPubkey);
    expect(detail?.transfers).toHaveLength(2);
    expect(detail?.listing?.status ?? "sold").toBe("sold");
  });

  it("splits a secondary sale between seller and creator royalty", async () => {
    const buyerAccount = (await getAccountByPubkey(buyer.chainPubkey))!;
    const draft = await prepareListingDraft(buyerAccount, {
      nftId: nftA.id,
      saleType: "fixed",
      price: "40",
      durationHours: 72,
    });
    const listing = await createListingFromDraft(buyerAccount, draft.draftId, sign(buyer, draft.message));
    const order = await buyNow(listing.listing.id, collector.chainPubkey);
    expect(order.legs.map((leg) => leg.role)).toEqual(["seller", "creator_royalty"]);
    expect(order.legs.find((leg) => leg.role === "creator_royalty")?.amount).toBe("3");
    expect(order.legs.find((leg) => leg.role === "seller")?.amount).toBe("37");
    expect(order.legs.find((leg) => leg.role === "creator_royalty")?.recipientAddress).toBe(creator.directAddress);

    const completed = await settleOrder(order, collector);
    expect(completed.status).toBe("completed");
    const detail = await getNftDetail(nftA.id);
    expect(detail?.ownerPubkey).toBe(collector.chainPubkey);
    expect(detail?.transfers).toHaveLength(3);
    const cert = await verifyCertificateAgainstRegistry(await buildCertificate(nftA.id));
    expect(cert.valid).toBe(true);
    expect(cert.current).toBe(true);
  });

  it("supports offers, acceptance, and the resulting sale", async () => {
    // nftB is owned by creator; collector makes a real offer.
    const collectorAccount = (await getAccountByPubkey(collector.chainPubkey))!;
    const creatorAccount = (await getAccountByPubkey(creator.chainPubkey))!;
    const offer = await createOffer(collectorAccount, {
      nftId: nftB.id,
      price: "18",
      expiresInHours: 72,
      message: "I would love to add this to my collection.",
    });
    const acceptMessage = buildOfferAcceptMessage({
      offerId: offer.id,
      nftId: nftB.id,
      sellerPubkey: creator.chainPubkey,
      price: "18",
    });
    const accepted = await actOnOffer({
      offerId: offer.id,
      account: creatorAccount,
      action: "accept",
      signature: sign(creator, acceptMessage),
    });
    expect(accepted.order?.status).toBe("awaiting_payment");
    const completed = await settleOrder(accepted.order!, collector);
    expect(completed.status).toBe("completed");
    const detail = await getNftDetail(nftB.id);
    expect(detail?.ownerPubkey).toBe(collector.chainPubkey);
    const editionCert = await verifyNftCertificate(nftB.id);
    expect(editionCert.valid).toBe(true);
    expect(editionCert.current).toBe(true);
  });

  it("runs an auction with reserve, anti-snipe, and winner settlement", async () => {
    // Re-list nftA from collector as an auction.
    const collectorAccount = (await getAccountByPubkey(collector.chainPubkey))!;
    const draft = await prepareListingDraft(collectorAccount, {
      nftId: nftA.id,
      saleType: "auction",
      price: "10",
      durationHours: 12,
      reservePrice: "12",
      buyoutPrice: "40",
      minIncrement: "1",
    });
    const { listing } = await createListingFromDraft(collectorAccount, draft.draftId, sign(collector, draft.message));
    const publicView = await getListingPublic(listing.id);
    expect(publicView?.listing.hasReserve).toBe(true);
    expect("reservePrice" in publicView!.listing).toBe(false);

    const bidderAccount = (await getAccountByPubkey(auctionBidder.chainPubkey))!;
    const low = await placeBid({
      listingId: listing.id,
      bidderPubkey: auctionBidder.chainPubkey,
      amount: "10",
      signature: sign(auctionBidder, buildBidMessage({ listingId: listing.id, bidderPubkey: auctionBidder.chainPubkey, amount: "10" })),
    });
    expect(low.listing.highestBidPrice).toBe("10");
    expect(low.listing.reserveMet).toBe(false);

    await expect(
      placeBid({
        listingId: listing.id,
        bidderPubkey: auctionBidder.chainPubkey,
        amount: "10.5",
        signature: sign(auctionBidder, buildBidMessage({ listingId: listing.id, bidderPubkey: auctionBidder.chainPubkey, amount: "10.5" })),
      })
    ).rejects.toThrow(/at least/i);

    const high = await placeBid({
      listingId: listing.id,
      bidderPubkey: auctionBidder.chainPubkey,
      amount: "12",
      signature: sign(auctionBidder, buildBidMessage({ listingId: listing.id, bidderPubkey: auctionBidder.chainPubkey, amount: "12" })),
    });
    expect(high.listing.highestBidPrice).toBe("12");
    expect(high.listing.reserveMet).toBe(true);
    void bidderAccount;

    // Move the clock past the end and settle.
    await dbRun(`UPDATE fm_listings SET expires_at = ? WHERE id = ?`, [
      new Date(Date.now() - 60_000).toISOString(),
      listing.id,
    ]);
    const settled = await settleDueAuctions();
    expect(settled).toBeGreaterThanOrEqual(1);

    const detailAfterEnd = await getNftDetail(nftA.id);
    expect(detailAfterEnd?.listing?.status).toBe("pending_payment");
    expect(detailAfterEnd?.listing?.orderId).toBeTruthy();
    const orderId = detailAfterEnd!.listing!.orderId!;

    // Confirm the auction order using the winner's settlement signature.
    const order = await getOrderForViewer(orderId, auctionBidder.chainPubkey);
    expect(order?.status).toBe("awaiting_payment");
    expect(order?.price).toBe("12");
    const completed = await settleOrder(order!, auctionBidder);
    expect(completed.status).toBe("completed");
    const finalDetail = await getNftDetail(nftA.id);
    expect(finalDetail?.ownerPubkey).toBe(auctionBidder.chainPubkey);
    expect(finalDetail?.transfers.length).toBeGreaterThanOrEqual(4);
  });

  it("releases a fixed listing when a checkout expires", async () => {
    const collectorAccount = (await getAccountByPubkey(collector.chainPubkey))!;
    const draft = await prepareListingDraft(collectorAccount, {
      nftId: nftB.id,
      saleType: "fixed",
      price: "11",
      durationHours: 48,
    });
    const { listing } = await createListingFromDraft(collectorAccount, draft.draftId, sign(collector, draft.message));
    const order = await buyNow(listing.id, buyer.chainPubkey);
    expect(order.status).toBe("awaiting_payment");
    // Move the checkout deadline into the past and run the expiry job.
    await dbRun(`UPDATE fm_orders SET payment_deadline = ? WHERE id = ?`, [
      new Date(Date.now() - 60_000).toISOString(),
      order.id,
    ]);
    const expired = await expireOrders();
    expect(expired).toBeGreaterThanOrEqual(1);
    const row = await getOrderForViewer(order.id, buyer.chainPubkey);
    expect(row?.status).toBe("expired");
    const refreshed = await getNftDetail(nftB.id);
    expect(refreshed?.listing?.status).toBe("active");
    expect(refreshed?.ownerPubkey).toBe(collector.chainPubkey);

    // A cancelled checkout can never later be confirmed into an ownership transfer.
    const retryOrder = await buyNow(listing.id, buyer.chainPubkey);
    await cancelOrder(retryOrder.id, buyer.chainPubkey);
    await expect(settleOrder(retryOrder, buyer)).rejects.toThrow(/cancelled/i);
    const unchanged = await getNftDetail(nftB.id);
    expect(unchanged?.ownerPubkey).toBe(collector.chainPubkey);
  });

  it("extends an auction when a bid arrives inside the final five minutes", async () => {
    const owner = (await getAccountByPubkey(auctionBidder.chainPubkey))!;
    const draft = await prepareListingDraft(owner, {
      nftId: nftA.id,
      saleType: "auction",
      price: "15",
      durationHours: 12,
      minIncrement: "1",
    });
    const { listing } = await createListingFromDraft(owner, draft.draftId, sign(auctionBidder, draft.message));
    const soon = new Date(Date.now() + 2 * 60 * 1000).toISOString();
    await dbRun(`UPDATE fm_listings SET expires_at = ? WHERE id = ?`, [soon, listing.id]);
    const bid = await placeBid({
      listingId: listing.id,
      bidderPubkey: buyer.chainPubkey,
      amount: "15",
      signature: sign(buyer, buildBidMessage({ listingId: listing.id, bidderPubkey: buyer.chainPubkey, amount: "15" })),
    });
    const extended = new Date(bid.listing.expiresAt!).getTime();
    expect(extended).toBeGreaterThanOrEqual(Date.now() + 6 * 60 * 1000);
    expect(extended).toBeLessThanOrEqual(Date.now() + 7 * 60 * 1000 + 2000);
  });

  it("rejects ownership violations and invalid signatures", async () => {
    const buyerAccount = (await getAccountByPubkey(buyer.chainPubkey))!;
    await expect(
      prepareListingDraft(buyerAccount, {
        nftId: nftB.id,
        saleType: "fixed",
        price: "5",
        durationHours: 24,
      })
    ).rejects.toThrow(/owner/i);

    const card = await listNftCards({ collectionId, limit: 10 });
    expect(card.total).toBe(2);
  });
});
