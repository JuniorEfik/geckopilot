import { getSessionUser } from "@/modules/wallets/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  return Response.json({ user: user ? { id: user.id, walletAddress: user.walletAddress } : null });
}
