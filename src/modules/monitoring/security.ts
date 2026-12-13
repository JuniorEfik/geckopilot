import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export const monitoringInputSchema = z.discriminatedUnion("trigger", [
  z.object({ trigger: z.literal("scheduled") }),
  z.object({ trigger: z.literal("manual"), walletId: z.uuid() })
]);

export function isMonitoringAuthorized(authorization: string | null, secret: string) {
  const actual = createHash("sha256").update(authorization ?? "").digest();
  const expected = createHash("sha256").update(`Bearer ${secret}`).digest();
  return timingSafeEqual(actual, expected);
}
