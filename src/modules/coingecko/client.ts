import Coingecko from "@coingecko/coingecko-typescript";
import Decimal from "decimal.js";
import { env } from "@/lib/runtime-env";
import { coingeckoCached } from "@/lib/cache";
import { AppError } from "@/lib/errors";
import type { CoinIdentity, LiquidityObservation, MarketHistory, PriceObservation } from "./types";

const globalForCoinGecko = globalThis as unknown as { coingecko?: Coingecko };

export function getCoinGeckoClient(): Coingecko {
  if (!globalForCoinGecko.coingecko) {
    globalForCoinGecko.coingecko = new Coingecko({
      environment: env.COINGECKO_PLAN === "pro" ? "pro" : "demo",
      proAPIKey: env.COINGECKO_PLAN === "pro" ? env.COINGECKO_API_KEY : null,
      demoAPIKey: env.COINGECKO_PLAN === "demo" ? env.COINGECKO_API_KEY : null,
      defaultHeaders: env.COINGECKO_PLAN === "keyless" ? { "x-cg-demo-api-key": null } : undefined,
      maxRetries: 2,
      timeout: 12_000
    });
  }
  return globalForCoinGecko.coingecko;
}

function timestampFromUnix(value: number | undefined): string | null {
  return value ? new Date(value * 1000).toISOString() : null;
}

function chunks<T>(values: T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(values.length / size) }, (_, index) => values.slice(index * size, (index + 1) * size));
}

export async function getSolanaCoinCatalog(): Promise<Map<string, CoinIdentity>> {
  const result = await coingeckoCached({
    endpoint: "/coins/list?include_platform=true",
    keyParts: ["coins-list", "solana"],
    ttlSeconds: 43_200,
    staleGraceSeconds: 172_800,
    loader: () => getCoinGeckoClient().coins.list.get({ include_platform: true })
  });
  const catalog = new Map<string, CoinIdentity>();
  for (const coin of result.data) {
    const mint = coin.platforms?.solana;
    if (mint && !catalog.has(mint)) catalog.set(mint, { coingeckoId: coin.id, name: coin.name, symbol: coin.symbol.toUpperCase(), category: null });
  }
  return catalog;
}

export async function getTokenInfo(mint: string): Promise<CoinIdentity | null> {
  if (env.COINGECKO_PLAN === "keyless") return null;
  const result = await coingeckoCached({
    endpoint: `/onchain/networks/solana/tokens/${encodeURIComponent(mint)}/info`,
    keyParts: ["token-info", mint],
    ttlSeconds: 3600,
    staleGraceSeconds: 86_400,
    loader: () => getCoinGeckoClient().onchain.networks.tokens.info.get(mint, { network: "solana" })
  });
  const attributes = result.data.data.attributes;
  if (!attributes.coingecko_coin_id) return null;
  return {
    coingeckoId: attributes.coingecko_coin_id,
    name: attributes.name,
    symbol: attributes.symbol.toUpperCase(),
    category: attributes.categories[0] ?? null
  };
}

export async function getPricesByCoinIds(ids: string[]): Promise<Map<string, PriceObservation>> {
  const observations = new Map<string, PriceObservation>();
  await Promise.all(chunks([...new Set(ids)], 50).map(async (batch) => {
    const result = await coingeckoCached({
      endpoint: "/simple/price",
      keyParts: ["simple-price", batch],
      ttlSeconds: 45,
      staleGraceSeconds: 900,
      loader: () => getCoinGeckoClient().simple.price.get({
        ids: batch.join(","),
        vs_currencies: "usd",
        include_24hr_change: true,
        include_24hr_vol: true,
        include_market_cap: true,
        include_last_updated_at: true,
        precision: "full"
      })
    });
    for (const id of batch) {
      const value = result.data[id];
      observations.set(id, {
        usd: value?.usd ?? null,
        change24h: value?.usd_24h_change ?? null,
        volume24h: value?.usd_24h_vol ?? null,
        marketCap: value?.usd_market_cap ?? null,
        sourceTimestamp: timestampFromUnix(value?.last_updated_at),
        retrievedAt: result.retrievedAt,
        freshness: result.freshness,
        endpoint: result.endpoint
      });
    }
  }));
  return observations;
}

