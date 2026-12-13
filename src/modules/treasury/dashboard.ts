import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { evaluateTreasuryRisk } from "@/modules/risk/engine";
import { getWalletEvents } from "@/modules/risk/events";
import { getEffectivePolicy } from "@/modules/policies/service";
import { getLatestSnapshot, getWallet } from "./repository";

export async function getTreasuryDashboard(address: string, userId?: string) {
  const [snapshot, wallet] = await Promise.all([getLatestSnapshot(address), getWallet(address)]);
  if (!snapshot || !wallet) return null;
  const canEdit = Boolean(userId && wallet.ownerId === userId);
  const policy = canEdit ? await getEffectivePolicy(wallet.id) : { config: (await import("@/modules/policies/types")).DEFAULT_POLICY, source: "default" as const, version: null };
  const assessment = evaluateTreasuryRisk(snapshot, policy.config, { policySource: policy.source, policyVersion: policy.version });
  const events = await getWalletEvents(wallet.id);
  const [monitoringRun] = canEdit ? await db.select().from(schema.monitoringRuns).where(eq(schema.monitoringRuns.walletId, wallet.id)).orderBy(desc(schema.monitoringRuns.startedAt)).limit(1) : [];
  return {
    snapshot,
    assessment,
    events: events.filter((event) => canEdit || event.measurements.policySource === "default"),
    wallet: {
      address: wallet.publicKey,
      label: wallet.label,
      ownerId: canEdit ? wallet.ownerId : null,
      monitoringEnabled: canEdit ? wallet.monitoringEnabled : false,
      monitoringIntervalMinutes: canEdit ? wallet.monitoringIntervalMinutes : null,
      lastSyncAt: wallet.lastSyncAt?.toISOString() ?? null
    },
    monitoringRun: monitoringRun ?? null,
    canEdit
  };
}
