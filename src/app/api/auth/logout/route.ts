import { logout } from "@/modules/wallets/auth";
import { assertSameOriginRequest } from "@/lib/request-security";
import { errorResponse } from "@/lib/errors";

export async function POST(request: Request) {
  try {
    assertSameOriginRequest(request);
    await logout();
    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
