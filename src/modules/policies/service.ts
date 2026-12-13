import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { DEFAULT_POLICY, type PolicyConfig } from "./types";

export async function getEffectivePolicy(walletId: string) {
  const [policy] = await db.select().from(schema.riskPolicies).where(eq(schema.riskPolicies.walletId, walletId)).orderBy(desc(schema.riskPolicies.version)).limit(1);
  if (!policy) return { config: DEFAULT_POLICY, source: "default" as const, version: null };
  return { config: policy.config, source: "configured" as const, version: policy.version };
}

export async function savePolicy(walletId: string, userId: string, config: PolicyConfig) {
  const current = await getEffectivePolicy(walletId);
  const version = (current.version ?? 0) + 1;
  const [saved] = await db.insert(schema.riskPolicies).values({ walletId, version, config, createdBy: userId }).returning();
  return saved;
}
