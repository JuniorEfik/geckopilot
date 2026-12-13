import { errorResponse } from "@/lib/errors";
import { solanaAddressSchema } from "@/lib/validation";
import { getAssetIntelligence } from "@/modules/assets/service";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ mint: string }> }) {
  try {
    const { mint } = await context.params;
    const address = solanaAddressSchema.parse(new URL(request.url).searchParams.get("wallet"));
    return Response.json(await getAssetIntelligence(mint, address));
  } catch (error) {
    return errorResponse(error);
  }
}
