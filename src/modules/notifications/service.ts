import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { db, schema } from "@/db";

export async function getWalletNotifications(walletId: string) {
  return db.select().from(schema.notifications).where(eq(schema.notifications.walletId, walletId)).orderBy(desc(schema.notifications.createdAt)).limit(50);
}

export async function markNotificationsRead(walletId: string, notificationIds: string[]) {
  return db.update(schema.notifications).set({ readAt: new Date() }).where(and(eq(schema.notifications.walletId, walletId), inArray(schema.notifications.id, notificationIds), isNull(schema.notifications.readAt))).returning({ id: schema.notifications.id });
}
