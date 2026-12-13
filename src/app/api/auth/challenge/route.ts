import { errorResponse } from "@/lib/errors";
import { authChallengeSchema } from "@/lib/validation";
import { createAuthChallenge, getRequestOrigin } from "@/modules/wallets/auth";
import { rateLimitResponse } from "@/lib/rate-limit";
import { assertSameOriginJsonRequest } from "@/lib/request-security";

export async function POST(request: Request) {
  try {
    assertSameOriginJsonRequest(request);
    const limited = await rateLimitResponse("auth-challenge", request, 10, 10 * 60_000);
    if (limited) return limited;
    const { publicKey } = authChallengeSchema.parse(await request.json());
    return Response.json(await createAuthChallenge(publicKey, getRequestOrigin(request)));
  } catch (error) {
    return errorResponse(error);
  }
}
