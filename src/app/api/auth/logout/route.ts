import { logout } from "@/modules/wallets/auth";

export async function POST() {
  await logout();
  return Response.json({ ok: true });
}
