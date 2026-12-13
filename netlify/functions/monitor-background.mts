import type { Config } from "@netlify/functions";
import { env } from "../../src/lib/runtime-env";
import { runMonitoringBatch } from "../../src/modules/monitoring/run";
import { isMonitoringAuthorized, monitoringInputSchema } from "../../src/modules/monitoring/security";

async function monitorBackground(request: Request) {
  if (!env.MONITORING_SECRET) return Response.json({ error: "Monitoring is not configured" }, { status: 503 });
  if (!isMonitoringAuthorized(request.headers.get("authorization"), env.MONITORING_SECRET)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  let input;
  try {
    input = monitoringInputSchema.parse(await request.json());
  } catch {
    return Response.json({ error: "Invalid monitoring request" }, { status: 400 });
  }
  const summary = await runMonitoringBatch(input);
  console.log(JSON.stringify({ level: "info", task: "monitoring", trigger: input.trigger, ...summary }));
  return Response.json(summary);
}

export default monitorBackground;

export const config: Config = {
  background: true
};
