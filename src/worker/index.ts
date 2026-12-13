import { Worker } from "bullmq";
import { eq } from "drizzle-orm";
import { db, schema, sql } from "@/db";
import { env } from "@/lib/env";
import { enqueueInvestigation, scheduleWalletMonitoring } from "@/jobs/queue";
import { analyzeWallet } from "@/modules/treasury/service";
import { getEffectivePolicy } from "@/modules/policies/service";
import { evaluateTreasuryRisk } from "@/modules/risk/engine";
import { syncRiskEvents } from "@/modules/risk/events";
import { runInvestigation } from "@/modules/investigations/service";
import { getAssetIntelligence } from "@/modules/assets/service";
import type { AssetRiskMetrics } from "@/modules/risk/engine";

const connection = { url: env.REDIS_URL, maxRetriesPerRequest: null };

const monitoringWorker = new Worker("geckopilot-monitoring", async (job) => {
  if (job.name !== "monitor-wallet") return;
  const { walletId, address } = job.data as { walletId: string; address: string };
  const [run] = await db.insert(schema.monitoringRuns).values({ walletId, status: "running", trigger: job.repeatJobKey ? "scheduled" : "manual" }).returning();
  try {
    const snapshot = await analyzeWallet(address);
    if (!snapshot.id) throw new Error("Snapshot was not persisted");
    const policy = await getEffectivePolicy(walletId);
    const metrics: Record<string, AssetRiskMetrics> = {};
    const candidates = snapshot.assets.filter((asset) => asset.coingeckoId && asset.valueUsd !== null).slice(0, 25);
    const intelligence = await Promise.all(candidates.map(async (asset) => {
      try {
        return { mint: asset.mintAddress, data: await getAssetIntelligence(asset.mintAddress, address) };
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
    const events = await syncRiskEvents(walletId, snapshot.id, assessment.violations);
    for (const event of events.filter((item) => ["high", "critical"].includes(item.severity) && item.investigationStatus === "pending")) {
      await enqueueInvestigation(event.id);
    }
    await db.update(schema.monitoringRuns).set({ status: "completed", snapshotId: snapshot.id, completedAt: new Date() }).where(eq(schema.monitoringRuns.id, run.id));
  } catch (error) {
    await db.update(schema.monitoringRuns).set({ status: "failed", error: error instanceof Error ? error.message : "Monitoring failed", completedAt: new Date() }).where(eq(schema.monitoringRuns.id, run.id));
    throw error;
  }
}, { connection, concurrency: 2 });

const investigationWorker = new Worker("geckopilot-investigations", async (job) => {
  if (job.name === "investigate") await runInvestigation((job.data as { eventId: string }).eventId);
}, { connection, concurrency: 2 });

for (const worker of [monitoringWorker, investigationWorker]) {
  worker.on("failed", (job, error) => console.error(JSON.stringify({ level: "error", worker: worker.name, jobId: job?.id, message: error.message })));
}

const enabledWallets = await db.select().from(schema.wallets).where(eq(schema.wallets.monitoringEnabled, true));
for (const wallet of enabledWallets) await scheduleWalletMonitoring(wallet.id, wallet.publicKey, wallet.monitoringIntervalMinutes, true);
console.log(JSON.stringify({ level: "info", message: "GeckoPilot workers started", scheduledWallets: enabledWallets.length }));

async function shutdown() {
  await Promise.all([monitoringWorker.close(), investigationWorker.close()]);
  await sql.end();
  process.exit(0);
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
