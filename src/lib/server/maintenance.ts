import { expireFixedListings, settleDueAuctions } from "@/lib/server/listings";
import { expireOffers } from "@/lib/server/offers";
import { expireOrders } from "@/lib/server/orders";

let lastRun = 0;
const THROTTLE_MS = 8_000;

/**
 * Advance time-based state: unpaid checkouts expire, auctions settle, fixed
 * listings reach their end date, and stale offers close. Safe to call from any
 * read path; a short in-process throttle keeps hot routes inexpensive.
 */
export async function runMaintenance(options?: { force?: boolean }): Promise<{
  orders: number;
  listings: number;
  offers: number;
  auctions: number;
}> {
  const now = Date.now();
  if (!options?.force && now - lastRun < THROTTLE_MS) {
    return { orders: 0, listings: 0, offers: 0, auctions: 0 };
  }
  lastRun = now;
  const orders = await expireOrders();
  const listings = await expireFixedListings();
  const auctions = await settleDueAuctions();
  const offers = await expireOffers();
  return { orders, listings, offers, auctions };
}

export function resetMaintenanceThrottleForTests(): void {
  lastRun = 0;
}
