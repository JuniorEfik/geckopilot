import { describe, expect, it } from "vitest";
import { createConcentrationProposal } from "@/modules/proposals/calculations";
import { DEFAULT_POLICY } from "@/modules/policies/types";
import type { TreasurySnapshotView } from "@/modules/treasury/types";

const asset = { mintAddress: "mint-a", coingeckoId: "asset-a", name: "Asset A", symbol: "AAA", decimals: 6, rawAmount: "210000000", quantity: "210", priceUsd: "2", valueUsd: "420", allocationPercentage: "42", change24h: "0", category: "Other", isStablecoin: false, isNative: false, metadataStatus: "available" as const, priceStatus: "available" as const, priceSourceTimestamp: "2026-12-11T00:00:00Z" };
const snapshot: TreasurySnapshotView = { walletAddress: "wallet", totalValueUsd: "1000", assetCount: 1, pricedAssetCount: 1, solBalance: "0", stablecoinExposure: "0", dataQualityStatus: "complete", rpcSlot: "1", capturedAt: "2026-12-11T00:00:00Z", assets: [asset] };

describe("concentration action proposals", () => {
  it("sizes the excess exposure from actual price and treasury total", () => {
    const proposal = createConcentrationProposal(snapshot, asset, DEFAULT_POLICY);
    expect(proposal.targetValueUsd).toBe("300");
    expect(proposal.estimatedValueUsd).toBe("120");
    expect(proposal.proposedQuantity).toBe("60");
    expect(proposal.currentExposurePercent).toBe("42");
    expect(proposal.targetExposurePercent).toBe("30");
  });

  it("never presents a proposal as an executed transaction", () => {
    const proposal = createConcentrationProposal(snapshot, asset, DEFAULT_POLICY);
    expect(proposal.approvalStatus).toBe("draft");
    expect(proposal.liquidity.status).toBe("not_evaluated");
    expect(proposal.assumptions.join(" ")).toContain("No transaction");
  });

  it("does not create a proposal when the asset meets policy", () => {
    expect(() => createConcentrationProposal(snapshot, { ...asset, valueUsd: "200", allocationPercentage: "20", quantity: "100" }, DEFAULT_POLICY)).toThrow("already meets");
  });
});
