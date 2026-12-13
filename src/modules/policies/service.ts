import { desc, eq, sql as drizzleSql } from "drizzle-orm";
import { db, schema } from "@/db";
import { DEFAULT_POLICY, type PolicyConfig } from "./types";

export async function getEffectivePolicy(walletId: string) {
  const [policy] = await db.select().from(schema.riskPolicies).where(eq(schema.riskPolicies.walletId, walletId)).orderBy(desc(schema.riskPolicies.version)).limit(1);
  if (!policy) return { config: DEFAULT_POLICY, source: "default" as const, version: null };
  return { config: policy.config, source: "configured" as const, version: policy.version };
}

export async function savePolicy(walletId: string, userId: string, config: PolicyConfig) {
  return db.transaction(async (transaction) => {
    await transaction.execute(drizzleSql`select pg_advisory_xact_lock(hashtext(${walletId}))`);
    const [current] = await transaction.select().from(schema.riskPolicies).where(eq(schema.riskPolicies.walletId, walletId)).orderBy(desc(schema.riskPolicies.version)).limit(1);
    const version = (current?.version ?? 0) + 1;
    const [saved] = await transaction.insert(schema.riskPolicies).values({ walletId, version, config, createdBy: userId }).returning();
    return saved;
  });
}
