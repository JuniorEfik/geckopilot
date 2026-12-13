import { analyzeWalletSchema } from "@/lib/validation";
import { errorResponse, AppError } from "@/lib/errors";
import { checkRateLimit, requestIdentity } from "@/lib/rate-limit";
import { analyzeWallet } from "@/modules/treasury/service";
import { getWallet } from "@/modules/treasury/repository";
import { getSessionUser } from "@/modules/wallets/auth";
import { getEffectivePolicy } from "@/modules/policies/service";
import { DEFAULT_POLICY } from "@/modules/policies/types";
import { evaluateTreasuryRisk } from "@/modules/risk/engine";
import { syncRiskEvents } from "@/modules/risk/events";
import { assertJsonRequest } from "@/lib/request-security";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertJsonRequest(request);
    const rate = await checkRateLimit(`analyze:${requestIdentity(request)}`, 12, 10 * 60_000);
    if (!rate.allowed) return Response.json({ error: { code: "rate_limited", message: "Too many analyses. Try again shortly." } }, { status: 429, headers: { "Retry-After": String(rate.retryAfter) } });
    const input = analyzeWalletSchema.parse(await request.json());
    const walletRate = await checkRateLimit(`analyze-wallet:${input.address}`, 6, 10 * 60_000);
    if (!walletRate.allowed) return Response.json({ error: { code: "rate_limited", message: "This treasury is being refreshed frequently. Try again shortly." } }, { status: 429, headers: { "Retry-After": String(walletRate.retryAfter) } });
    const user = await getSessionUser();
    const existingWallet = await getWallet(input.address);
    const canEdit = Boolean(user && existingWallet?.ownerId === user.id);
    const snapshot = await analyzeWallet(input.address, canEdit ? input.label : undefined);
    const wallet = await getWallet(input.address);
    if (!wallet || !snapshot.id) throw new AppError("Snapshot persistence failed", 500);
    const policy = canEdit ? await getEffectivePolicy(wallet.id) : { config: DEFAULT_POLICY, source: "default" as const, version: null };
    const assessment = evaluateTreasuryRisk(snapshot, policy.config, { policySource: policy.source, policyVersion: policy.version });
    if (canEdit) await syncRiskEvents(wallet.id, snapshot.id, assessment.violations);
    return Response.json({ snapshot, assessment, canEdit });
  } catch (error) {
    return errorResponse(error);
  }
}
