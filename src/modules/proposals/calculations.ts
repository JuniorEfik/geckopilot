import Decimal from "decimal.js";
import type { PolicyConfig } from "@/modules/policies/types";
import type { TreasuryAssetView, TreasurySnapshotView } from "@/modules/treasury/types";

export function createConcentrationProposal(snapshot: TreasurySnapshotView, asset: TreasuryAssetView, policy: PolicyConfig) {
  if (!asset.valueUsd || !asset.priceUsd || !asset.allocationPercentage || !snapshot.totalValueUsd) throw new Error("A priced asset and complete snapshot are required");
  if (new Decimal(asset.priceUsd).lte(0)) throw new Error("Asset price must be positive");
  const total = new Decimal(snapshot.totalValueUsd);
  const currentValue = new Decimal(asset.valueUsd);
  const targetValue = total.times(policy.maxTokenAllocation).div(100);
  const excessValue = Decimal.max(0, currentValue.minus(targetValue));
  if (excessValue.isZero()) throw new Error("Asset already meets the concentration policy");
  const quantity = excessValue.div(asset.priceUsd);
  return {
    actionType: "reduce_concentration",
    asset: { mintAddress: asset.mintAddress, symbol: asset.symbol, coingeckoId: asset.coingeckoId },
    currentExposurePercent: asset.allocationPercentage,
    targetExposurePercent: String(policy.maxTokenAllocation),
    currentValueUsd: currentValue.toFixed(),
    targetValueUsd: targetValue.toFixed(),
    proposedQuantity: quantity.toFixed(),
    estimatedValueUsd: excessValue.toFixed(),
    priceUsd: asset.priceUsd,
    priceTimestamp: asset.priceSourceTimestamp,
    snapshotCapturedAt: snapshot.capturedAt,
    liquidity: { status: "not_evaluated", message: "No executable quote or slippage estimate is included. Verify current pool liquidity and obtain a fresh quote before considering a swap." },
    assumptions: [
      "The reduction is sized against the current priced treasury total; proceeds are assumed to remain in the treasury at unchanged value.",
      "The proposed quantity uses the observed CoinGecko price and excludes fees, price impact, and slippage.",
      "This is an informational proposal only. No transaction has been prepared, signed, or submitted."
    ],
    approvalStatus: "draft"
  };
}
