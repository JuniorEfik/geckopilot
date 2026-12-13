export interface CoinIdentity {
  coingeckoId: string;
  name: string;
  symbol: string;
  category: string | null;
}

export interface PriceObservation {
  usd: number | null;
  change24h: number | null;
  volume24h: number | null;
  marketCap: number | null;
  sourceTimestamp: string | null;
  retrievedAt: string;
  freshness: "fresh" | "stale";
  endpoint: string;
}

export interface MarketHistory {
  prices: Array<[number, number]>;
  volumes: Array<[number, number]>;
  retrievedAt: string;
  freshness: "fresh" | "stale";
  endpoint: string;
}

export interface PoolObservation {
  address: string;
  name: string;
  reserveUsd: string | null;
  volume24hUsd: string | null;
  priceChange24h: string | null;
  transactions24h: number | null;
  createdAt: string | null;
}

export interface LiquidityObservation {
  status: "available" | "unavailable";
  pools: PoolObservation[];
  aggregateReserveUsd: string | null;
  endpoint: string;
  retrievedAt: string | null;
  freshness: "fresh" | "stale" | "unavailable";
  message?: string;
}
