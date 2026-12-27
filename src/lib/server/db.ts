import { createClient, type Client, type InArgs, type InStatement, type ResultSet, type Row } from "@libsql/client";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

let client: Client | null = null;
let schemaPromise: Promise<void> | null = null;

function resolveDatabaseConfig(): { url: string; authToken?: string } {
  const remote = process.env.TURSO_DATABASE_URL;
  if (remote) {
    return { url: remote, authToken: process.env.TURSO_AUTH_TOKEN };
  }
  const explicit = process.env.FRANI_DATABASE_URL;
  if (explicit) return { url: explicit };
  const filePath = path.join(process.cwd(), ".data", "frani-mint.db");
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  return { url: `file:${filePath}` };
}

export function getDb(): Client {
  if (!client) {
    const config = resolveDatabaseConfig();
    client = createClient(config);
  }
  return client;
}

export async function ensureSchema(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      const db = getDb();
      await db.executeMultiple(SCHEMA);
      // Additive migrations for registries created before a column existed.
      const migrations = ["ALTER TABLE fm_orders ADD COLUMN listing_id TEXT"];
      for (const sql of migrations) {
        try {
          await db.execute(sql);
        } catch {
          /* column already exists */
        }
      }
    })();
  }
  return schemaPromise;
}

/** Test helper: close and reopen the connection against a new URL. */
export function resetDbForTests(): void {
  try {
    client?.close();
  } catch {
    /* ignore */
  }
  client = null;
  schemaPromise = null;
}

export async function dbQuery<T = Record<string, unknown>>(sql: string, args: InArgs = []): Promise<T[]> {
  await ensureSchema();
  const result = await getDb().execute({ sql, args });
  return result.rows as unknown as T[];
}

export async function dbOne<T = Record<string, unknown>>(
  sql: string,
  args: InArgs = []
): Promise<T | null> {
  const rows = await dbQuery<T>(sql, args);
  return rows[0] ?? null;
}

export async function dbRun(sql: string, args: InArgs = []): Promise<ResultSet> {
  await ensureSchema();
  return getDb().execute({ sql, args });
}

export async function dbBatch(statements: InStatement[]): Promise<ResultSet[]> {
  await ensureSchema();
  return getDb().batch(statements, "write");
}

export function rowValue(row: Row | Record<string, unknown>, key: string): unknown {
  return (row as Record<string, unknown>)[key];
}

export function str(row: Row | Record<string, unknown>, key: string, fallback = ""): string {
  const value = rowValue(row, key);
  if (value == null) return fallback;
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "bigint") return String(value);
  return fallback;
}

export function optStr(row: Row | Record<string, unknown>, key: string): string | null {
  const value = rowValue(row, key);
  return value == null || value === "" ? null : String(value);
}

