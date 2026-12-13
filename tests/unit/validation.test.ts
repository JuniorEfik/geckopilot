import { describe, expect, it } from "vitest";
import { analyzeWalletSchema, monitoringSchema, policyConfigSchema } from "@/lib/validation";
import { DEFAULT_POLICY } from "@/modules/policies/types";

describe("API boundary validation", () => {
  it("accepts a real canonical Solana address", () => {
    expect(analyzeWalletSchema.parse({ address: "83astBRguLMdt2h5U1Tpdq5tjFoJ6noeGwaY3mDLVcri" }).address).toBe("83astBRguLMdt2h5U1Tpdq5tjFoJ6noeGwaY3mDLVcri");
  });

  it("rejects malformed addresses", () => {
    expect(() => analyzeWalletSchema.parse({ address: "not-a-wallet" })).toThrow();
  });

  it("rejects unsafe or nonsensical policy thresholds", () => {
    expect(() => policyConfigSchema.parse({ ...DEFAULT_POLICY, maxTokenAllocation: 0 })).toThrow();
    expect(() => policyConfigSchema.parse({ ...DEFAULT_POLICY, minStablecoinAllocation: 101 })).toThrow();
  });

  it("enforces monitoring minimum intervals", () => {
    expect(() => monitoringSchema.parse({ walletAddress: "83astBRguLMdt2h5U1Tpdq5tjFoJ6noeGwaY3mDLVcri", enabled: true, intervalMinutes: 1 })).toThrow();
    expect(monitoringSchema.parse({ walletAddress: "83astBRguLMdt2h5U1Tpdq5tjFoJ6noeGwaY3mDLVcri", enabled: true, intervalMinutes: 15 }).enabled).toBe(true);
  });
});
