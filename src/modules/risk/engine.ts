import Decimal from "decimal.js";
import { DEFAULT_POLICY, type PolicyConfig } from "@/modules/policies/types";
import type { TreasurySnapshotView } from "@/modules/treasury/types";
import type { RiskAssessment, RiskDimension, RiskViolation, Severity } from "./types";

export interface AssetRiskMetrics {
  drawdownPercent?: string | null;
  annualizedVolatilityPercent?: string | null;
  liquidityUsd?: string | null;
  liquidityStatus?: "available" | "unavailable";
  volumeChangePercent?: string | null;
}

const severityWeight: Record<Severity, number> = { low: 0, moderate: 1, high: 2, critical: 3 };

function breachSeverity(measured: Decimal, threshold: Decimal, direction: "above" | "below"): Severity {
  if (direction === "above") {
    if (threshold.gt(0) && measured.gte(threshold.times(1.75))) return "critical";
    if (threshold.gt(0) && measured.gte(threshold.times(1.25))) return "high";
    return "moderate";
  }
  if (measured.isZero()) return "critical";
  if (threshold.gt(0) && measured.lte(threshold.times(0.5))) return "high";
  return "moderate";
}

function violation(input: Omit<RiskViolation, "policySource" | "policyVersion">, source: "default" | "configured", version: number | null): RiskViolation {
  return { ...input, policySource: source, policyVersion: version };
}

