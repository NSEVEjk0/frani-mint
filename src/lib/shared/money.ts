/**
 * UCT arithmetic. All monetary values are handled as integer base units
 * (18 decimal places) and formatted for display only at the edges.
 */

export const UCT_DECIMALS = 18;
export const UCT_BASE = 10n ** 18n;
export const MAX_PRICE_DECIMALS = 6;

const WHOLE_RE = /^(?:0|[1-9]\d*)(?:\.\d{1,6})?$/;

/** Normalize a whole-UCT input string, or return null if it is not valid. */
export function normalizeUctInput(input: string): string | null {
  const value = String(input ?? "").trim();
  if (!WHOLE_RE.test(value)) return null;
  const [whole, frac = ""] = value.split(".");
  const trimmed = frac.replace(/0+$/, "");
  return trimmed ? `${whole}.${trimmed}` : whole;
}

/** Parse a whole-UCT decimal string into integer base units. */
export function toBaseUnits(input: string): bigint {
  const value = String(input ?? "").trim();
  // Internal values (balances, royalty splits) may carry up to 18 decimal
  // places; user input validation still restricts prices to six.
  if (!/^(?:0|[1-9]\d*)(?:\.\d{1,18})?$/.test(value)) throw new Error("Invalid UCT amount");
  const [whole, frac = ""] = value.split(".");
  return BigInt(whole) * UCT_BASE + BigInt(frac.padEnd(UCT_DECIMALS, "0"));
}

/** Format integer base units as a canonical whole-UCT decimal string. */
export function fromBaseUnits(base: bigint | string): string {
  let value: bigint;
  try {
    value = BigInt(base);
  } catch {
    return "0";
  }
  if (value < 0n) value = 0n;
  const whole = value / UCT_BASE;
  const frac = (value % UCT_BASE).toString().padStart(UCT_DECIMALS, "0").replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : whole.toString();
}

/** Round a base-unit value down to a readable whole-UCT string. */
export function fromBaseUnitsDisplay(base: bigint | string, maxDecimals = 4): string {
  const value = fromBaseUnits(base);
  if (!value.includes(".")) return value;
  const [whole, frac] = value.split(".");
  const cut = frac.slice(0, maxDecimals).replace(/0+$/, "");
  return cut ? `${whole}.${cut}` : whole;
}

export function subtractBase(a: bigint, b: bigint): bigint {
  return a > b ? a - b : 0n;
}

/** Basis points of an amount, rounded down to the smallest unit. */
export function bpsOf(amountBase: bigint, bps: number): bigint {
  if (bps <= 0 || amountBase <= 0n) return 0n;
  return (amountBase * BigInt(Math.floor(bps))) / 10_000n;
}

/** Compare two whole-UCT decimal strings numerically without floating point. */
export function compareUct(a: string, b: string): number {
  let left: bigint;
  let right: bigint;
  try {
    left = toBaseUnits(a);
    right = toBaseUnits(b);
  } catch {
    return 0;
  }
  return left === right ? 0 : left > right ? 1 : -1;
}

/** Human display such as "12.5 UCT". */
export function formatUct(amount: string | null | undefined, options?: { compact?: boolean }): string {
  if (amount == null || amount === "") return "—";
  let base: bigint;
  try {
    base = toBaseUnits(amount);
  } catch {
    return "—";
  }
  if (options?.compact && base >= 1_000_000n * UCT_BASE) {
    const whole = Number(base / UCT_BASE);
    if (whole >= 1_000_000) return `${(whole / 1_000_000).toFixed(1)}M UCT`;
    if (whole >= 1_000) return `${(whole / 1_000).toFixed(1)}K UCT`;
  }
  return `${fromBaseUnitsDisplay(base, UCT_DECIMALS)} UCT`;
}

export function formatUctNumber(amount: string | null | undefined, maxDecimals = 4): string {
  if (amount == null || amount === "") return "—";
  try {
    return fromBaseUnitsDisplay(toBaseUnits(amount), maxDecimals);
  } catch {
    return "—";
  }
}

