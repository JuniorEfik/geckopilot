import { Connection, PublicKey } from "@solana/web3.js";
import { z } from "zod";
import { env } from "@/lib/runtime-env";
import { AppError } from "@/lib/errors";
import { NATIVE_SOL_MINT, type DiscoveredAsset, type WalletDiscovery } from "@/modules/treasury/types";

const globalForSolana = globalThis as unknown as { solanaConnection?: Connection };
const TOKEN_PROGRAM_ID = new PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
const TOKEN_2022_PROGRAM_ID = new PublicKey("TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb");

export function getSolanaConnection(): Connection {
  if (!globalForSolana.solanaConnection) {
    globalForSolana.solanaConnection = new Connection(env.SOLANA_RPC_URL, { commitment: "confirmed", confirmTransactionInitialTimeout: 20_000 });
  }
  return globalForSolana.solanaConnection;
}

const parsedAccountSchema = z.object({
  mint: z.string(),
  tokenAmount: z.object({
    amount: z.string().regex(/^\d+$/),
    decimals: z.number().int().min(0).max(18),
    uiAmountString: z.string().optional()
  }).loose()
}).loose();

export async function discoverWallet(address: string): Promise<WalletDiscovery> {
  let owner: PublicKey;
  try {
    owner = new PublicKey(address);
  } catch {
    throw new AppError("Invalid Solana public address", 422, "invalid_wallet");
  }
  const connection = getSolanaConnection();
  try {
    const [balanceResponse, classicResponse, token2022Response] = await Promise.all([
      connection.getBalance(owner, "confirmed"),
      connection.getParsedTokenAccountsByOwner(owner, { programId: TOKEN_PROGRAM_ID }, "confirmed"),
      connection.getParsedTokenAccountsByOwner(owner, { programId: TOKEN_2022_PROGRAM_ID }, "confirmed")
    ]);
    const aggregated = new Map<string, { rawAmount: bigint; decimals: number }>();
    for (const account of [...classicResponse.value, ...token2022Response.value]) {
      if (!("parsed" in account.account.data)) throw new AppError("RPC returned a non-parsed token account", 502, "invalid_rpc_response");
      const parsed = parsedAccountSchema.parse(account.account.data.parsed.info);
      const rawAmount = BigInt(parsed.tokenAmount.amount);
      if (rawAmount === 0n) continue;
      const existing = aggregated.get(parsed.mint);
      if (existing && existing.decimals !== parsed.tokenAmount.decimals) throw new AppError("RPC returned inconsistent mint decimals", 502, "invalid_rpc_response");
      aggregated.set(parsed.mint, { rawAmount: (existing?.rawAmount ?? 0n) + rawAmount, decimals: parsed.tokenAmount.decimals });
    }
    if (aggregated.size > 250) throw new AppError("This wallet has more than 250 held token mints; analysis is capped to protect provider rate limits", 422, "asset_limit_exceeded");
    const assets: DiscoveredAsset[] = [
      { mintAddress: NATIVE_SOL_MINT, rawAmount: String(balanceResponse), decimals: 9, isNative: true },
      ...[...aggregated.entries()].map(([mintAddress, value]) => ({ mintAddress, rawAmount: value.rawAmount.toString(), decimals: value.decimals, isNative: false }))
    ];
    return {
      address,
      slot: BigInt(classicResponse.context.slot || token2022Response.context.slot),
      capturedAt: new Date(),
      assets
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (error instanceof z.ZodError) throw new AppError("Solana RPC returned malformed token data", 502, "invalid_rpc_response");
    throw new AppError(error instanceof Error ? `Solana RPC unavailable: ${error.message}` : "Solana RPC unavailable", 503, "solana_unavailable");
  }
}
