import Decimal from "decimal.js";
import { env } from "@/lib/runtime-env";
import { getPricesByCoinIds, getSolanaCoinCatalog, getTokenInfo } from "@/modules/coingecko/client";
import type { CoinIdentity } from "@/modules/coingecko/types";
import { discoverWallet } from "@/modules/solana/client";
import { percentage, quantityFromRaw, sumValues, valueAsset } from "@/modules/risk/calculations";
import { ensureWallet, saveSnapshot } from "./repository";
import { NATIVE_SOL_MINT, type TreasuryAssetView, type TreasurySnapshotView, type WalletDiscovery } from "./types";
import { selectDiscoveredAssets } from "./asset-selection";

const BUILT_IN_STABLECOINS = new Set(["usd-coin", "tether", "paypal-usd", "first-digital-usd", "usds", "dai", "usdx-money-usdx", "circle-usyc"]);

function nativeIdentity(): CoinIdentity {
  return { coingeckoId: "solana", name: "Solana", symbol: "SOL", category: "Layer 1" };
}

async function resolveIdentities(discovery: WalletDiscovery): Promise<Map<string, CoinIdentity>> {
  const identities = new Map<string, CoinIdentity>();
  let catalog = new Map<string, CoinIdentity>();
  try {
    catalog = await getSolanaCoinCatalog();
  } catch (error) {
    console.error(JSON.stringify({ level: "warn", integration: "coingecko", operation: "catalog", message: error instanceof Error ? error.message : "Catalog unavailable" }));
  }
  for (const asset of discovery.assets) {
    if (asset.isNative) {
      identities.set(asset.mintAddress, nativeIdentity());
      continue;
    }
    const identity = catalog.get(asset.mintAddress);
    if (identity) identities.set(asset.mintAddress, identity);
  }
  if (env.COINGECKO_PLAN !== "keyless") {
    const unresolved = discovery.assets.filter((asset) => !identities.has(asset.mintAddress)).slice(0, 25);
    await Promise.all(unresolved.map(async (asset) => {
      try {
        const identity = await getTokenInfo(asset.mintAddress);
        if (identity) identities.set(asset.mintAddress, identity);
      } catch {
        // Unresolved assets remain explicitly unidentified.
      }
    }));
  }
  return identities;
}

export async function buildTreasurySnapshot(discovery: WalletDiscovery): Promise<TreasurySnapshotView> {
  const identities = await resolveIdentities(discovery);
  const selectedAssets = selectDiscoveredAssets(discovery.assets, new Set(identities.keys()));
  const coinIds = [...new Set(selectedAssets.map((asset) => identities.get(asset.mintAddress)?.coingeckoId).filter((id): id is string => Boolean(id)))];
  let prices = new Map<string, Awaited<ReturnType<typeof getPricesByCoinIds>> extends Map<string, infer T> ? T : never>();
  try {
    prices = await getPricesByCoinIds(coinIds);
  } catch (error) {
    console.error(JSON.stringify({ level: "warn", integration: "coingecko", operation: "prices", message: error instanceof Error ? error.message : "Prices unavailable" }));
  }
  const stablecoins = new Set([...BUILT_IN_STABLECOINS, ...env.stablecoinIds]);
  const assets: TreasuryAssetView[] = selectedAssets.map((discovered) => {
    const identity = identities.get(discovered.mintAddress);
    const price = identity ? prices.get(identity.coingeckoId) : undefined;
    const quantity = quantityFromRaw(discovered.rawAmount, discovered.decimals);
    const priceUsd = price?.usd != null ? new Decimal(price.usd).toFixed() : null;
    const base = {
      mintAddress: discovered.mintAddress,
      coingeckoId: identity?.coingeckoId ?? null,
      name: identity?.name ?? "Unidentified Solana asset",
      symbol: identity?.symbol ?? `${discovered.mintAddress.slice(0, 4)}…${discovered.mintAddress.slice(-4)}`,
      decimals: discovered.decimals,
      rawAmount: discovered.rawAmount,
      quantity,
      priceUsd,
      valueUsd: null as string | null,
      allocationPercentage: null,
      change24h: price?.change24h != null ? new Decimal(price.change24h).toFixed() : null,
      category: identity?.coingeckoId && stablecoins.has(identity.coingeckoId) ? "Stablecoins" : identity?.category ?? (discovered.isNative ? "Layer 1" : "Other"),
      isStablecoin: identity ? stablecoins.has(identity.coingeckoId) : false,
      isNative: discovered.isNative,
      metadataStatus: identity ? "available" as const : "unavailable" as const,
      priceStatus: !price || price.usd == null ? "unavailable" as const : price.freshness === "stale" ? "stale" as const : "available" as const,
      priceSourceTimestamp: price?.sourceTimestamp ?? null
    };
    return { ...base, valueUsd: valueAsset(base) };
  });
  const totalValue = sumValues(assets.map((asset) => asset.valueUsd));
  const pricedAssets = assets.filter((asset) => asset.valueUsd !== null);
  if (pricedAssets.length && new Decimal(totalValue).gt(0)) {
    for (const asset of pricedAssets) asset.allocationPercentage = percentage(asset.valueUsd!, totalValue);
  }
  const stableValue = sumValues(assets.filter((asset) => asset.isStablecoin).map((asset) => asset.valueUsd));
  assets.sort((left, right) => new Decimal(right.valueUsd ?? -1).cmp(new Decimal(left.valueUsd ?? -1)));
  const hasOmissions = discovery.skippedAccountCount > 0 || selectedAssets.length < discovery.assets.length;
  const dataQualityStatus = !pricedAssets.length ? "unavailable" : !hasOmissions && pricedAssets.length === assets.length && assets.every((asset) => asset.priceStatus === "available") ? "complete" : "partial";
  return {
    walletAddress: discovery.address,
    totalValueUsd: pricedAssets.length ? totalValue : null,
    assetCount: assets.length,
    pricedAssetCount: pricedAssets.length,
    solBalance: quantityFromRaw(discovery.assets.find((asset) => asset.isNative)?.rawAmount ?? "0", 9),
    stablecoinExposure: pricedAssets.length && new Decimal(totalValue).gt(0) ? percentage(stableValue, totalValue) : null,
    dataQualityStatus,
    rpcSlot: discovery.slot?.toString() ?? null,
    capturedAt: discovery.capturedAt.toISOString(),
    assets
  };
}

export async function analyzeWallet(address: string, label?: string): Promise<TreasurySnapshotView> {
  const wallet = await ensureWallet(address, label);
  if (!wallet) throw new Error("Unable to initialize wallet");
  const discovery = await discoverWallet(address);
  const snapshot = await buildTreasurySnapshot(discovery);
  const saved = await saveSnapshot(wallet.id, snapshot);
  return { ...snapshot, id: saved.id };
}

export function isNativeSol(mint: string): boolean {
  return mint === NATIVE_SOL_MINT;
}