export function evaluateTreasuryRisk(
  snapshot: TreasurySnapshotView,
  policy: PolicyConfig = DEFAULT_POLICY,
  options: { policySource?: "default" | "configured"; policyVersion?: number | null; metrics?: Record<string, AssetRiskMetrics>; now?: Date } = {}
): RiskAssessment {
  const source = options.policySource ?? "default";
  const version = options.policyVersion ?? null;
  const now = options.now ?? new Date();
  const violations: RiskViolation[] = [];
  const pricedAssets = snapshot.assets.filter((asset) => asset.valueUsd !== null && asset.allocationPercentage !== null);

  for (const asset of pricedAssets) {
    const allocation = new Decimal(asset.allocationPercentage!);
    if (allocation.gt(policy.maxTokenAllocation)) {
      violations.push(violation({
        ruleKey: "max_token_allocation", eventType: "concentration_breach", subjectKey: asset.mintAddress, assetMint: asset.mintAddress,
        severity: breachSeverity(allocation, new Decimal(policy.maxTokenAllocation), "above"),
        title: `${asset.symbol} exceeds the single-token ceiling`,
        description: `${asset.symbol} represents ${allocation.toFixed(2)}% of priced treasury value, above the ${policy.maxTokenAllocation}% policy ceiling.`,
        measuredValue: allocation.toFixed(), threshold: String(policy.maxTokenAllocation), unit: "percent",
        evidence: { mintAddress: asset.mintAddress, valueUsd: asset.valueUsd, totalPricedValueUsd: snapshot.totalValueUsd, priceSourceTimestamp: asset.priceSourceTimestamp }
      }, source, version));
    }
    if (asset.change24h !== null && new Decimal(asset.change24h).lte(-policy.priceDrop24h)) {
      const decline = new Decimal(asset.change24h).abs();
      violations.push(violation({
        ruleKey: "price_drop_24h", eventType: "price_movement", subjectKey: asset.mintAddress, assetMint: asset.mintAddress,
        severity: breachSeverity(decline, new Decimal(policy.priceDrop24h), "above"),
        title: `${asset.symbol} dropped ${decline.toFixed(2)}% in 24 hours`,
        description: `CoinGecko reports a ${asset.change24h}% 24-hour price change; the configured trigger is -${policy.priceDrop24h}%.`,
        measuredValue: asset.change24h, threshold: String(-policy.priceDrop24h), unit: "percent",
        evidence: { coingeckoId: asset.coingeckoId, sourceTimestamp: asset.priceSourceTimestamp, priceUsd: asset.priceUsd }
      }, source, version));
    }
    const metrics = options.metrics?.[asset.mintAddress];
    if (metrics?.volumeChangePercent != null && new Decimal(metrics.volumeChangePercent).gte(policy.volumeChange24h)) {
      const change = new Decimal(metrics.volumeChangePercent);
      violations.push(violation({
        ruleKey: "volume_change_24h", eventType: "abnormal_volume", subjectKey: asset.mintAddress, assetMint: asset.mintAddress,
        severity: breachSeverity(change, new Decimal(policy.volumeChange24h), "above"),
        title: `${asset.symbol} volume increased ${change.toFixed(2)}%`,
        description: `The latest two CoinGecko volume observations changed by ${change.toFixed(2)}%, reaching the ${policy.volumeChange24h}% trigger.`,
        measuredValue: change.toFixed(), threshold: String(policy.volumeChange24h), unit: "percent",
        evidence: { methodology: "Latest two total_volumes observations; the latest interval may be incomplete.", coingeckoId: asset.coingeckoId }
      }, source, version));
    }
    if (metrics?.drawdownPercent && new Decimal(metrics.drawdownPercent).gt(policy.maxDrawdown)) {
      const measured = new Decimal(metrics.drawdownPercent);
      violations.push(violation({
        ruleKey: "max_drawdown", eventType: "drawdown_breach", subjectKey: asset.mintAddress, assetMint: asset.mintAddress,
        severity: breachSeverity(measured, new Decimal(policy.maxDrawdown), "above"),
        title: `${asset.symbol} exceeds the drawdown policy`,
        description: `The available price history shows a ${measured.toFixed(2)}% peak-to-latest drawdown.`,
        measuredValue: measured.toFixed(), threshold: String(policy.maxDrawdown), unit: "percent", evidence: { methodology: "Peak-to-latest decline over the retrieved CoinGecko history" }
      }, source, version));
    }
    if (metrics?.annualizedVolatilityPercent && new Decimal(metrics.annualizedVolatilityPercent).gt(policy.maxAnnualizedVolatility)) {
      const measured = new Decimal(metrics.annualizedVolatilityPercent);
      violations.push(violation({
        ruleKey: "max_volatility", eventType: "volatility_breach", subjectKey: asset.mintAddress, assetMint: asset.mintAddress,
        severity: breachSeverity(measured, new Decimal(policy.maxAnnualizedVolatility), "above"),
        title: `${asset.symbol} exceeds the volatility policy`,
        description: `Annualized volatility from available logarithmic price returns is ${measured.toFixed(2)}%.`,
        measuredValue: measured.toFixed(), threshold: String(policy.maxAnnualizedVolatility), unit: "percent", evidence: { methodology: "Sample standard deviation of daily logarithmic returns × √365" }
      }, source, version));
    }
    if (metrics?.liquidityStatus === "available" && metrics.liquidityUsd != null && asset.valueUsd) {
      const liquidity = new Decimal(metrics.liquidityUsd);
      if (liquidity.lt(policy.minPoolLiquidityUsd)) {
        violations.push(violation({
          ruleKey: "min_pool_liquidity", eventType: "liquidity_deterioration", subjectKey: asset.mintAddress, assetMint: asset.mintAddress,
          severity: breachSeverity(liquidity, new Decimal(policy.minPoolLiquidityUsd), "below"),
          title: `${asset.symbol} liquidity is below the policy floor`,
          description: `Observed aggregate pool liquidity is $${liquidity.toFixed(2)}, below the configured minimum.`,
          measuredValue: liquidity.toFixed(), threshold: String(policy.minPoolLiquidityUsd), unit: "usd", evidence: { source: "CoinGecko onchain top pools; aggregate is not guaranteed exit liquidity" }
        }, source, version));
      }
      const coverage = new Decimal(asset.valueUsd).isZero() ? new Decimal(1).div(0) : liquidity.div(asset.valueUsd);
      if (coverage.lt(policy.minLiquidityCoverage)) {
        violations.push(violation({
          ruleKey: "min_liquidity_coverage", eventType: "liquidity_exit_risk", subjectKey: asset.mintAddress, assetMint: asset.mintAddress,
          severity: breachSeverity(coverage, new Decimal(policy.minLiquidityCoverage), "below"),
          title: `${asset.symbol} has limited liquidity coverage`,
          description: `Observed liquidity covers the position ${coverage.toFixed(2)}×, below the ${policy.minLiquidityCoverage}× policy floor. This is not a swap quote.`,
          measuredValue: coverage.toFixed(), threshold: String(policy.minLiquidityCoverage), unit: "ratio", evidence: { liquidityUsd: liquidity.toFixed(), positionValueUsd: asset.valueUsd }
        }, source, version));
      }
    }
  }

  const categories = new Map<string, Decimal>();
  for (const asset of pricedAssets) {
    const category = asset.category ?? "Uncategorized";
    categories.set(category, (categories.get(category) ?? new Decimal(0)).plus(asset.allocationPercentage!));
  }
  for (const [category, allocation] of categories) {
    if (allocation.gt(policy.maxCategoryAllocation)) {
      violations.push(violation({
        ruleKey: "max_category_allocation", eventType: "category_concentration", subjectKey: category, assetMint: null,
        severity: breachSeverity(allocation, new Decimal(policy.maxCategoryAllocation), "above"),
        title: `${category} exposure exceeds the category ceiling`,
        description: `${category} assets represent ${allocation.toFixed(2)}% of priced treasury value.`,
        measuredValue: allocation.toFixed(), threshold: String(policy.maxCategoryAllocation), unit: "percent", evidence: { category }
      }, source, version));
    }
  }

  if (snapshot.totalValueUsd && new Decimal(snapshot.totalValueUsd).gt(0) && snapshot.stablecoinExposure !== null && new Decimal(snapshot.stablecoinExposure).lt(policy.minStablecoinAllocation)) {
    const exposure = new Decimal(snapshot.stablecoinExposure);
    violations.push(violation({
      ruleKey: "min_stablecoin_allocation", eventType: "stablecoin_breach", subjectKey: "treasury", assetMint: null,
      severity: breachSeverity(exposure, new Decimal(policy.minStablecoinAllocation), "below"),
      title: "Stablecoin allocation is below the treasury floor",
      description: `Stablecoins represent ${exposure.toFixed(2)}% of priced treasury value, below the ${policy.minStablecoinAllocation}% floor.`,
      measuredValue: exposure.toFixed(), threshold: String(policy.minStablecoinAllocation), unit: "percent", evidence: { totalPricedValueUsd: snapshot.totalValueUsd }
    }, source, version));
  }

  const staleAssets = snapshot.assets.filter((asset) => asset.priceSourceTimestamp && now.getTime() - new Date(asset.priceSourceTimestamp).getTime() > policy.staleAfterMinutes * 60_000);
  const missingAssets = snapshot.assets.filter((asset) => asset.priceStatus === "unavailable");
  if (staleAssets.length || missingAssets.length) {
    violations.push(violation({
      ruleKey: "market_data_quality", eventType: "data_quality", subjectKey: "treasury", assetMint: null, severity: "moderate",
      title: "Treasury market-data coverage is incomplete",
      description: `${missingAssets.length} asset(s) have no current price and ${staleAssets.length} exceed the ${policy.staleAfterMinutes}-minute freshness threshold.`,
      measuredValue: String(missingAssets.length + staleAssets.length), threshold: "0", unit: "status",
      evidence: { missing: missingAssets.map((asset) => asset.mintAddress), stale: staleAssets.map((asset) => asset.mintAddress), pricedCoverage: snapshot.assetCount ? pricedAssets.length / snapshot.assetCount : 0 }
    }, source, version));
  }

  const dimensions: RiskDimension[] = [
    { key: "market", classification: "low", reasons: [] },
    { key: "liquidity", classification: "low", reasons: [] },
    { key: "concentration", classification: "low", reasons: [] },
    { key: "data_reliability", classification: "low", reasons: [] },
    { key: "policy", classification: "low", reasons: [] }
  ];
  for (const item of violations) {
    const keys: RiskDimension["key"][] = item.eventType === "data_quality" ? ["data_reliability"] : item.eventType.includes("liquidity") ? ["liquidity", "policy"] : item.eventType.includes("concentration") ? ["concentration", "policy"] : ["market", "policy"];
    for (const key of keys) {
      const dimension = dimensions.find((entry) => entry.key === key)!;
      if (severityWeight[item.severity] > severityWeight[dimension.classification]) dimension.classification = item.severity;
      dimension.reasons.push(item.title);
    }
  }
  for (const dimension of dimensions) {
    if (!dimension.reasons.length) dimension.reasons.push(dimension.key === "liquidity" && !options.metrics ? "No current pool-liquidity observations evaluated." : "No breach detected by the evaluated rules.");
    else if (dimension.reasons.length > 3) dimension.reasons = dimension.reasons.slice(0, 3);
  }
  const classification = violations.reduce<Severity>((level, item) => severityWeight[item.severity] > severityWeight[level] ? item.severity : level, "low");
  const pricedCoverage = snapshot.assetCount ? new Decimal(snapshot.pricedAssetCount).div(snapshot.assetCount).times(100).toFixed() : "0";
  return { classification, dimensions, violations, pricedCoverage, evaluatedAt: now.toISOString(), policy, policySource: source, policyVersion: version };
}
