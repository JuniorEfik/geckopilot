import { sql as drizzleSql } from "drizzle-orm";
import { db } from "@/db";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await db.execute(drizzleSql`select 1`);
    return Response.json({
      status: "ok",
      database: "connected",
      coingeckoPlan: env.COINGECKO_PLAN,
      aiConfigured: env.aiConfigured,
      timestamp: new Date().toISOString()
    });
  } catch {
    return Response.json({ status: "degraded", database: "unavailable", timestamp: new Date().toISOString() }, { status: 503 });
  }
}
