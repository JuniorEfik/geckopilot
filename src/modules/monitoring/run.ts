import { and, desc, eq, sql as drizzleSql } from "drizzle-orm";
import { db, schema } from "@/db";
import { getAssetIntelligence } from "@/modules/assets/service";
import { runInvestigation } from "@/modules/investigations/service";
import { getEffectivePolicy } from "@/modules/policies/service";
import { evaluateTreasuryRisk, type AssetRiskMetrics } from "@/modules/risk/engine";
import { syncRiskEvents } from "@/modules/risk/events";
import { analyzeWallet } from "@/modules/treasury/service";
import { shouldClaimMonitoringRun } from "./scheduling";

type MonitoringTrigger = "manual" | "scheduled";
type InvestigationRunner = (eventId: string) => Promise<unknown>;

interface MonitoringInput {
  walletId: string;
  address: string;
  trigger: MonitoringTrigger;
  investigate: InvestigationRunner;
  intervalMinutes?: number;
  respectInterval?: boolean;
}

async function claimMonitoringRun(input: Pick<MonitoringInput, "walletId" | "trigger" | "intervalMinutes" | "respectInterval">) {
  return db.transaction(async (transaction) => {
    const lock = await transaction.execute<{ locked: boolean }>(drizzleSql`select pg_try_advisory_xact_lock(hashtext(${input.walletId})) as locked`);
    if (!lock[0]?.locked) return null;
    const [latest] = await transaction.select().from(schema.monitoringRuns).where(eq(schema.monitoringRuns.walletId, input.walletId)).orderBy(desc(schema.monitoringRuns.startedAt)).limit(1);
    const now = new Date();
    if (!shouldClaimMonitoringRun(latest, {
      intervalMinutes: input.intervalMinutes ?? 15,
      respectInterval: input.respectInterval ?? false,
      now
    })) return null;
    if (latest?.status === "running") {
      await transaction.update(schema.monitoringRuns).set({ status: "failed", error: "Monitoring run exceeded its execution window", completedAt: now }).where(eq(schema.monitoringRuns.id, latest.id));
    }
    const [run] = await transaction.insert(schema.monitoringRuns).values({ walletId: input.walletId, status: "running", trigger: input.trigger }).returning();
    return run;
  });
}

export async function runMonitoringWallet(input: MonitoringInput) {
  const run = await claimMonitoringRun(input);
  if (!run) return { status: "skipped" as const, runId: null };
  try {
    const snapshot = await analyzeWallet(input.address);
    if (!snapshot.id) throw new Error("Snapshot was not persisted");
    const policy = await getEffectivePolicy(input.walletId);
    const metrics: Record<string, AssetRiskMetrics> = {};
    const candidates = snapshot.assets.filter((asset) => asset.coingeckoId && asset.valueUsd !== null).slice(0, 25);
    const intelligence = await Promise.all(candidates.map(async (asset) => {
      try {
        return { mint: asset.mintAddress, data: await getAssetIntelligence(asset.mintAddress, input.address) };
      } catch {
        return { mint: asset.mintAddress, data: null };
      }
    }));
    for (const { mint, data } of intelligence) {
      if (!data) continue;
      metrics[mint] = {
        drawdownPercent: data.historicalRisk?.drawdownPercent,
        annualizedVolatilityPercent: data.historicalRisk?.annualizedVolatilityPercent,
        volumeChangePercent: data.volumeChange?.changePercent,
        liquidityUsd: data.liquidity.aggregateReserveUsd,
        liquidityStatus: data.liquidity.status
      };
    }
    const assessment = evaluateTreasuryRisk(snapshot, policy.config, { policySource: policy.source, policyVersion: policy.version, metrics });
    const events = await syncRiskEvents(input.walletId, snapshot.id, assessment.violations);
    const pending = events.filter((item) => ["high", "critical"].includes(item.severity) && item.investigationStatus === "pending");
    for (let index = 0; index < pending.length; index += 2) {
      await Promise.all(pending.slice(index, index + 2).map((event) => input.investigate(event.id)));
    }
    await db.update(schema.monitoringRuns).set({ status: "completed", snapshotId: snapshot.id, completedAt: new Date() }).where(eq(schema.monitoringRuns.id, run.id));
    return { status: "completed" as const, runId: run.id };
  } catch (error) {
    await db.update(schema.monitoringRuns).set({ status: "failed", error: error instanceof Error ? error.message : "Monitoring failed", completedAt: new Date() }).where(eq(schema.monitoringRuns.id, run.id));
    throw error;
  }
}

export async function runMonitoringBatch(input: { trigger: MonitoringTrigger; walletId?: string }) {
  const conditions = input.trigger === "scheduled" ? [eq(schema.wallets.monitoringEnabled, true)] : [];
  if (input.walletId) conditions.push(eq(schema.wallets.id, input.walletId));
  const wallets = await db.select().from(schema.wallets).where(conditions.length ? and(...conditions) : undefined).orderBy(drizzleSql`${schema.wallets.lastSyncAt} asc nulls first`).limit(input.walletId ? 1 : 2);
  const summary = { selected: wallets.length, completed: 0, skipped: 0, failed: 0 };
  for (const wallet of wallets) {
    try {
      const result = await runMonitoringWallet({
        walletId: wallet.id,
        address: wallet.publicKey,
        trigger: input.trigger,
        investigate: runInvestigation,
        intervalMinutes: wallet.monitoringIntervalMinutes,
        respectInterval: input.trigger === "scheduled"
      });
      summary[result.status] += 1;
    } catch (error) {
      summary.failed += 1;
      console.error(JSON.stringify({ level: "error", task: "monitoring", walletId: wallet.id, message: error instanceof Error ? error.message : "Monitoring failed" }));
    }
  }
  return summary;
}
