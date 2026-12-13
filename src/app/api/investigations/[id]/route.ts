import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { errorResponse, AppError } from "@/lib/errors";
import { getInvestigation } from "@/modules/investigations/service";
import { getSessionUser } from "@/modules/wallets/auth";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    if (!z.uuid().safeParse(id).success) throw new AppError("Investigation not found", 404, "not_found");
    const investigation = await getInvestigation(id);
    if (!investigation) throw new AppError("Investigation not found", 404, "not_found");
    const event = await db.query.riskEvents.findFirst({ where: eq(schema.riskEvents.id, investigation.eventId) });
    const user = await getSessionUser();
    if (event?.measurements.policySource === "configured") {
      const wallet = await db.query.wallets.findFirst({ where: eq(schema.wallets.id, event.walletId) });
      if (!user || wallet?.ownerId !== user.id) throw new AppError("Not authorized", 403, "wallet_forbidden");
    }
    return Response.json({ investigation });
  } catch (error) {
    return errorResponse(error);
  }
}
