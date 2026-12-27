import type { PaymentLeg } from "@/lib/shared/money";

export type { PaymentLeg };

export type MediaType = "image" | "generative" | "ai" | "video" | "audio";
export type SaleType = "fixed" | "auction";
export type ListingStatus =
  | "active"
  | "pending_payment"
  | "sold"
  | "cancelled"
  | "expired"
  | "ended_unsold";
export type OfferStatus =
  | "pending"
  | "accepted"
  | "rejected"
  | "withdrawn"
  | "expired"
  | "completed"
  | "cancelled";
export type OrderStatus = "awaiting_payment" | "completed" | "cancelled" | "expired";
export type OrderSource = "listing" | "offer" | "auction" | "buyout";

export interface Trait {
  traitType: string;
  value: string;
}

export interface AccountLite {
  chainPubkey: string;
  directAddress: string;
  handle: string;
  displayName: string;
  avatarUrl?: string | null;
  verified?: boolean;
}

export interface AccountPublic extends AccountLite {
  bio: string;
  bannerUrl?: string | null;
  website?: string | null;
  xHandle?: string | null;
  verified: boolean;
  onboarded: boolean;
  createdAt: string;
}

export interface AccountProfile extends AccountPublic {
  stats: {
    created: number;
    collected: number;
    listed: number;
    sales: number;
    volume: string;
    followers: number;
    following: number;
  };
  isFollowing: boolean;
  isSelf: boolean;
  collections: CollectionCard[];
}

export interface CollectionStats {
  items: number;
  owners: number;
  listed: number;
  floorPrice: string | null;
  volume: string;
  bestOffer: string | null;
  royaltyBps: number;
}

export interface CollectionCard {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  creatorPubkey: string;
  creatorAddress: string;
  creatorHandle: string;
  creatorName: string;
  creatorAvatarUrl?: string | null;
  creatorVerified: boolean;
  avatarUrl?: string | null;
  coverUrl?: string | null;
  royaltyBps: number;
  verified: boolean;
  website?: string | null;
  xHandle?: string | null;
  createdAt: string;
  stats: CollectionStats;
}

export interface CollectionDetail extends CollectionCard {
  traits: Array<{ traitType: string; values: Array<{ value: string; count: number }> }>;
  isFollowingCreator: boolean;
}

export interface ListingPublic {
  id: string;
  nftId: string;
  sellerPubkey: string;
  sellerAddress: string;
  sellerHandle?: string;
  sellerName?: string;
  sellerVerified?: boolean;
  saleType: SaleType;
  price: string;
  /** Whether the auction has a private reserve; the amount itself is never exposed publicly. */
  hasReserve: boolean;
  buyoutPrice?: string | null;
  minIncrement?: string | null;
  minNextBid?: string | null;
  status: ListingStatus;
  listedAt: string;
  expiresAt?: string | null;
  endedAt?: string | null;
  buyerPubkey?: string | null;
  buyerAddress?: string | null;
  soldAt?: string | null;
  soldPrice?: string | null;
  highestBidId?: string | null;
  highestBidPrice?: string | null;
  highestBidderPubkey?: string | null;
  bidCount: number;
  reserveMet: boolean;
  royaltyBps: number;
  source: string;
  orderId?: string | null;
  /** Price of the checkout currently reserving this listing, when one exists. */
  orderPrice?: string | null;
}

export interface BidPublic {
  id: string;
  listingId: string;
  bidderPubkey: string;
  bidderAddress: string;
  bidderHandle?: string;
  bidderName?: string;
  bidderAvatarUrl?: string | null;
  amount: string;
  createdAt: string;
}

export interface OfferPublic {
  id: string;
  nftId: string;
  listingId?: string | null;
  bidderPubkey: string;
  bidderAddress: string;
  bidderHandle?: string;
  bidderName?: string;
  bidderAvatarUrl?: string | null;
  price: string;
  message: string;
  status: OfferStatus;
  expiresAt: string;
  acceptSignature?: string | null;
  orderId?: string | null;
  createdAt: string;
  updatedAt: string;
  nft?: NftCardData;
  role?: "received" | "sent";
}

export interface OfferWithNft extends OfferPublic {
  nft: NftCardData;
  role: "received" | "sent";
}

export interface NftCardData {
  id: string;
  tokenId: string;
  name: string;
  description: string;
  collectionId: string;
  collectionSlug: string;
  collectionName: string;
  collectionVerified: boolean;
  creatorPubkey: string;
  creatorAddress: string;
  creatorHandle: string;
  creatorName: string;
  creatorAvatarUrl?: string | null;
  creatorVerified: boolean;
  ownerPubkey: string;
  ownerAddress: string;
  ownerHandle: string;
  ownerName: string;
  ownerAvatarUrl?: string | null;
  ownerVerified: boolean;
  mediaType: MediaType;
  imageUrl?: string | null;
  animationUrl?: string | null;
  artSeed?: number | null;
  artStyle?: string | null;
  artPalette?: string | null;
  mediaHash: string;
  metadataHash: string;
  editionNumber: number;
  editionSize: number;
  royaltyBps: number;
  traits: Trait[];
  mintedAt: string;
  status: string;
  featured: boolean;
  lastSalePrice?: string | null;
  lastSaleAt?: string | null;
  listing?: ListingPublic | null;
  offersCount?: number;
  highestOffer?: string | null;
  favoriteCount?: number;
  isFavorite?: boolean;
  views?: number;
}

