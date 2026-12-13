import { Queue } from "bullmq";
import { env } from "@/lib/runtime-env";

const globalQueues = globalThis as unknown as { monitoringQueue?: Queue; investigationQueue?: Queue };
const connection = { url: env.REDIS_URL, maxRetriesPerRequest: null };

export function getMonitoringQueue(): Queue {
  globalQueues.monitoringQueue ??= new Queue("geckopilot-monitoring", { connection });
  return globalQueues.monitoringQueue;
}

export function getInvestigationQueue(): Queue {
  globalQueues.investigationQueue ??= new Queue("geckopilot-investigations", { connection });
  return globalQueues.investigationQueue;
}

export async function scheduleWalletMonitoring(walletId: string, address: string, intervalMinutes: number, enabled: boolean) {
  const queue = getMonitoringQueue();
  const schedulerId = `wallet-${walletId}`;
  if (!enabled) {
    await queue.removeJobScheduler(schedulerId);
    return;
  }
  await queue.upsertJobScheduler(schedulerId, { every: intervalMinutes * 60_000 }, {
    name: "monitor-wallet",
    data: { walletId, address },
    opts: { removeOnComplete: 50, removeOnFail: 100, attempts: 3, backoff: { type: "exponential", delay: 10_000 } }
  });
}

export async function enqueueInvestigation(eventId: string) {
  await getInvestigationQueue().add("investigate", { eventId }, { jobId: `event-${eventId}`, attempts: 2, backoff: { type: "exponential", delay: 5000 }, removeOnComplete: 100, removeOnFail: 100 });
}
