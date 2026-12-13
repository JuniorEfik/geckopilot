export const NATIVE_SOL_MINT = "So11111111111111111111111111111111111111112";

export type DataAvailability = "available" | "stale" | "unavailable";

export interface TreasuryAssetView {
  id?: string;
  mintAddress: string;
  coingeckoId: string | null;
  name: string;
  symbol: string;
  decimals: number;
  rawAmount: string;
  quantity: string;
  priceUsd: string | null;
  valueUsd: string | null;
  allocationPercentage: string | null;
  change24h: string | null;
  category: string | null;
  isStablecoin: boolean;
  isNative: boolean;
  metadataStatus: DataAvailability;
  priceStatus: DataAvailability;
  priceSourceTimestamp: string | null;
}

export interface TreasurySnapshotView {
  id?: string;
  walletAddress: string;
  totalValueUsd: string | null;
  assetCount: number;
  pricedAssetCount: number;
  solBalance: string;
  stablecoinExposure: string | null;
  dataQualityStatus: "complete" | "partial" | "unavailable";
  rpcSlot: string | null;
  capturedAt: string;
  assets: TreasuryAssetView[];
}

export interface DiscoveredAsset {
  mintAddress: string;
  rawAmount: string;
  decimals: number;
  isNative: boolean;
}

export interface WalletDiscovery {
  address: string;
  slot: bigint | null;
  capturedAt: Date;
  skippedAccountCount: number;
  assets: DiscoveredAsset[];
}
