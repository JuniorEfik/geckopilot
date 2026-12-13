import { describe, expect, it } from "vitest";
import { z } from "zod";
import { AppError, errorResponse } from "@/lib/errors";
import { rateLimitResponse } from "@/lib/rate-limit";

describe("API error boundaries", () => {
  it("returns structured 400 responses for invalid fields and JSON", async () => {
    const parsed = z.string().safeParse(42);
    if (parsed.success) throw new Error("Expected validation to fail");
    const invalidFields = errorResponse(parsed.error);
    expect(invalidFields.status).toBe(400);
    expect((await invalidFields.json()).error.code).toBe("invalid_input");
    const invalidJson = errorResponse(new SyntaxError("Unexpected token"));
    expect(invalidJson.status).toBe(400);
    expect((await invalidJson.json()).error.code).toBe("invalid_json");
  });

  it("preserves safe application errors and hides unexpected internals", async () => {
    expect(errorResponse(new AppError("Wallet not found", 404, "not_found")).status).toBe(404);
    const response = errorResponse(new Error("secret provider detail"));
    expect(response.status).toBe(500);
    expect((await response.json()).error.message).not.toContain("secret");
  });

  it("sets retry information when a request limit is reached", async () => {
    const request = new Request("http://localhost/api/test", { headers: { "x-nf-client-connection-ip": "test-rate-limit" } });
    expect(await rateLimitResponse("test", request, 1, 60_000)).toBeNull();
    const response = await rateLimitResponse("test", request, 1, 60_000);
    expect(response?.status).toBe(429);
    expect(Number(response?.headers.get("Retry-After"))).toBeGreaterThan(0);
  });
});