export async function getPricesByMints(mints: string[]): Promise<Map<string, PriceObservation>> {
  const observations = new Map<string, PriceObservation>();
  await Promise.all(chunks([...new Set(mints)], 50).map(async (batch) => {
    const result = await coingeckoCached({
      endpoint: "/simple/token_price/solana",
      keyParts: ["token-price", batch],
      ttlSeconds: 45,
      staleGraceSeconds: 900,
      loader: () => getCoinGeckoClient().simple.tokenPrice.getID("solana", {
        contract_addresses: batch.join(","),
        vs_currencies: "usd",
        include_24hr_change: true,
        include_24hr_vol: true,
        include_last_updated_at: true,
        precision: "full"
      })
    });
    for (const [mint, value] of Object.entries(result.data)) {
      observations.set(mint, {
        usd: value.usd ?? null,
        change24h: value.usd_24h_change ?? null,
        volume24h: value.usd_24h_vol ?? null,
        marketCap: value.usd_market_cap ?? null,
        sourceTimestamp: timestampFromUnix(value.last_updated_at),
        retrievedAt: result.retrievedAt,
        freshness: result.freshness,
        endpoint: result.endpoint
      });
    }
  }));
  return observations;
}

export async function getMarketHistory(coingeckoId: string, days = 30): Promise<MarketHistory> {
  const boundedDays = Math.min(Math.max(Math.trunc(days), 1), 365);
  const result = await coingeckoCached({
    endpoint: `/coins/${encodeURIComponent(coingeckoId)}/market_chart`,
    keyParts: ["market-chart", coingeckoId, boundedDays],
    ttlSeconds: 900,
    staleGraceSeconds: 21_600,
    loader: () => getCoinGeckoClient().coins.marketChart.get(coingeckoId, {
      vs_currency: "usd",
      days: String(boundedDays),
      interval: boundedDays > 1 ? "daily" : undefined,
      precision: "full"
    })
  });
  return {
    prices: result.data.prices as Array<[number, number]>,
    volumes: result.data.total_volumes as Array<[number, number]>,
    retrievedAt: result.retrievedAt,
    freshness: result.freshness,
    endpoint: result.endpoint
  };
}

export async function getTokenPools(mint: string): Promise<LiquidityObservation> {
  const endpoint = `/onchain/networks/solana/tokens/${encodeURIComponent(mint)}/pools`;
  if (env.COINGECKO_PLAN === "keyless") {
    return { status: "unavailable", pools: [], aggregateReserveUsd: null, endpoint, retrievedAt: null, freshness: "unavailable", message: "Pool intelligence requires a configured CoinGecko Demo or Pro API key." };
  }
  try {
    const result = await coingeckoCached({
      endpoint,
      keyParts: ["token-pools", mint],
      ttlSeconds: 60,
      staleGraceSeconds: 900,
      loader: () => getCoinGeckoClient().onchain.networks.tokens.pools.get(mint, { network: "solana", page: 1 })
    });
    const pools = result.data.data.map((pool) => ({
      address: pool.attributes.address,
      name: pool.attributes.name,
      reserveUsd: pool.attributes.reserve_in_usd ?? null,
      volume24hUsd: pool.attributes.volume_usd?.h24 ?? null,
      priceChange24h: pool.attributes.price_change_percentage?.h24 ?? null,
      transactions24h: pool.attributes.transactions?.h24 ? (pool.attributes.transactions.h24.buys ?? 0) + (pool.attributes.transactions.h24.sells ?? 0) : null,
      createdAt: pool.attributes.pool_created_at ?? null
    }));
    const aggregateReserveUsd = pools.reduce((total, pool) => total.plus(pool.reserveUsd ?? 0), new Decimal(0)).toFixed();
    return { status: "available", pools, aggregateReserveUsd, endpoint, retrievedAt: result.retrievedAt, freshness: result.freshness, message: result.warning };
  } catch (error) {
    return { status: "unavailable", pools: [], aggregateReserveUsd: null, endpoint, retrievedAt: null, freshness: "unavailable", message: error instanceof Error ? error.message : "Pool data unavailable" };
  }
}

export async function pingCoinGecko(): Promise<boolean> {
  const response = await getCoinGeckoClient().ping.get();
  return Boolean(response.gecko_says);
}

export function requireCoinGeckoKey(): void {
  if (env.COINGECKO_PLAN === "keyless") throw new AppError("This endpoint requires a CoinGecko API key", 503, "integration_unavailable");
}
