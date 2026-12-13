import type { Config } from "@netlify/functions";
import { dispatchMonitoring } from "../../src/modules/monitoring/dispatch";

async function monitorScheduled() {
  await dispatchMonitoring({ trigger: "scheduled" });
}

export default monitorScheduled;

export const config: Config = {
  schedule: "*/15 * * * *"
};