export function num(row: Row | Record<string, unknown>, key: string, fallback = 0): number {
  const value = rowValue(row, key);
  if (value == null) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function bool(row: Row | Record<string, unknown>, key: string): boolean {
  const value = rowValue(row, key);
  return value === 1 || value === true || value === "1" || value === "true";
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function newId(prefix: string, bytes = 8): string {
  return `${prefix}_${crypto.randomBytes(bytes).toString("hex").slice(0, bytes * 2)}`;
}

export function newNonce(): string {
  return crypto.randomBytes(24).toString("hex");
}

export function jsonOr<T>(value: unknown, fallback: T): T {
  if (typeof value !== "string" || !value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS fm_accounts (
  chain_pubkey TEXT PRIMARY KEY,
  direct_address TEXT NOT NULL,
  handle TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  avatar_url TEXT,
  banner_url TEXT,
  website TEXT,
  x_handle TEXT,
  verified INTEGER NOT NULL DEFAULT 0,
  onboarded INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_fm_accounts_handle ON fm_accounts(handle);
CREATE INDEX IF NOT EXISTS idx_fm_accounts_verified ON fm_accounts(verified);

CREATE TABLE IF NOT EXISTS fm_auth_nonces (
  nonce TEXT PRIMARY KEY,
  chain_pubkey TEXT NOT NULL,
  direct_address TEXT NOT NULL,
  message TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  consumed_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_fm_auth_nonces_expiry ON fm_auth_nonces(expires_at);

CREATE TABLE IF NOT EXISTS fm_media (
  id TEXT PRIMARY KEY,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  width INTEGER,
  height INTEGER,
  blur_data_url TEXT,
  data BLOB NOT NULL,
  created_by TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS fm_collections (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Art',
  creator_pubkey TEXT NOT NULL,
  creator_address TEXT NOT NULL,
  avatar_url TEXT,
  cover_url TEXT,
  royalty_bps INTEGER NOT NULL DEFAULT 500,
  verified INTEGER NOT NULL DEFAULT 0,
  website TEXT,
  x_handle TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_fm_collections_creator ON fm_collections(creator_pubkey);
CREATE INDEX IF NOT EXISTS idx_fm_collections_created ON fm_collections(created_at);

CREATE TABLE IF NOT EXISTS fm_nfts (
  id TEXT PRIMARY KEY,
  token_id TEXT NOT NULL UNIQUE,
  collection_id TEXT NOT NULL,
  creator_pubkey TEXT NOT NULL,
  creator_address TEXT NOT NULL,
  owner_pubkey TEXT NOT NULL,
  owner_address TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  edition_number INTEGER NOT NULL DEFAULT 1,
  edition_size INTEGER NOT NULL DEFAULT 1,
  media_type TEXT NOT NULL,
  image_url TEXT,
  animation_url TEXT,
  art_seed INTEGER,
  art_style TEXT,
  art_palette TEXT,
  media_hash TEXT NOT NULL,
  metadata_hash TEXT NOT NULL,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  royalty_bps INTEGER NOT NULL DEFAULT 500,
  traits_json TEXT NOT NULL DEFAULT '[]',
  minted_at TEXT NOT NULL,
  mint_signature TEXT NOT NULL,
  mint_manifest_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  last_sale_price TEXT,
  last_sale_at TEXT,
  featured INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_fm_nfts_collection ON fm_nfts(collection_id, status, created_at);
CREATE INDEX IF NOT EXISTS idx_fm_nfts_creator ON fm_nfts(creator_pubkey, created_at);
CREATE INDEX IF NOT EXISTS idx_fm_nfts_owner ON fm_nfts(owner_pubkey, created_at);
CREATE INDEX IF NOT EXISTS idx_fm_nfts_created ON fm_nfts(status, created_at);
CREATE INDEX IF NOT EXISTS idx_fm_nfts_featured ON fm_nfts(featured, created_at);

CREATE TABLE IF NOT EXISTS fm_nft_traits (
  nft_id TEXT NOT NULL,
  trait_type TEXT NOT NULL,
  value TEXT NOT NULL,
  PRIMARY KEY (nft_id, trait_type)
);
CREATE INDEX IF NOT EXISTS idx_fm_nft_traits_lookup ON fm_nft_traits(trait_type, value);
CREATE INDEX IF NOT EXISTS idx_fm_nft_traits_value ON fm_nft_traits(value);

CREATE TABLE IF NOT EXISTS fm_mint_drafts (
  id TEXT PRIMARY KEY,
  chain_pubkey TEXT NOT NULL,
  direct_address TEXT NOT NULL,
  collection_id TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  manifest_json TEXT NOT NULL,
  message TEXT NOT NULL,
  media_hash TEXT NOT NULL,
  metadata_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  consumed_at TEXT,
  result_json TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS fm_listing_drafts (
  id TEXT PRIMARY KEY,
  chain_pubkey TEXT NOT NULL,
  direct_address TEXT NOT NULL,
  nft_id TEXT NOT NULL,
  sale_type TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  manifest_json TEXT NOT NULL,
  message TEXT NOT NULL,
  listed_at TEXT NOT NULL,
  listing_expires_at TEXT,
  draft_expires_at TEXT NOT NULL,
  consumed_at TEXT,
  result_json TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS fm_listings (
  id TEXT PRIMARY KEY,
  nft_id TEXT NOT NULL,
  seller_pubkey TEXT NOT NULL,
  seller_address TEXT NOT NULL,
  sale_type TEXT NOT NULL,
  price TEXT NOT NULL,
  reserve_price TEXT,
  buyout_price TEXT,
  min_increment TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  listed_at TEXT NOT NULL,
  expires_at TEXT,
  ended_at TEXT,
  buyer_pubkey TEXT,
  buyer_address TEXT,
  sold_at TEXT,
  sold_price TEXT,
  highest_bid_id TEXT,
  highest_bid_price TEXT,
  highest_bidder_pubkey TEXT,
  bid_count INTEGER NOT NULL DEFAULT 0,
  reserve_met INTEGER NOT NULL DEFAULT 0,
  royalty_bps INTEGER NOT NULL DEFAULT 0,
  listing_signature TEXT,
  listing_manifest_json TEXT,
  order_id TEXT,
  source TEXT NOT NULL DEFAULT 'listing',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_fm_listings_active_nft ON fm_listings(nft_id) WHERE status IN ('active', 'pending_payment');
CREATE INDEX IF NOT EXISTS idx_fm_listings_status ON fm_listings(status, sale_type, created_at);
CREATE INDEX IF NOT EXISTS idx_fm_listings_seller ON fm_listings(seller_pubkey, created_at);
CREATE INDEX IF NOT EXISTS idx_fm_listings_expiry ON fm_listings(status, expires_at);

CREATE TABLE IF NOT EXISTS fm_bids (
  id TEXT PRIMARY KEY,
  listing_id TEXT NOT NULL,
  bidder_pubkey TEXT NOT NULL,
  bidder_address TEXT NOT NULL,
  amount TEXT NOT NULL,
  signature TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_fm_bids_listing ON fm_bids(listing_id, created_at);
CREATE INDEX IF NOT EXISTS idx_fm_bids_bidder ON fm_bids(bidder_pubkey, created_at);

CREATE TABLE IF NOT EXISTS fm_offers (
  id TEXT PRIMARY KEY,
  nft_id TEXT NOT NULL,
  listing_id TEXT,
  bidder_pubkey TEXT NOT NULL,
  bidder_address TEXT NOT NULL,
  price TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  expires_at TEXT NOT NULL,
  accept_signature TEXT,
  order_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_fm_offers_nft ON fm_offers(nft_id, status, created_at);
CREATE INDEX IF NOT EXISTS idx_fm_offers_bidder ON fm_offers(bidder_pubkey, status, created_at);
CREATE INDEX IF NOT EXISTS idx_fm_offers_status ON fm_offers(status, expires_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_fm_offers_pending_unique ON fm_offers(nft_id, bidder_pubkey) WHERE status = 'pending';

CREATE TABLE IF NOT EXISTS fm_orders (
  id TEXT PRIMARY KEY,
  nft_id TEXT NOT NULL,
  collection_id TEXT NOT NULL,
  seller_pubkey TEXT NOT NULL,
  seller_address TEXT NOT NULL,
  buyer_pubkey TEXT NOT NULL,
  buyer_address TEXT NOT NULL,
  source TEXT NOT NULL,
  source_id TEXT,
  listing_id TEXT,
  price TEXT NOT NULL,
  price_base TEXT NOT NULL,
  royalty_bps INTEGER NOT NULL DEFAULT 0,
  creator_pubkey TEXT NOT NULL,
  creator_address TEXT NOT NULL,
  legs_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'awaiting_payment',
  payment_deadline TEXT NOT NULL,
  payment_proof_json TEXT,
  buyer_signature TEXT,
  transaction_ref TEXT,
  paid_at TEXT,
  completed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_fm_orders_active_nft ON fm_orders(nft_id) WHERE status = 'awaiting_payment';
CREATE TABLE IF NOT EXISTS fm_payment_proofs (
  transfer_id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  role TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_fm_payment_proofs_order ON fm_payment_proofs(order_id);
CREATE INDEX IF NOT EXISTS idx_fm_orders_buyer ON fm_orders(buyer_pubkey, status, created_at);
CREATE INDEX IF NOT EXISTS idx_fm_orders_seller ON fm_orders(seller_pubkey, status, created_at);
CREATE INDEX IF NOT EXISTS idx_fm_orders_status ON fm_orders(status, payment_deadline);

CREATE TABLE IF NOT EXISTS fm_transfers (
  id TEXT PRIMARY KEY,
  nft_id TEXT NOT NULL,
  from_pubkey TEXT,
  from_address TEXT,
  to_pubkey TEXT NOT NULL,
  to_address TEXT NOT NULL,
  price TEXT,
  order_id TEXT,
  authorization_signature TEXT,
  payment_signature TEXT,
  registry_signature TEXT,
  tx_ref TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_fm_transfers_nft ON fm_transfers(nft_id, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_fm_transfers_order ON fm_transfers(order_id) WHERE order_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS fm_activity (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  at TEXT NOT NULL,
  actor_pubkey TEXT,
  actor_address TEXT,
  actor_handle TEXT,
  nft_id TEXT,
  collection_id TEXT,
  listing_id TEXT,
  offer_id TEXT,
  order_id TEXT,
  price TEXT,
  title TEXT NOT NULL,
  detail TEXT NOT NULL,
  meta_json TEXT
);
CREATE INDEX IF NOT EXISTS idx_fm_activity_at ON fm_activity(at DESC);
CREATE INDEX IF NOT EXISTS idx_fm_activity_type ON fm_activity(type, at DESC);
CREATE INDEX IF NOT EXISTS idx_fm_activity_nft ON fm_activity(nft_id, at DESC);
CREATE INDEX IF NOT EXISTS idx_fm_activity_actor ON fm_activity(actor_pubkey, at DESC);
CREATE INDEX IF NOT EXISTS idx_fm_activity_collection ON fm_activity(collection_id, at DESC);

CREATE TABLE IF NOT EXISTS fm_notifications (
  id TEXT PRIMARY KEY,
  account_pubkey TEXT NOT NULL,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  href TEXT,
  read_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_fm_notifications_account ON fm_notifications(account_pubkey, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_fm_notifications_unread ON fm_notifications(account_pubkey, read_at);

CREATE TABLE IF NOT EXISTS fm_follows (
  follower_pubkey TEXT NOT NULL,
  following_pubkey TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (follower_pubkey, following_pubkey)
);
CREATE INDEX IF NOT EXISTS idx_fm_follows_following ON fm_follows(following_pubkey);

CREATE TABLE IF NOT EXISTS fm_favorites (
  account_pubkey TEXT NOT NULL,
  nft_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (account_pubkey, nft_id)
);
CREATE INDEX IF NOT EXISTS idx_fm_favorites_nft ON fm_favorites(nft_id);

CREATE TABLE IF NOT EXISTS fm_image_generations (
  id TEXT PRIMARY KEY,
  account_pubkey TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  model TEXT NOT NULL,
  cost_usd REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_fm_image_generations_account ON fm_image_generations(account_pubkey, created_at);
CREATE INDEX IF NOT EXISTS idx_fm_image_generations_ip ON fm_image_generations(ip_hash, created_at);
`;
