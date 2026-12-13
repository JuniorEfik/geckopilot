import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { TreasurySnapshotView } from "./types";

export async function ensureWallet(address: string, label?: string) {
  const [wallet] = await db.insert(schema.wallets).values({ publicKey: address, label: label || null }).onConflictDoNothing().returning();
  if (wallet) return wallet;
  if (label !== undefined) await db.update(schema.wallets).set({ label: label || null, updatedAt: new Date() }).where(eq(schema.wallets.publicKey, address));
  return db.query.wallets.findFirst({ where: eq(schema.wallets.publicKey, address) });
}

export async function getWallet(address: string) {
  return db.query.wallets.findFirst({ where: eq(schema.wallets.publicKey, address) });
}

export async function saveSnapshot(walletId: string, snapshot: TreasurySnapshotView) {
  return db.transaction(async (transaction) => {
    const [saved] = await transaction.insert(schema.treasurySnapshots).values({
      walletId,
      totalValueUsd: snapshot.totalValueUsd,
      assetCount: snapshot.assetCount,
      pricedAssetCount: snapshot.pricedAssetCount,
      solBalance: snapshot.solBalance,
      stablecoinExposure: snapshot.stablecoinExposure,
      dataQualityStatus: snapshot.dataQualityStatus,
      rpcSlot: snapshot.rpcSlot ? BigInt(snapshot.rpcSlot) : null,
      capturedAt: new Date(snapshot.capturedAt)
    }).returning();
    if (snapshot.assets.length) {
      await transaction.insert(schema.treasuryAssets).values(snapshot.assets.map((asset) => ({
        snapshotId: saved.id,
        mintAddress: asset.mintAddress,
        coingeckoId: asset.coingeckoId,
        name: asset.name,
        symbol: asset.symbol,
        decimals: asset.decimals,
        rawAmount: asset.rawAmount,
        quantity: asset.quantity,
        priceUsd: asset.priceUsd,
        valueUsd: asset.valueUsd,
        allocationPercentage: asset.allocationPercentage,
        change24h: asset.change24h,
        category: asset.category,
        isStablecoin: asset.isStablecoin,
        isNative: asset.isNative,
        metadataStatus: asset.metadataStatus,
        priceStatus: asset.priceStatus,
        priceSourceTimestamp: asset.priceSourceTimestamp ? new Date(asset.priceSourceTimestamp) : null
      })));
    }
    await transaction.update(schema.wallets).set({ lastSyncAt: new Date(snapshot.capturedAt), updatedAt: new Date() }).where(eq(schema.wallets.id, walletId));
    return saved;
  });
}

function mapSnapshot(walletAddress: string, snapshot: typeof schema.treasurySnapshots.$inferSelect, assets: Array<typeof schema.treasuryAssets.$inferSelect>): TreasurySnapshotView {
  return {
    id: snapshot.id,
    walletAddress,
    totalValueUsd: snapshot.totalValueUsd,
    assetCount: snapshot.assetCount,
    pricedAssetCount: snapshot.pricedAssetCount,
    solBalance: snapshot.solBalance,
    stablecoinExposure: snapshot.stablecoinExposure,
    dataQualityStatus: snapshot.dataQualityStatus as TreasurySnapshotView["dataQualityStatus"],
    rpcSlot: snapshot.rpcSlot?.toString() ?? null,
    capturedAt: snapshot.capturedAt.toISOString(),
    assets: assets.map((asset) => ({
      id: asset.id,
      mintAddress: asset.mintAddress,
      coingeckoId: asset.coingeckoId,
      name: asset.name,
      symbol: asset.symbol,
      decimals: asset.decimals,
      rawAmount: asset.rawAmount,
      quantity: asset.quantity,
      priceUsd: asset.priceUsd,
      valueUsd: asset.valueUsd,
      allocationPercentage: asset.allocationPercentage,
      change24h: asset.change24h,
      category: asset.category,
      isStablecoin: asset.isStablecoin,
      isNative: asset.isNative,
      metadataStatus: asset.metadataStatus as "available" | "stale" | "unavailable",
      priceStatus: asset.priceStatus as "available" | "stale" | "unavailable",
      priceSourceTimestamp: asset.priceSourceTimestamp?.toISOString() ?? null
    }))
  };
}

export async function getLatestSnapshot(address: string): Promise<TreasurySnapshotView | null> {
  const wallet = await getWallet(address);
  if (!wallet) return null;
  const [snapshot] = await db.select().from(schema.treasurySnapshots).where(eq(schema.treasurySnapshots.walletId, wallet.id)).orderBy(desc(schema.treasurySnapshots.capturedAt)).limit(1);
  if (!snapshot) return null;
  const assets = await db.select().from(schema.treasuryAssets).where(eq(schema.treasuryAssets.snapshotId, snapshot.id));
  return mapSnapshot(address, snapshot, assets);
}

export async function getSnapshotById(id: string): Promise<TreasurySnapshotView | null> {
  const [snapshot] = await db.select().from(schema.treasurySnapshots).where(eq(schema.treasurySnapshots.id, id)).limit(1);
  if (!snapshot) return null;
  const wallet = await db.query.wallets.findFirst({ where: eq(schema.wallets.id, snapshot.walletId) });
  if (!wallet) return null;
  const assets = await db.select().from(schema.treasuryAssets).where(eq(schema.treasuryAssets.snapshotId, id));
  return mapSnapshot(wallet.publicKey, snapshot, assets);
}
