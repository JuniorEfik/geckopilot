import { describe, expect, it } from "vitest";
import { boundMap } from "@/lib/bounded-map";
import { requestIdentity } from "@/lib/rate-limit";
import { assertSameOriginJsonRequest } from "@/lib/request-security";

describe("request security", () => {
  it("accepts same-origin JSON and rejects cross-site or simple requests", () => {
    const valid = new Request("http://localhost:3000/api/test", { method: "POST", headers: { Origin: "http://localhost:3000", "Content-Type": "application/json" } });
    expect(() => assertSameOriginJsonRequest(valid)).not.toThrow();
    const crossSite = new Request("http://localhost:3000/api/test", { method: "POST", headers: { Origin: "https://attacker.example", "Content-Type": "application/json" } });
    expect(() => assertSameOriginJsonRequest(crossSite)).toThrow("Request origin is not allowed");
    const simple = new Request("http://localhost:3000/api/test", { method: "POST", headers: { Origin: "http://localhost:3000", "Content-Type": "text/plain" } });
    expect(() => assertSameOriginJsonRequest(simple)).toThrow("Content-Type must be application/json");
  });

  it("uses the platform IP and ignores spoofed forwarding headers by default", () => {
    const request = new Request("http://localhost:3000", { headers: { "x-nf-client-connection-ip": "203.0.113.10", "x-forwarded-for": "192.0.2.1" } });
    expect(requestIdentity(request)).toBe("203.0.113.10");
    expect(requestIdentity(new Request("http://localhost:3000", { headers: { "x-forwarded-for": "192.0.2.1" } }))).toBe("unknown");
  });

  it("evicts expired and excess map entries", () => {
    const map = new Map([["expired", 0], ["oldest", 10], ["newest", 20]]);
    boundMap(map, (value) => value === 0, 2);
    expect([...map.keys()]).toEqual(["oldest", "newest"]);
    map.set("extra", 30);
    boundMap(map, () => false, 2);
    expect([...map.keys()]).toEqual(["newest", "extra"]);
  });
});
