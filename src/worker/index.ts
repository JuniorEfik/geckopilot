import { Worker } from "bullmq";
import { eq } from "drizzle-orm";
import { db, schema, sql } from "@/db";
import { env } from "@/lib/runtime-env";
import { enqueueInvestigation, scheduleWalletMonitoring } from "@/jobs/queue";
import { runInvestigation } from "@/modules/investigations/service";
import { runMonitoringWallet } from "@/modules/monitoring/run";

const connection = { url: env.REDIS_URL, maxRetriesPerRequest: null };

const monitoringWorker = new Worker("geckopilot-monitoring", async (job) => {
  if (job.name !== "monitor-wallet") return;
  const { walletId, address } = job.data as { walletId: string; address: string };
  await runMonitoringWallet({ walletId, address, trigger: job.repeatJobKey ? "scheduled" : "manual", investigate: enqueueInvestigation });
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
