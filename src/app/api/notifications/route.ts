import { z } from "zod";
import { errorResponse, AppError } from "@/lib/errors";
import { solanaAddressSchema } from "@/lib/validation";
import { getWallet } from "@/modules/treasury/repository";
import { requireWalletOwnership } from "@/modules/wallets/auth";
import { getWalletNotifications, markNotificationsRead } from "@/modules/notifications/service";
import { assertSameOriginJsonRequest } from "@/lib/request-security";

const readSchema = z.object({ walletAddress: solanaAddressSchema, notificationIds: z.array(z.string().uuid()).min(1).max(100) });

async function ownedWallet(address: string) {
  await requireWalletOwnership(address);
  const wallet = await getWallet(address);
  if (!wallet) throw new AppError("Wallet not found", 404, "not_found");
  return wallet;
}

export async function GET(request: Request) {
  try {
    const address = solanaAddressSchema.parse(new URL(request.url).searchParams.get("wallet"));
    const wallet = await ownedWallet(address);
    return Response.json({ notifications: await getWalletNotifications(wallet.id) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    assertSameOriginJsonRequest(request);
    const input = readSchema.parse(await request.json());
    const wallet = await ownedWallet(input.walletAddress);
    const updated = await markNotificationsRead(wallet.id, input.notificationIds);
    return Response.json({ read: updated.length });
  } catch (error) {
    return errorResponse(error);
  }
}
