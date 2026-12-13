import { errorResponse, AppError } from "@/lib/errors";
import { monitoringSchema } from "@/lib/validation";
import { scheduleWalletMonitoring, getMonitoringQueue } from "@/jobs/queue";
import { getWallet } from "@/modules/treasury/repository";
import { requireWalletOwnership } from "@/modules/wallets/auth";
import { db, schema } from "@/db";
import { eq } from "drizzle-orm";
import { env } from "@/lib/env";
import { dispatchMonitoring } from "@/modules/monitoring/dispatch";
import { assertSameOriginJsonRequest } from "@/lib/request-security";

export async function POST(request: Request) {
  try {
    assertSameOriginJsonRequest(request);
    const input = monitoringSchema.parse(await request.json());
    await requireWalletOwnership(input.walletAddress);
    const wallet = await getWallet(input.walletAddress);
    if (!wallet) throw new AppError("Wallet not found", 404, "not_found");
    if (env.MONITORING_SECRET) {
      if (input.enabled) await dispatchMonitoring({ trigger: "manual", walletId: wallet.id });
      const [updated] = await db.update(schema.wallets).set({ monitoringEnabled: input.enabled, monitoringIntervalMinutes: input.intervalMinutes, updatedAt: new Date() }).where(eq(schema.wallets.id, wallet.id)).returning();
      return Response.json({ monitoringEnabled: updated.monitoringEnabled, monitoringIntervalMinutes: updated.monitoringIntervalMinutes });
    }
    await scheduleWalletMonitoring(wallet.id, wallet.publicKey, input.intervalMinutes, input.enabled);
    if (input.enabled) await getMonitoringQueue().add("monitor-wallet", { walletId: wallet.id, address: wallet.publicKey }, { jobId: `manual-${wallet.id}-${Date.now()}`, removeOnComplete: 20, removeOnFail: 50 });
    const [updated] = await db.update(schema.wallets).set({ monitoringEnabled: input.enabled, monitoringIntervalMinutes: input.intervalMinutes, updatedAt: new Date() }).where(eq(schema.wallets.id, wallet.id)).returning();
    return Response.json({ monitoringEnabled: updated.monitoringEnabled, monitoringIntervalMinutes: updated.monitoringIntervalMinutes });
  } catch (error) {
    return errorResponse(error);
  }
}
