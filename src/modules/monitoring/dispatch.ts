import { env } from "@/lib/runtime-env";

export async function dispatchMonitoring(input: { trigger: "scheduled" } | { trigger: "manual"; walletId: string }) {
  if (!env.MONITORING_SECRET) throw new Error("MONITORING_SECRET is not configured");
  const response = await fetch(new URL("/.netlify/functions/monitor-background", env.APP_URL), {
    method: "POST",
    headers: { Authorization: `Bearer ${env.MONITORING_SECRET}`, "Content-Type": "application/json" },
    body: JSON.stringify(input),
    signal: AbortSignal.timeout(10_000)
  });
  if (!response.ok) throw new Error(`Unable to start monitoring background function (${response.status})`);
}
