import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { RiskViolation } from "./types";

export function eventDedupKey(walletId: string, violation: RiskViolation): string {
  return `${walletId}:${violation.policySource}:${violation.ruleKey}:${violation.subjectKey}`;
}

export async function syncRiskEvents(walletId: string, snapshotId: string, violations: RiskViolation[], options: { recoverMissing?: boolean; notify?: boolean } = {}) {
  const currentKeys = new Set(violations.map((item) => eventDedupKey(walletId, item)));
  const savedEvents = [];
  for (const violation of violations) {
    const dedupKey = eventDedupKey(walletId, violation);
    const inserted = await db.insert(schema.riskEvents).values({
      walletId,
      snapshotId,
      assetMint: violation.assetMint,
      eventType: violation.eventType,
      dedupKey,
      severity: violation.severity,
      title: violation.title,
      description: violation.description,
      measurements: violation
    }).onConflictDoNothing().returning();
    if (inserted[0]) {
      savedEvents.push(inserted[0]);
      if (options.notify !== false) await db.insert(schema.notifications).values({ walletId, eventId: inserted[0].id, kind: "risk_event", message: violation.title });
    } else {
      const [updated] = await db.update(schema.riskEvents).set({ snapshotId, severity: violation.severity, title: violation.title, description: violation.description, measurements: violation, lastSeenAt: new Date() }).where(and(eq(schema.riskEvents.dedupKey, dedupKey), eq(schema.riskEvents.status, "open"))).returning();
      if (updated) savedEvents.push(updated);
    }
  }
  const openEvents = options.recoverMissing === false ? [] : await db.select().from(schema.riskEvents).where(and(eq(schema.riskEvents.walletId, walletId), eq(schema.riskEvents.status, "open")));
  for (const event of openEvents) {
    if (!currentKeys.has(event.dedupKey)) {
      await db.update(schema.riskEvents).set({ status: "recovered", recoveredAt: new Date(), lastSeenAt: new Date() }).where(eq(schema.riskEvents.id, event.id));
      if (options.notify !== false) await db.insert(schema.notifications).values({ walletId, eventId: event.id, kind: "recovery", message: `Recovered: ${event.title}` });
    }
  }
  return savedEvents;
}

export async function getWalletEvents(walletId: string, limit = 50) {
  return db.select().from(schema.riskEvents).where(eq(schema.riskEvents.walletId, walletId)).orderBy(desc(schema.riskEvents.lastSeenAt)).limit(limit);
}
