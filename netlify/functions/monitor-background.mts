import type { Config } from "@netlify/functions";
import { z } from "zod";
import { env } from "../../src/lib/runtime-env";
import { runMonitoringBatch } from "../../src/modules/monitoring/run";

const inputSchema = z.object({ trigger: z.enum(["manual", "scheduled"]), walletId: z.uuid().optional() });

async function monitorBackground(request: Request) {
  if (!env.MONITORING_SECRET) return Response.json({ error: "Monitoring is not configured" }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${env.MONITORING_SECRET}`) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const input = inputSchema.parse(await request.json());
  const summary = await runMonitoringBatch(input);
  console.log(JSON.stringify({ level: "info", task: "monitoring", trigger: input.trigger, ...summary }));
  return Response.json(summary);
}

export default monitorBackground;

export const config: Config = {
  background: true
};
