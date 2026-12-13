import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { errorResponse, AppError } from "@/lib/errors";
import { checkRateLimit, requestIdentity } from "@/lib/rate-limit";
import { investigateSchema, solanaAddressSchema } from "@/lib/validation";
import { getEffectivePolicy } from "@/modules/policies/service";
import { DEFAULT_POLICY } from "@/modules/policies/types";
import { evaluateTreasuryRisk } from "@/modules/risk/engine";
import { eventDedupKey, getWalletEvents, syncRiskEvents } from "@/modules/risk/events";
import { runInvestigation, getWalletInvestigations } from "@/modules/investigations/service";
import { getLatestSnapshot, getWallet } from "@/modules/treasury/repository";
import { getSessionUser } from "@/modules/wallets/auth";
import { assertSameOriginJsonRequest } from "@/lib/request-security";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertSameOriginJsonRequest(request);
    const rate = await checkRateLimit(`investigate:${requestIdentity(request)}`, 6, 10 * 60_000);
    if (!rate.allowed) return Response.json({ error: { code: "rate_limited", message: "Investigation rate limit reached" } }, { status: 429 });
    const input = investigateSchema.parse(await request.json());
    const user = await getSessionUser();
    const wallet = await getWallet(input.walletAddress);
    if (!wallet) throw new AppError("Analyze this treasury first", 404, "not_found");
    const canEdit = user?.id === wallet.ownerId;
    let event;
    if (input.eventId) {
      event = await db.query.riskEvents.findFirst({ where: and(eq(schema.riskEvents.id, input.eventId), eq(schema.riskEvents.walletId, wallet.id)) });
      if (!event) throw new AppError("Risk event not found", 404, "not_found");
      if (event.measurements.policySource === "configured" && !canEdit) throw new AppError("Sign in with the treasury wallet", 403, "wallet_forbidden");
    } else {
      const snapshot = await getLatestSnapshot(input.walletAddress);
      if (!snapshot?.id) throw new AppError("No snapshot available", 404, "not_found");
      const policy = canEdit ? await getEffectivePolicy(wallet.id) : { config: DEFAULT_POLICY, source: "default" as const, version: null };
      const assessment = evaluateTreasuryRisk(snapshot, policy.config, { policySource: policy.source, policyVersion: policy.version });
      const violation = assessment.violations.find((item) => item.ruleKey === input.ruleKey && (!input.subjectKey || item.subjectKey === input.subjectKey));
      if (!violation) throw new AppError("The current snapshot no longer violates this rule", 409, "stale_violation");
      const events = await syncRiskEvents(wallet.id, snapshot.id, [violation], { recoverMissing: false, notify: canEdit });
      event = events[0] ?? await db.query.riskEvents.findFirst({ where: and(eq(schema.riskEvents.dedupKey, eventDedupKey(wallet.id, violation)), eq(schema.riskEvents.status, "open")) });
    }
    if (!event) throw new AppError("Unable to create investigation", 500);
    const investigation = await runInvestigation(event.id, { notify: canEdit });
    return Response.json({ investigation });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function GET(request: Request) {
  try {
    const address = solanaAddressSchema.parse(new URL(request.url).searchParams.get("wallet"));
    const wallet = await getWallet(address);
    if (!wallet) return Response.json({ investigations: [] });
    const user = await getSessionUser();
    const canEdit = user?.id === wallet.ownerId;
    const [investigations, events] = await Promise.all([getWalletInvestigations(wallet.id), getWalletEvents(wallet.id)]);
    const publicEventIds = new Set(events.filter((event) => event.measurements.policySource === "default").map((event) => event.id));
    return Response.json({ investigations: canEdit ? investigations : investigations.filter((item) => publicEventIds.has(item.eventId)) });
  } catch (error) {
    return errorResponse(error);
  }
}
