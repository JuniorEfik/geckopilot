import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { errorResponse, AppError } from "@/lib/errors";
import { solanaAddressSchema } from "@/lib/validation";
import { getWallet } from "@/modules/treasury/repository";
import { getSessionUser, requireWalletOwnership } from "@/modules/wallets/auth";
import { assertSameOriginJsonRequest } from "@/lib/request-security";

const approvalSchema = z.object({ proposalId: z.string().uuid(), status: z.enum(["approved", "rejected", "draft"]), note: z.string().max(500).optional() });

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const address = solanaAddressSchema.parse(new URL(request.url).searchParams.get("wallet"));
    const wallet = await getWallet(address);
    if (!wallet) return Response.json({ proposals: [] });
    const user = await getSessionUser();
    const proposals = await db.select().from(schema.actionProposals).where(eq(schema.actionProposals.walletId, wallet.id)).orderBy(desc(schema.actionProposals.createdAt)).limit(50);
    return Response.json({ proposals: user?.id === wallet.ownerId ? proposals : proposals.filter((proposal) => proposal.proposalData.policySource === "default") });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    assertSameOriginJsonRequest(request);
    const input = approvalSchema.parse(await request.json());
    const user = await requireUserForProposal(input.proposalId);
    const [updated] = await db.update(schema.actionProposals).set({ approvalStatus: input.status, updatedAt: new Date() }).where(eq(schema.actionProposals.id, input.proposalId)).returning();
    await db.insert(schema.proposalApprovals).values({ proposalId: input.proposalId, actorId: user.id, status: input.status, note: input.note ?? null });
    return Response.json({ proposal: updated, execution: "not_requested", message: "Approval records intent only. GeckoPilot has not prepared, signed, or submitted a transaction." });
  } catch (error) {
    return errorResponse(error);
  }
}

async function requireUserForProposal(proposalId: string) {
  const proposal = await db.query.actionProposals.findFirst({ where: eq(schema.actionProposals.id, proposalId) });
  if (!proposal) throw new AppError("Proposal not found", 404, "not_found");
  const wallet = await db.query.wallets.findFirst({ where: eq(schema.wallets.id, proposal.walletId) });
  if (!wallet) throw new AppError("Wallet not found", 404, "not_found");
  return requireWalletOwnership(wallet.publicKey);
}
