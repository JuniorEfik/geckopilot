import { Connection, PublicKey } from "@solana/web3.js";
import { env } from "@/lib/runtime-env";
import { AppError } from "@/lib/errors";
import { NATIVE_SOL_MINT, type DiscoveredAsset, type WalletDiscovery } from "@/modules/treasury/types";
import { aggregateTokenAccounts } from "./token-accounts";

const globalForSolana = globalThis as unknown as { solanaConnection?: Connection };
const TOKEN_PROGRAM_ID = new PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
const TOKEN_2022_PROGRAM_ID = new PublicKey("TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb");

export function getSolanaConnection(): Connection {
  if (!globalForSolana.solanaConnection) {
    globalForSolana.solanaConnection = new Connection(env.SOLANA_RPC_URL, { commitment: "confirmed", confirmTransactionInitialTimeout: 20_000 });
  }
  return globalForSolana.solanaConnection;
}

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
    const { aggregated, skippedAccountCount } = aggregateTokenAccounts([...classicResponse.value, ...token2022Response.value]);
    const assets: DiscoveredAsset[] = [
      { mintAddress: NATIVE_SOL_MINT, rawAmount: String(balanceResponse), decimals: 9, isNative: true },
      ...[...aggregated.entries()].map(([mintAddress, value]) => ({ mintAddress, rawAmount: value.rawAmount.toString(), decimals: value.decimals, isNative: false }))
    ];
    return {
      address,
      slot: BigInt(classicResponse.context.slot || token2022Response.context.slot),
      capturedAt: new Date(),
      skippedAccountCount,
      assets
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(error instanceof Error ? `Solana RPC unavailable: ${error.message}` : "Solana RPC unavailable", 503, "solana_unavailable");
  }
}
