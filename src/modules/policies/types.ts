export interface PolicyConfig {
  maxTokenAllocation: number;
  maxCategoryAllocation: number;
  minStablecoinAllocation: number;
  minPoolLiquidityUsd: number;
  maxDrawdown: number;
  maxAnnualizedVolatility: number;
  minLiquidityCoverage: number;
  priceDrop24h: number;
  volumeChange24h: number;
  staleAfterMinutes: number;
}

export const DEFAULT_POLICY: PolicyConfig = {
  maxTokenAllocation: 30,
  maxCategoryAllocation: 60,
  minStablecoinAllocation: 20,
  minPoolLiquidityUsd: 100_000,
  maxDrawdown: 15,
  maxAnnualizedVolatility: 100,
  minLiquidityCoverage: 5,
  priceDrop24h: 12,
  volumeChange24h: 200,
  staleAfterMinutes: 30
};

export const POLICY_FIELDS: Array<{
  key: keyof PolicyConfig;
  label: string;
  description: string;
  min: number;
  max: number;
  step: number;
  suffix: string;
}> = [
  { key: "maxTokenAllocation", label: "Single-token ceiling", description: "Maximum value in one token as a share of priced treasury value.", min: 1, max: 100, step: 1, suffix: "%" },
  { key: "maxCategoryAllocation", label: "Category ceiling", description: "Maximum combined exposure to one asset category.", min: 1, max: 100, step: 1, suffix: "%" },
  { key: "minStablecoinAllocation", label: "Stablecoin floor", description: "Minimum stablecoin share of priced treasury value.", min: 0, max: 100, step: 1, suffix: "%" },
  { key: "minPoolLiquidityUsd", label: "Minimum pool liquidity", description: "Minimum observed aggregate USD liquidity for an asset.", min: 0, max: 1_000_000_000, step: 1000, suffix: " USD" },
  { key: "maxDrawdown", label: "Maximum drawdown", description: "Maximum observed peak-to-current decline over the available history.", min: 1, max: 100, step: 1, suffix: "%" },
  { key: "maxAnnualizedVolatility", label: "Volatility ceiling", description: "Maximum annualized standard deviation of daily logarithmic returns.", min: 1, max: 1000, step: 5, suffix: "%" },
  { key: "minLiquidityCoverage", label: "Liquidity coverage floor", description: "Observed pool liquidity divided by position value; not an executable quote.", min: 0, max: 1000, step: 0.5, suffix: "×" },
  { key: "priceDrop24h", label: "Price-drop trigger", description: "Open an event when the 24-hour decline exceeds this magnitude.", min: 1, max: 100, step: 1, suffix: "%" },
  { key: "volumeChange24h", label: "Volume-spike trigger", description: "Flag an abnormal 24-hour volume change when evidence supports it.", min: 10, max: 10_000, step: 10, suffix: "%" },
  { key: "staleAfterMinutes", label: "Market-data freshness", description: "Mark an observation stale after this interval.", min: 5, max: 1440, step: 5, suffix: " min" }
];
