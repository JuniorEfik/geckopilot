import { describe, expect, it } from "vitest";
import { GET as getAsset } from "@/app/api/assets/[mint]/route";
import { GET as getInvestigation } from "@/app/api/investigations/[id]/route";
import { GET as getHealth } from "@/app/api/health/route";

describe("route parameter validation", () => {
  it("returns 404 instead of querying with malformed identifiers", async () => {
    const asset = await getAsset(new Request("http://localhost:3000/api/assets/not-a-mint?wallet=invalid", { headers: { "x-nf-client-connection-ip": "path-test" } }), { params: Promise.resolve({ mint: "not-a-mint" }) });
    expect(asset.status).toBe(404);
    const investigation = await getInvestigation(new Request("http://localhost:3000/api/investigations/not-a-uuid"), { params: Promise.resolve({ id: "not-a-uuid" }) });
    expect(investigation.status).toBe(404);
  });

  it("keeps integration configuration out of the public health response", async () => {
    const response = await getHealth();
    const body = await response.json();
    expect(body.status).toBe("ok");
    expect(body).not.toHaveProperty("coingeckoPlan");
    expect(body).not.toHaveProperty("aiConfigured");
    expect(body).not.toHaveProperty("database");
  });
});
