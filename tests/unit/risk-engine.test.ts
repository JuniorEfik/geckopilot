import { describe, expect, it } from "vitest";
import { evaluateTreasuryRisk } from "@/modules/risk/engine";
import { DEFAULT_POLICY } from "@/modules/policies/types";
import { eventDedupKey } from "@/modules/risk/events";
import type { TreasurySnapshotView } from "@/modules/treasury/types";

const snapshot: TreasurySnapshotView = {
  id: "snapshot-1",
  walletAddress: "wallet",
  totalValueUsd: "1000",
  assetCount: 3,
  pricedAssetCount: 3,
  solBalance: "0",
  stablecoinExposure: "10",
  dataQualityStatus: "complete",
  rpcSlot: "100",
  capturedAt: "2026-12-11T00:00:00.000Z",
  assets: [
    { mintAddress: "mint-a", coingeckoId: "asset-a", name: "Asset A", symbol: "AAA", decimals: 6, rawAmount: "210000000", quantity: "210", priceUsd: "2", valueUsd: "420", allocationPercentage: "42", change24h: "-15", category: "Other", isStablecoin: false, isNative: false, metadataStatus: "available", priceStatus: "available", priceSourceTimestamp: "2026-12-11T00:00:00.000Z" },
    { mintAddress: "mint-stable", coingeckoId: "usd-coin", name: "USD Coin", symbol: "USDC", decimals: 6, rawAmount: "100000000", quantity: "100", priceUsd: "1", valueUsd: "100", allocationPercentage: "10", change24h: "0", category: "Stablecoins", isStablecoin: true, isNative: false, metadataStatus: "available", priceStatus: "available", priceSourceTimestamp: "2026-12-11T00:00:00.000Z" },
    { mintAddress: "mint-b", coingeckoId: "asset-b", name: "Asset B", symbol: "BBB", decimals: 6, rawAmount: "480000000", quantity: "480", priceUsd: "1", valueUsd: "480", allocationPercentage: "48", change24h: "2", category: "Other", isStablecoin: false, isNative: false, metadataStatus: "available", priceStatus: "available", priceSourceTimestamp: "2026-12-11T00:00:00.000Z" }
  ]
};

describe("deterministic treasury policy evaluation", () => {
  it("detects concentration, stablecoin, category, and price movement breaches", () => {
    const result = evaluateTreasuryRisk(snapshot, DEFAULT_POLICY, { now: new Date("2026-12-11T00:10:00Z") });
    const rules = result.violations.map((item) => item.ruleKey);
    expect(rules).toContain("max_token_allocation");
    expect(rules).toContain("min_stablecoin_allocation");
    expect(rules).toContain("max_category_allocation");
    expect(rules).toContain("price_drop_24h");
    expect(result.classification).not.toBe("low");
    expect(result.policySource).toBe("default");
  });

  it("does not treat missing values as zero prices", () => {
    const partial = { ...snapshot, assets: [{ ...snapshot.assets[0], valueUsd: null, priceUsd: null, allocationPercentage: null, priceStatus: "unavailable" as const }], pricedAssetCount: 0, totalValueUsd: null, stablecoinExposure: null };
    const result = evaluateTreasuryRisk(partial, DEFAULT_POLICY);
    expect(result.violations.some((item) => item.ruleKey === "market_data_quality")).toBe(true);
    expect(result.violations.some((item) => item.ruleKey === "max_token_allocation")).toBe(false);
  });

  it("detects stale source timestamps using the configured freshness threshold", () => {
    const result = evaluateTreasuryRisk(snapshot, DEFAULT_POLICY, { now: new Date("2026-12-11T02:00:00Z") });
    expect(result.violations.find((item) => item.ruleKey === "market_data_quality")?.description).toContain("30-minute");
  });

  it("uses supplied liquidity evidence rather than an exit-quote assumption", () => {
    const result = evaluateTreasuryRisk(snapshot, DEFAULT_POLICY, { metrics: { "mint-a": { liquidityStatus: "available", liquidityUsd: "100" } } });
    const liquidity = result.violations.find((item) => item.ruleKey === "min_liquidity_coverage");
    expect(liquidity).toBeDefined();
    expect(liquidity?.description).toContain("not a swap quote");
  });

  it("uses the configured volume-spike threshold and supplied historical evidence", () => {
    const result = evaluateTreasuryRisk(snapshot, DEFAULT_POLICY, { metrics: { "mint-a": { volumeChangePercent: "250" } } });
    const volume = result.violations.find((item) => item.ruleKey === "volume_change_24h");
    expect(volume?.eventType).toBe("abnormal_volume");
    expect(volume?.threshold).toBe(String(DEFAULT_POLICY.volumeChange24h));
    expect(volume?.evidence.methodology).toContain("may be incomplete");
  });

  it("creates stable event deduplication keys", () => {
    const violation = evaluateTreasuryRisk(snapshot).violations[0];
    expect(eventDedupKey("wallet-1", violation)).toBe(eventDedupKey("wallet-1", violation));
    expect(eventDedupKey("wallet-2", violation)).not.toBe(eventDedupKey("wallet-1", violation));
    expect(eventDedupKey("wallet-1", { ...violation, policySource: "configured" })).not.toBe(eventDedupKey("wallet-1", violation));
  });
});
