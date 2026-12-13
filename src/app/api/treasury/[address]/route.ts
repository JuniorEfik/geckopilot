import { errorResponse } from "@/lib/errors";
import { solanaAddressSchema } from "@/lib/validation";
import { getTreasuryDashboard } from "@/modules/treasury/dashboard";
import { getSessionUser } from "@/modules/wallets/auth";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ address: string }> }) {
  try {
    const { address } = await context.params;
    const validated = solanaAddressSchema.parse(address);
    const user = await getSessionUser();
    const dashboard = await getTreasuryDashboard(validated, user?.id);
    if (!dashboard) return Response.json({ error: { code: "not_found", message: "No treasury snapshot exists for this wallet" } }, { status: 404 });
    return Response.json(dashboard);
  } catch (error) {
    return errorResponse(error);
  }
}
