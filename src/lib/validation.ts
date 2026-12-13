import { z } from "zod";
import { PublicKey } from "@solana/web3.js";
import type { PolicyConfig } from "@/modules/policies/types";

export function isValidSolanaAddress(value: string): boolean {
  try {
    new PublicKey(value);
    return true;
  } catch {
    return false;
  }
}

export const solanaAddressSchema = z.string().trim().refine(isValidSolanaAddress, "Enter a valid Solana public address");

export const analyzeWalletSchema = z.object({
  address: solanaAddressSchema,
  label: z.string().trim().max(80).optional()
});

export const policyConfigSchema: z.ZodType<PolicyConfig> = z.object({
  maxTokenAllocation: z.number().min(1).max(100),
  maxCategoryAllocation: z.number().min(1).max(100),
  minStablecoinAllocation: z.number().min(0).max(100),
  minPoolLiquidityUsd: z.number().min(0).max(1_000_000_000),
  maxDrawdown: z.number().min(1).max(100),
  maxAnnualizedVolatility: z.number().min(1).max(1000),
  minLiquidityCoverage: z.number().min(0).max(1000),
  priceDrop24h: z.number().min(1).max(100),
  volumeChange24h: z.number().min(10).max(10_000),
  staleAfterMinutes: z.number().min(5).max(1440)
});

export const updatePolicySchema = z.object({
  walletAddress: solanaAddressSchema,
  config: policyConfigSchema
});

export const monitoringSchema = z.object({
  walletAddress: solanaAddressSchema,
  enabled: z.boolean(),
  intervalMinutes: z.number().int().min(15).max(1440)
});

export const authChallengeSchema = z.object({ publicKey: solanaAddressSchema });
export const authVerifySchema = z.object({
  publicKey: solanaAddressSchema,
  signature: z.string().min(32).max(256)
});

export const investigateSchema = z.object({
  eventId: z.string().uuid().optional(),
  walletAddress: solanaAddressSchema,
  ruleKey: z.string().max(100).optional(),
  subjectKey: z.string().max(200).optional()
}).refine((value) => value.eventId || value.ruleKey, "An event or deterministic rule is required");
