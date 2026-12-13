import { z } from "zod";

const parsedAccountSchema = z.object({
  mint: z.string().min(32).max(64),
  tokenAmount: z.object({
    amount: z.string().regex(/^\d+$/),
    decimals: z.number().int().min(0).max(255),
    uiAmountString: z.string().optional()
  }).loose()
}).loose();

export function aggregateTokenAccounts(accounts: Array<{ account: { data: unknown } }>) {
  const aggregated = new Map<string, { rawAmount: bigint; decimals: number }>();
  let skippedAccountCount = 0;
  for (const account of accounts) {
    const data = account.account.data;
    if (!data || typeof data !== "object" || !("parsed" in data)) {
      skippedAccountCount += 1;
      continue;
    }
    const parsed = data.parsed;
    if (!parsed || typeof parsed !== "object" || !("info" in parsed)) {
      skippedAccountCount += 1;
      continue;
    }
    const result = parsedAccountSchema.safeParse(parsed.info);
    if (!result.success || result.data.tokenAmount.decimals > 18) {
      skippedAccountCount += 1;
      continue;
    }
    const rawAmount = BigInt(result.data.tokenAmount.amount);
    if (rawAmount === 0n) continue;
    const { mint, tokenAmount } = result.data;
    const existing = aggregated.get(mint);
    if (existing && existing.decimals !== tokenAmount.decimals) {
      skippedAccountCount += 1;
      continue;
    }
    aggregated.set(mint, { rawAmount: (existing?.rawAmount ?? 0n) + rawAmount, decimals: tokenAmount.decimals });
  }
  return { aggregated, skippedAccountCount };
}
