import { describe, expect, it } from "vitest";
import { calculateHistoricalRisk, calculateVolumeChange, percentage, quantityFromRaw, rawFromQuantity, sumValues, valueAsset } from "@/modules/risk/calculations";

describe("treasury decimal calculations", () => {
  it("calculates observed volume change without treating a zero baseline as infinite", () => {
    expect(calculateVolumeChange([[1000, 100], [2000, 350]]).changePercent).toBe("250");
    expect(calculateVolumeChange([[1000, 0], [2000, 350]]).changePercent).toBeNull();
    expect(calculateVolumeChange([]).changePercent).toBeNull();
  });
  it("converts raw lamports without floating-point input", () => {
    expect(quantityFromRaw("1000000000", 9)).toBe("1");
    expect(quantityFromRaw("1", 9)).toBe("0.000000001");
    expect(quantityFromRaw("1234567", 6)).toBe("1.234567");
  });

  it("round-trips quantities into exact raw token units", () => {
    expect(rawFromQuantity("1.234567", 6)).toBe("1234567");
    expect(rawFromQuantity("0.000000001", 9)).toBe("1");
    expect(() => rawFromQuantity("0.1", 0)).toThrow("mint decimals");
  });

  it("rejects malformed raw amounts", () => {
    expect(() => quantityFromRaw("1.5", 6)).toThrow();
    expect(() => quantityFromRaw("100", 19)).toThrow();
  });

  it("calculates values, sums, and allocations with explicit zero handling", () => {
    expect(valueAsset({ quantity: "2.5", priceUsd: "4" })).toBe("10");
    expect(valueAsset({ quantity: "2.5", priceUsd: null })).toBeNull();
    expect(sumValues(["1.25", null, "2.75"])).toBe("4");
    expect(percentage("25", "100")).toBe("25");
    expect(percentage("1", "3")).toMatch(/^33\.333/);
    expect(percentage("1", "0")).toBeNull();
  });
});

describe("historical market risk", () => {
  it("calculates peak-to-latest drawdown and annualized volatility", () => {
    const result = calculateHistoricalRisk([[1, 100], [86_400_000, 110], [172_800_000, 55], [259_200_000, 82.5]]);
    expect(Number(result.drawdownPercent)).toBeCloseTo(25, 8);
    expect(Number(result.annualizedVolatilityPercent)).toBeGreaterThan(0);
    expect(result.observations).toBe(4);
  });

  it("returns unavailable metrics for insufficient observations", () => {
    const result = calculateHistoricalRisk([[1, 100]]);
    expect(result.drawdownPercent).toBeNull();
    expect(result.annualizedVolatilityPercent).toBeNull();
  });

  it("ignores malformed or non-positive source prices", () => {
    const result = calculateHistoricalRisk([[1, 0], [2, -1], [3, 100], [4, 90]]);
    expect(result.observations).toBe(2);
    expect(Number(result.drawdownPercent)).toBeCloseTo(10, 8);
  });
});
