import { AppError, errorResponse } from "@/lib/errors";
import { solanaAddressSchema } from "@/lib/validation";
import { getAssetIntelligence } from "@/modules/assets/service";
import { checkRateLimit, requestIdentity } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ mint: string }> }) {
  try {
    const rate = await checkRateLimit(`asset:${requestIdentity(request)}`, 30, 10 * 60_000);
    if (!rate.allowed) return Response.json({ error: { code: "rate_limited", message: "Asset intelligence rate limit reached" } }, { status: 429, headers: { "Retry-After": String(rate.retryAfter) } });
    const { mint } = await context.params;
    const parsedMint = solanaAddressSchema.safeParse(mint);
    const address = solanaAddressSchema.safeParse(new URL(request.url).searchParams.get("wallet"));
    if (!parsedMint.success || !address.success) throw new AppError("Asset not found", 404, "not_found");
    return Response.json(await getAssetIntelligence(parsedMint.data, address.data));
  } catch (error) {
    return errorResponse(error);
  }
}
