import { errorResponse } from "@/lib/errors";
import { authVerifySchema } from "@/lib/validation";
import { verifyAuthChallenge } from "@/modules/wallets/auth";
import { rateLimitResponse } from "@/lib/rate-limit";
import { assertSameOriginJsonRequest } from "@/lib/request-security";

export async function POST(request: Request) {
  try {
    assertSameOriginJsonRequest(request);
    const limited = await rateLimitResponse("auth-verify", request, 10, 10 * 60_000);
    if (limited) return limited;
    const input = authVerifySchema.parse(await request.json());
    return Response.json(await verifyAuthChallenge(input.publicKey, input.signature));
  } catch (error) {
    return errorResponse(error);
  }
}