/** Add two whole-UCT decimal strings and return a canonical string. */
export function addUct(a: string, b: string): string {
  return fromBaseUnits(toBaseUnits(a) + toBaseUnits(b));
}

/** Subtract whole-UCT strings, clamped at zero. */
export function subUct(a: string, b: string): string {
  return fromBaseUnits(subtractBase(toBaseUnits(a), toBaseUnits(b)));
}

export interface PaymentLeg {
  role: "seller" | "creator_royalty" | "platform";
  label: string;
  recipientPubkey?: string;
  recipientAddress: string;
  recipientHandle?: string;
  amount: string;
  amountBase: string;
}

export interface PaymentSplitInput {
  price: string;
  royaltyBps: number;
  feeBps?: number;
  feeAddress?: string | null;
  seller: { pubkey: string; address: string; handle?: string };
  creator: { pubkey: string; address: string; handle?: string };
}

/**
 * Compute the exact payment legs for a sale. The buyer always pays `price`.
 * Creator royalties are paid in the same checkout when the creator is not the
 * seller; optional platform fees are included only when configured.
 */
export function buildPaymentSplit(input: PaymentSplitInput): {
  priceBase: bigint;
  legs: PaymentLeg[];
  royaltyAmount: string;
  feeAmount: string;
  sellerAmount: string;
} {
  const priceBase = toBaseUnits(input.price);
  if (priceBase <= 0n) throw new Error("Price must be greater than zero");

  const feeBps = Math.max(0, Math.floor(input.feeBps ?? 0));
  const royaltyBps = Math.max(0, Math.floor(input.royaltyBps ?? 0));
  if (feeBps + royaltyBps > 5_000) throw new Error("Royalty and fee exceed allowed limit");

  const isSameParty =
    input.seller.pubkey.toLowerCase() === input.creator.pubkey.toLowerCase();

  let feeBase = feeBps > 0 && input.feeAddress ? bpsOf(priceBase, feeBps) : 0n;
  let royaltyBase = isSameParty ? 0n : bpsOf(priceBase, royaltyBps);
  if (royaltyBase + feeBase > priceBase) {
    royaltyBase = subtractBase(priceBase, feeBase);
  }
  const sellerBase = priceBase - feeBase - royaltyBase;

  const legs: PaymentLeg[] = [];
  if (sellerBase > 0n) {
    legs.push({
      role: "seller",
      label: "Seller proceeds",
      recipientPubkey: input.seller.pubkey,
      recipientAddress: input.seller.address,
      recipientHandle: input.seller.handle,
      amount: fromBaseUnits(sellerBase),
      amountBase: sellerBase.toString(),
    });
  }
  if (royaltyBase > 0n) {
    legs.push({
      role: "creator_royalty",
      label: "Creator royalty",
      recipientPubkey: input.creator.pubkey,
      recipientAddress: input.creator.address,
      recipientHandle: input.creator.handle,
      amount: fromBaseUnits(royaltyBase),
      amountBase: royaltyBase.toString(),
    });
  }
  if (feeBase > 0n && input.feeAddress) {
    legs.push({
      role: "platform",
      label: "Marketplace fee",
      recipientAddress: input.feeAddress,
      amount: fromBaseUnits(feeBase),
      amountBase: feeBase.toString(),
    });
  }

  return {
    priceBase,
    legs,
    royaltyAmount: fromBaseUnits(royaltyBase),
    feeAmount: fromBaseUnits(feeBase),
    sellerAmount: fromBaseUnits(sellerBase),
  };
}

/** Minimum next bid for an auction. */
export function minimumNextBid(input: {
  startPrice: string;
  highestBid?: string | null;
  minIncrement?: string | null;
}): string {
  if (!input.highestBid) return input.startPrice;
  const inc = input.minIncrement || "0.01";
  return fromBaseUnits(toBaseUnits(input.highestBid) + toBaseUnits(inc));
}

/** Default auction increment: 5% of the start price, at least 0.01 UCT. */
export function defaultMinIncrement(startPrice: string): string {
  const base = toBaseUnits(startPrice);
  const fivePercent = base / 20n;
  const min = toBaseUnits("0.01");
  return fromBaseUnits(fivePercent > min ? fivePercent : min);
}
