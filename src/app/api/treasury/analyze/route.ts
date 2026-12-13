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

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const rate = checkRateLimit(`analyze:${requestIdentity(request)}`, 12, 10 * 60_000);
    if (!rate.allowed) return Response.json({ error: { code: "rate_limited", message: "Too many analyses. Try again shortly." } }, { status: 429, headers: { "Retry-After": String(rate.retryAfter) } });
    const input = analyzeWalletSchema.parse(await request.json());
    const [snapshot, user] = await Promise.all([analyzeWallet(input.address, input.label), getSessionUser()]);
    const wallet = await getWallet(input.address);
    if (!wallet || !snapshot.id) throw new AppError("Snapshot persistence failed", 500);
    const canEdit = Boolean(user && wallet.ownerId === user.id);
    const policy = canEdit ? await getEffectivePolicy(wallet.id) : { config: DEFAULT_POLICY, source: "default" as const, version: null };
    const assessment = evaluateTreasuryRisk(snapshot, policy.config, { policySource: policy.source, policyVersion: policy.version });
    if (canEdit || !wallet.ownerId) await syncRiskEvents(wallet.id, snapshot.id, assessment.violations);
    return Response.json({ snapshot, assessment, canEdit });
  } catch (error) {
    return errorResponse(error);
  }
}
