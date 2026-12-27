/**
 * Canonical human-readable strings that wallets sign. Keeping these in one
 * shared module ensures the browser and server always describe the same
 * authorization in the same order.
 */

export const AUTH_DOMAIN = "Frani Mint";

export function buildAuthMessage(input: {
  address: string;
  chainPubkey: string;
  nonce: string;
  issuedAt: string;
  expiresAt: string;
  origin: string;
}): string {
  return [
    `${AUTH_DOMAIN} requests a signature to sign in.`,
    "",
    `Origin: ${input.origin}`,
    `Network: Unicity testnet2`,
    `Address: ${input.address}`,
    `Chain Pubkey: ${input.chainPubkey}`,
    `Nonce: ${input.nonce}`,
    `Issued At: ${input.issuedAt}`,
    `Expiration Time: ${input.expiresAt}`,
    "",
    "Signing this message does not send funds or move any collectible.",
  ].join("\n");
}

export function buildBidMessage(input: {
  listingId: string;
  bidderPubkey: string;
  amount: string;
}): string {
  return [
    "Frani Mint auction bid v1",
    `Listing: ${input.listingId}`,
    `Bidder: ${input.bidderPubkey}`,
    `Amount: ${input.amount} UCT`,
    "A winning bid authorizes the settlement of this auction at or above the reserve price.",
  ].join("\n");
}

export function buildOfferAcceptMessage(input: {
  offerId: string;
  nftId: string;
  sellerPubkey: string;
  price: string;
}): string {
  return [
    "Frani Mint offer acceptance v1",
    `Offer: ${input.offerId}`,
    `Asset: ${input.nftId}`,
    `Seller: ${input.sellerPubkey}`,
    `Price: ${input.price} UCT`,
    "Accepting this offer authorizes a transfer of the asset to the bidder once payment settles.",
  ].join("\n");
}

export function buildListingMessage(input: {
  listingId: string;
  nftId: string;
  sellerPubkey: string;
  saleType: "fixed" | "auction";
  price: string;
  reservePrice?: string | null;
  buyoutPrice?: string | null;
  minIncrement?: string | null;
  listedAt: string;
  expiresAt?: string | null;
}): string {
  return [
    "Frani Mint listing authorization v1",
    `Listing: ${input.listingId}`,
    `Asset: ${input.nftId}`,
    `Seller: ${input.sellerPubkey}`,
    `Sale Type: ${input.saleType}`,
    `Price: ${input.price} UCT`,
    `Reserve Price: ${input.reservePrice ? `${input.reservePrice} UCT` : "None"}`,
    `Buyout Price: ${input.buyoutPrice ? `${input.buyoutPrice} UCT` : "None"}`,
    `Minimum Increment: ${input.minIncrement ? `${input.minIncrement} UCT` : "None"}`,
    `Listed At: ${input.listedAt}`,
    `Expires At: ${input.expiresAt ?? "No expiry"}`,
    "This signature authorizes the marketplace to settle a sale on these exact terms.",
  ].join("\n");
}

export function buildMintMessage(input: {
  draftId: string;
  creatorPubkey: string;
  collectionId: string;
  name: string;
  editionSize: number;
  mediaHash: string;
  metadataHash: string;
  createdAt: string;
}): string {
  return [
    "Frani Mint creation authorization v1",
    `Draft: ${input.draftId}`,
    `Creator: ${input.creatorPubkey}`,
    `Collection: ${input.collectionId}`,
    `Title: ${input.name}`,
    `Edition Size: ${input.editionSize}`,
    `Media Hash: ${input.mediaHash}`,
    `Metadata Hash: ${input.metadataHash}`,
    `Created At: ${input.createdAt}`,
    "This signature attests that the creator authorizes this work and its metadata.",
  ].join("\n");
}

export interface SettlementProofLeg {
  role: string;
  amountBase: string;
  recipientAddress: string;
  transferId: string;
  status: string;
}

export function buildOrderSettlementMessage(input: {
  orderId: string;
  nftId: string;
  priceBase: string;
  legs: SettlementProofLeg[];
}): string {
  const proof = input.legs
    .map(
      (leg) =>
        `${leg.role}:${leg.amountBase}:${leg.recipientAddress}:${leg.transferId}:${leg.status}`
    )
    .join("|");
  return [
    "Frani Mint payment settlement v1",
    `Order: ${input.orderId}`,
    `Asset: ${input.nftId}`,
    `Price Base Units: ${input.priceBase}`,
    `Payment Legs: ${proof}`,
    "This signature confirms that the buyer submitted the listed UCT transfers for this order.",
  ].join("\n");
}

export function buildTransferAuthorizationMessage(input: {
  nftId: string;
  fromPubkey: string;
  toPubkey: string;
  orderId: string;
}): string {
  return [
    "Frani Mint ownership transfer v1",
    `Asset: ${input.nftId}`,
    `From: ${input.fromPubkey}`,
    `To: ${input.toPubkey}`,
    `Order: ${input.orderId}`,
  ].join("\n");
}
