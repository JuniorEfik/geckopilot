import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { errorResponse } from "@/lib/errors";
import { solanaAddressSchema, updatePolicySchema } from "@/lib/validation";
import { getEffectivePolicy, savePolicy } from "@/modules/policies/service";
import { getWallet } from "@/modules/treasury/repository";
import { requireWalletOwnership } from "@/modules/wallets/auth";
import { assertSameOriginJsonRequest } from "@/lib/request-security";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const address = solanaAddressSchema.parse(new URL(request.url).searchParams.get("wallet"));
    await requireWalletOwnership(address);
    const wallet = await getWallet(address);
    if (!wallet) return Response.json({ error: { code: "not_found", message: "Wallet not found" } }, { status: 404 });
    return Response.json({ policy: await getEffectivePolicy(wallet.id), wallet: { monitoringEnabled: wallet.monitoringEnabled, monitoringIntervalMinutes: wallet.monitoringIntervalMinutes } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PUT(request: Request) {
  try {
    assertSameOriginJsonRequest(request);
    const input = updatePolicySchema.parse(await request.json());
    const user = await requireWalletOwnership(input.walletAddress);
    const wallet = await getWallet(input.walletAddress);
    if (!wallet) return Response.json({ error: { code: "not_found", message: "Analyze this wallet before saving a policy" } }, { status: 404 });
    const policy = await savePolicy(wallet.id, user.id, input.config);
    await db.update(schema.wallets).set({ updatedAt: new Date() }).where(eq(schema.wallets.id, wallet.id));
    return Response.json({ policy: { config: policy.config, source: "configured", version: policy.version, createdAt: policy.createdAt } });
  } catch (error) {
    return errorResponse(error);
  }
}
