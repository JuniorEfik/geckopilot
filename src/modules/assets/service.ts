import { getMarketHistory, getTokenPools } from "@/modules/coingecko/client";
import { calculateHistoricalRisk, calculateVolumeChange } from "@/modules/risk/calculations";
import { getLatestSnapshot } from "@/modules/treasury/repository";
import { AppError } from "@/lib/errors";

export async function getAssetIntelligence(mint: string, address: string) {
  const snapshot = await getLatestSnapshot(address);
  const asset = snapshot?.assets.find((item) => item.mintAddress === mint);
  if (!asset || !snapshot) throw new AppError("Asset is not present in the latest treasury snapshot", 404, "not_found");
  const [history, liquidity] = await Promise.all([
    asset.coingeckoId ? getMarketHistory(asset.coingeckoId, 30).catch(() => null) : Promise.resolve(null),
    getTokenPools(mint)
  ]);
  return {
    asset,
    snapshot: { id: snapshot.id, capturedAt: snapshot.capturedAt },
    history,
    historicalRisk: history ? calculateHistoricalRisk(history.prices) : null,
    volumeChange: history ? calculateVolumeChange(history.volumes) : null,
    liquidity,
    attribution: "Market, historical, and pool data provided by CoinGecko. Balances provided by Solana RPC."
  };
}
