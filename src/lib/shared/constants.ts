/**
 * Product-wide constants shared by the browser and the server.
 */

export const APP_NAME = "Frani Mint";
export const APP_TAGLINE = "Collectible art with verifiable provenance on Unicity.";
export const APP_DESCRIPTION =
  "Frani Mint is a self-custodial studio and marketplace for digital collectibles on Unicity, built for collectors and autonomous agents. Create collections, mint signed works, run auctions, settle every sale in UCT, and verify provenance offline.";

export const APP_URL =
  process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || "https://frani-mint.vercel.app";

export const UNICITY_NETWORK = "testnet2" as const;
export const UNICITY_NETWORK_ID = 4;
export const UCT_COIN_ID =
  "f581d30f593e4b369d684a4563b5246f07b1d265f7178a2c0a82b81f39c24dc0";
export const UCT_DECIMALS = 18;
export const UCT_SYMBOL = "UCT";

export const ORACLE_API_KEY =
  process.env.NEXT_PUBLIC_UNICITY_ORACLE_KEY ||
  "sk_ddc3cfcc001e4a28ac3fad7407f99590";
export const WALLET_API_URL =
  process.env.NEXT_PUBLIC_UNICITY_WALLET_API || "https://wallet-api.unicity.network";

export const COLLECTION_CATEGORIES = [
  "Art",
  "Generative",
  "Photography",
  "Illustration",
  "Music",
  "Moving Image",
  "Collectibles",
  "Agent assets",
  "Experimental",
] as const;

export type CollectionCategory = (typeof COLLECTION_CATEGORIES)[number];

export const GENERATIVE_STYLES = [
  { id: "meridian", label: "Meridian", description: "Layered arcs that gather light like a quiet horizon." },
  { id: "strata", label: "Strata", description: "Mineral bands and soft ridges shaped by a single seed." },
  { id: "aperture", label: "Aperture", description: "Concentric rings and a luminous core suspended in deep space." },
  { id: "bloom", label: "Bloom", description: "Organic petals opening around an off-center point of light." },
  { id: "signal", label: "Signal", description: "A precise field of pulses, waves, and calibrated interference." },
  { id: "obsidian", label: "Obsidian", description: "Architectural facets and restrained geometry in low light." },
] as const;

export type GenerativeStyle = (typeof GENERATIVE_STYLES)[number]["id"];

export const GENERATIVE_PALETTES = [
  { id: "champagne", label: "Champagne", colors: ["#f0e2c4", "#c9ab72", "#6f5631", "#15110b"] },
  { id: "ember", label: "Ember", colors: ["#ffd7a8", "#f28b50", "#9f3d32", "#1b0d0d"] },
  { id: "tide", label: "Tide", colors: ["#d9f1ee", "#68b8b2", "#28636d", "#091418"] },
  { id: "moss", label: "Moss", colors: ["#e2e8c9", "#9fae72", "#4d6144", "#0e130d"] },
  { id: "dusk", label: "Dusk", colors: ["#eadcf3", "#b494d2", "#5c477f", "#110d19"] },
  { id: "mono", label: "Monochrome", colors: ["#f5f2ea", "#b8b3a7", "#56534d", "#0c0c0c"] },
] as const;

export type GenerativePaletteId = (typeof GENERATIVE_PALETTES)[number]["id"];

export const MAX_EDITION_SIZE = 50;
export const DEFAULT_ROYALTY_BPS = 500;
export const MAX_ROYALTY_BPS = 1500;
export const MAX_TRAITS = 12;
export const MAX_MEDIA_BYTES = 3 * 1024 * 1024;
export const MAX_IMAGE_DIMENSION = 1600;

export const RESERVED_HANDLES = new Set([
  "admin",
  "administrator",
  "api",
  "market",
  "explore",
  "assets",
  "asset",
  "collections",
  "collection",
  "creators",
  "creator",
  "studio",
  "create",
  "verify",
  "docs",
  "documentation",
  "terms",
  "privacy",
  "login",
  "logout",
  "settings",
  "activity",
  "auctions",
  "auction",
  "watchlist",
  "about",
  "support",
  "help",
  "franimint",
  "frani",
  "unicity",
  "official",
  "genesis",
]);

export const LISTING_DURATIONS = [
  { value: "1", label: "1 day" },
  { value: "3", label: "3 days" },
  { value: "7", label: "7 days" },
  { value: "14", label: "14 days" },
  { value: "30", label: "30 days" },
  { value: "0", label: "Until sold" },
] as const;

export const AUCTION_DURATIONS = [
  { value: "12", label: "12 hours" },
  { value: "24", label: "24 hours" },
  { value: "48", label: "48 hours" },
  { value: "72", label: "3 days" },
  { value: "168", label: "7 days" },
] as const;

export const OFFER_DURATIONS = [
  { value: "24", label: "24 hours" },
  { value: "72", label: "3 days" },
  { value: "168", label: "7 days" },
] as const;

export const AUCTION_EXTENSION_WINDOW_MS = 5 * 60 * 1000;
export const AUCTION_EXTENSION_MS = 5 * 60 * 1000;
export const ORDER_PAYMENT_WINDOW_MS = 20 * 60 * 1000;
export const OFFER_PAYMENT_WINDOW_MS = 24 * 60 * 60 * 1000;
export const AUCTION_PAYMENT_WINDOW_MS = 24 * 60 * 60 * 1000;
export const AUCTION_WINNER_PAYMENT_WINDOW_MS = 24 * 60 * 60 * 1000;

export const SESSION_COOKIE = "fm_session";
export const CSRF_COOKIE = "fm_csrf";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;
export const AUTH_NONCE_TTL_MS = 5 * 60 * 1000;

export const STUDIO_TABS = ["collection", "listings", "offers", "sales", "collections", "activity"] as const;
export type StudioTab = (typeof STUDIO_TABS)[number];

export const ACTIVITY_TYPES = [
  "mint",
  "list",
  "relist",
  "sale",
  "purchase",
  "offer",
  "offer_accepted",
  "offer_rejected",
  "bid",
  "auction_ended",
  "transfer",
] as const;

export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export const PLATFORM_FEE_BPS = (() => {
  const raw = Number(process.env.NEXT_PUBLIC_PLATFORM_FEE_BPS ?? "0");
  if (!Number.isFinite(raw) || raw < 0) return 0;
  return Math.min(500, Math.floor(raw));
})();
