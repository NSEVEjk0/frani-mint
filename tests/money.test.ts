import { describe, expect, it } from "vitest";
import {
  buildPaymentSplit,
  compareUct,
  defaultMinIncrement,
  formatUct,
  fromBaseUnits,
  minimumNextBid,
  normalizeUctInput,
  toBaseUnits,
} from "@/lib/shared/money";

describe("UCT arithmetic", () => {
  it("parses whole amounts into 18-decimal base units", () => {
    expect(toBaseUnits("1")).toBe(10n ** 18n);
    expect(toBaseUnits("12.5")).toBe(125n * 10n ** 17n);
    expect(toBaseUnits("0.000001")).toBe(10n ** 12n);
    expect(normalizeUctInput("001.5000")).toBeNull();
    expect(normalizeUctInput("1.5000")).toBe("1.5");
    expect(normalizeUctInput("0.01")).toBe("0.01");
    expect(normalizeUctInput("-2")).toBeNull();
    expect(normalizeUctInput("1.1234567")).toBeNull();
  });

  it("round-trips base units without floating point drift", () => {
    expect(fromBaseUnits(toBaseUnits("12345.678901"))).toBe("12345.678901");
    expect(formatUct("25")).toBe("25 UCT");
    expect(formatUct("0.123456")).toBe("0.123456 UCT");
    expect(formatUct("0.06172835")).toBe("0.06172835 UCT");
    expect(toBaseUnits("0.06172835")).toBe(61728350000000000n);
    expect(compareUct("2.0", "2")).toBe(0);
    expect(compareUct("0.11", "0.1")).toBe(1);
  });

  it("splits a primary sale into one seller leg", () => {
    const split = buildPaymentSplit({
      price: "100",
      royaltyBps: 500,
      feeBps: 0,
      seller: { pubkey: "02aa", address: "DIRECT://seller" },
      creator: { pubkey: "02aa", address: "DIRECT://seller" },
    });
    expect(split.legs).toHaveLength(1);
    expect(split.legs[0].role).toBe("seller");
    expect(split.legs[0].amount).toBe("100");
    expect(split.royaltyAmount).toBe("0");
  });

  it("pays creator royalty and seller proceeds in a secondary sale", () => {
    const split = buildPaymentSplit({
      price: "100",
      royaltyBps: 750,
      seller: { pubkey: "02seller", address: "DIRECT://seller" },
      creator: { pubkey: "02creator", address: "DIRECT://creator" },
    });
    expect(split.legs.map((leg) => leg.role)).toEqual(["seller", "creator_royalty"]);
    expect(split.legs.find((l) => l.role === "creator_royalty")?.amount).toBe("7.5");
    expect(split.legs.find((l) => l.role === "seller")?.amount).toBe("92.5");
    const sum = split.legs.reduce((acc, leg) => acc + BigInt(leg.amountBase), 0n);
    expect(sum).toBe(split.priceBase);
  });

  it("adds an optional platform fee as its own leg", () => {
    const split = buildPaymentSplit({
      price: "50",
      royaltyBps: 500,
      feeBps: 250,
      feeAddress: "DIRECT://platform",
      seller: { pubkey: "02seller", address: "DIRECT://seller" },
      creator: { pubkey: "02creator", address: "DIRECT://creator" },
    });
    expect(split.legs.map((l) => l.role)).toEqual(["seller", "creator_royalty", "platform"]);
    expect(split.legs.find((l) => l.role === "platform")?.amount).toBe("1.25");
    expect(split.legs.reduce((acc, leg) => acc + BigInt(leg.amountBase), 0n)).toBe(split.priceBase);
  });

  it("computes auction increments", () => {
    expect(defaultMinIncrement("10")).toBe("0.5");
    expect(defaultMinIncrement("0.1")).toBe("0.01");
    expect(minimumNextBid({ startPrice: "10" })).toBe("10");
    expect(minimumNextBid({ startPrice: "10", highestBid: "12", minIncrement: "0.5" })).toBe("12.5");
  });
});
