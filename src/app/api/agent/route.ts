import { z } from "zod";
import { errorResponse } from "@/lib/errors";
import { checkRateLimit, requestIdentity } from "@/lib/rate-limit";
import { solanaAddressSchema } from "@/lib/validation";
import { answerTreasuryQuestion } from "@/modules/agent/service";
import { getSessionUser } from "@/modules/wallets/auth";
import { assertJsonRequest } from "@/lib/request-security";

const questionSchema = z.object({ walletAddress: solanaAddressSchema, question: z.string().trim().min(3).max(1000) });

export async function POST(request: Request) {
  try {
    assertJsonRequest(request);
    const rate = await checkRateLimit(`agent:${requestIdentity(request)}`, 10, 10 * 60_000);
    if (!rate.allowed) return Response.json({ error: { code: "rate_limited", message: "Assistant rate limit reached" } }, { status: 429 });
    const input = questionSchema.parse(await request.json());
    const user = await getSessionUser();
    return Response.json(await answerTreasuryQuestion(input.walletAddress, input.question, user?.id));
  } catch (error) {
    return errorResponse(error);
  }
}