export interface NftDetail extends NftCardData {
  collection: CollectionCard;
  creator: AccountLite & { bio?: string };
  owner: AccountLite & { bio?: string };
  bids: BidPublic[];
  offers: OfferPublic[];
  listingHistory: ListingPublic[];
  activity: ActivityItem[];
  transfers: TransferRecord[];
  related: NftCardData[];
  certificateAvailable: boolean;
}

export interface TransferRecord {
  id: string;
  nftId: string;
  fromPubkey?: string | null;
  fromAddress?: string | null;
  fromHandle?: string | null;
  toPubkey: string;
  toAddress: string;
  toHandle?: string | null;
  price?: string | null;
  orderId?: string | null;
  txRef: string;
  createdAt: string;
}

export interface ActivityItem {
  id: string;
  type: string;
  at: string;
  actor?: {
    pubkey?: string | null;
    address?: string | null;
    handle?: string | null;
    displayName?: string | null;
  } | null;
  nft?: {
    id: string;
    name: string;
    imageUrl?: string | null;
    animationUrl?: string | null;
    mediaType: MediaType;
    artSeed?: number | null;
    artStyle?: string | null;
    artPalette?: string | null;
  } | null;
  collection?: { slug: string; name: string; verified?: boolean } | null;
  price?: string | null;
  title: string;
  detail: string;
  href?: string | null;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  href?: string | null;
  readAt?: string | null;
  createdAt: string;
}

export interface OrderPublic {
  id: string;
  nftId: string;
  nft?: NftCardData;
  collectionId: string;
  sellerPubkey: string;
  sellerAddress: string;
  sellerHandle?: string;
  sellerName?: string;
  buyerPubkey: string;
  buyerAddress: string;
  buyerHandle?: string;
  buyerName?: string;
  source: OrderSource;
  sourceId?: string | null;
  price: string;
  priceBase: string;
  royaltyBps: number;
  creatorPubkey: string;
  creatorAddress: string;
  legs: PaymentLeg[];
  status: OrderStatus;
  paymentDeadline: string;
  paymentProof?: unknown;
  buyerSignature?: string | null;
  transactionRef?: string | null;
  paidAt?: string | null;
  completedAt?: string | null;
  createdAt: string;
  role?: "buyer" | "seller";
}

export interface StudioData {
  account: AccountPublic;
  stats: {
    portfolioFloor: string;
    minted: number;
    owned: number;
    activeListings: number;
    liveAuctions: number;
    offersReceived: number;
    offersSent: number;
    totalSales: string;
    totalPurchases: string;
    royaltiesEarned: string;
    pendingPayments: number;
  };
  owned: NftCardData[];
  listings: Array<ListingPublic & { nft: NftCardData; order?: OrderPublic | null }>;
  receivedOffers: OfferWithNft[];
  sentOffers: OfferWithNft[];
  orders: OrderPublic[];
  collections: CollectionCard[];
  activity: ActivityItem[];
  favorites: NftCardData[];
  notifications: NotificationItem[];
}

export interface PlatformStats {
  works: number;
  collections: number;
  creators: number;
  owners: number;
  activeListings: number;
  liveAuctions: number;
  sales: number;
  volume: string;
  volume7d: string;
  volume30d: string;
  volumeSeries: Array<{ date: string; volume: string; sales: number }>;
  floor?: string | null;
}

export interface HomeData {
  stats: PlatformStats;
  featured: NftCardData[];
  auctions: Array<NftCardData & { listing: ListingPublic }>;
  collections: CollectionCard[];
  creators: Array<AccountLite & { stats: { created: number; volume: string; followers: number } }>;
  activity: ActivityItem[];
  recent: NftCardData[];
}

export interface CertificatePayload {
  version: "franimint-cert/1";
  network: "testnet2";
  issuedAt: string;
  subject: {
    nftId: string;
    tokenId: string;
    name: string;
    description: string;
    collectionId: string;
    collectionName: string;
    editionNumber: number;
    editionSize: number;
    mediaType: MediaType;
    mediaHash: string;
    metadataHash: string;
    metadata: Record<string, unknown>;
    traits: Trait[];
    mintedAt: string;
  };
  creator: {
    chainPubkey: string;
    directAddress: string;
    handle: string;
    signature: string;
    manifest: string;
  };
  ownership: {
    currentOwner: {
      chainPubkey: string;
      directAddress: string;
      handle: string;
    };
    transfers: Array<{
      id: string;
      from: string | null;
      to: string;
      price: string | null;
      txRef: string;
      authorizationSignature: string | null;
      paymentSignature: string | null;
      registrySignature: string | null;
      at: string;
    }>;
  };
  registry: {
    name: string;
    publicKey: string;
    version: string;
    signature: string;
  };
}

export interface VerifyResult {
  valid: boolean;
  registryValid: boolean;
  creatorSignatureValid: boolean;
  hashesValid: boolean;
  current: boolean;
  errors: string[];
  certificate?: CertificatePayload;
  subject?: CertificatePayload["subject"];
}

export interface ApiError {
  error: string;
  code?: string;
  details?: unknown;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
}

export interface SearchResult {
  nfts: NftCardData[];
  collections: CollectionCard[];
  accounts: AccountLite[];
}

export interface RegistryInfo {
  name: string;
  publicKey: string;
  network: string;
  version: string;
  certificateVersion: string;
}
