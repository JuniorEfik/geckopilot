import Decimal from "decimal.js";
import type { TreasuryAssetView } from "@/modules/treasury/types";
import type { HistoricalRisk, VolumeChange } from "./types";

Decimal.set({ precision: 50, rounding: Decimal.ROUND_HALF_UP });

export function quantityFromRaw(rawAmount: string, decimals: number): string {
  if (!/^\d+$/.test(rawAmount) || !Number.isInteger(decimals) || decimals < 0 || decimals > 18) {
    throw new Error("Invalid raw token amount or decimals");
  }
  return new Decimal(rawAmount).div(new Decimal(10).pow(decimals)).toFixed();
}

export function rawFromQuantity(quantity: string, decimals: number): string {
  const raw = new Decimal(quantity).times(new Decimal(10).pow(decimals));
  if (!raw.isInteger() || raw.isNegative()) throw new Error("Quantity does not fit the mint decimals");
  return raw.toFixed(0);
}

export function valueAsset(asset: Pick<TreasuryAssetView, "quantity" | "priceUsd">): string | null {
  if (asset.priceUsd === null) return null;
  const value = new Decimal(asset.quantity).times(asset.priceUsd);
  return value.isNegative() ? null : value.toFixed();
}

export function percentage(part: string, total: string): string | null {
  if (new Decimal(total).isZero()) return null;
  return new Decimal(part).div(total).times(100).toFixed();
}

export function sumValues(values: Array<string | null>): string {
  return values.reduce((sum, value) => sum.plus(value ?? 0), new Decimal(0)).toFixed();
}

export function calculateHistoricalRisk(points: Array<[number, number]>): HistoricalRisk {
  const prices = points
    .filter((point) => Number.isFinite(point[0]) && Number.isFinite(point[1]) && point[1] > 0)
    .sort((a, b) => a[0] - b[0]);
  if (prices.length < 2) {
    return { drawdownPercent: null, annualizedVolatilityPercent: null, observations: prices.length, methodology: "At least two valid price observations are required." };
  }
  const peak = prices.reduce((maximum, point) => Decimal.max(maximum, point[1]), new Decimal(0));
  const latest = new Decimal(prices[prices.length - 1][1]);
  const drawdownPercent = peak.isZero() ? null : Decimal.max(0, peak.minus(latest)).div(peak).times(100).toFixed();
  const returns = prices.slice(1).map((point, index) => new Decimal(point[1]).div(prices[index][1]).ln());
  let annualizedVolatilityPercent: string | null = null;
  if (returns.length >= 2) {
    const mean = returns.reduce((sum, value) => sum.plus(value), new Decimal(0)).div(returns.length);
    const squared = returns.map((value) => value.minus(mean).pow(2));
    const variance = squared.reduce((sum, value) => sum.plus(value), new Decimal(0)).div(returns.length - 1);
    annualizedVolatilityPercent = variance.sqrt().times(Decimal.sqrt(365)).times(100).toFixed();
  }
  return {
    drawdownPercent,
    annualizedVolatilityPercent,
    observations: prices.length,
    methodology: "Drawdown is the decline from the highest observed price to the latest price. Volatility is the sample standard deviation of consecutive logarithmic returns, annualized with √365; irregular source intervals can reduce comparability."
  };
}

export function calculateVolumeChange(points: Array<[number, number]>): VolumeChange {
  const volumes = points
    .filter((point) => Number.isFinite(point[0]) && Number.isFinite(point[1]) && point[1] >= 0)
    .sort((a, b) => a[0] - b[0]);
  const latest = volumes.at(-1)?.[1];
  const previous = volumes.at(-2)?.[1];
  return {
    changePercent: latest != null && previous != null && previous > 0 ? new Decimal(latest).minus(previous).div(previous).times(100).toFixed() : null,
    latestVolumeUsd: latest != null ? new Decimal(latest).toFixed() : null,
    previousVolumeUsd: previous != null ? new Decimal(previous).toFixed() : null,
    methodology: "Percentage change between the latest two valid CoinGecko total_volumes observations. Source intervals may be daily and the latest observation may be incomplete; this is not a rolling 24-hour comparison."
  };
}
