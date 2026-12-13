import { describe, expect, it } from "vitest";
import { buildAuthChallengeMessage, challengeMatchesAppOrigin, getRequestOrigin } from "@/modules/wallets/auth";

describe("Solana wallet sign-in message", () => {
  it("accepts only the configured application origin", () => {
    const direct = new Request("http://localhost:3000/api/auth/challenge", { headers: { host: "localhost:3000" } });
    expect(getRequestOrigin(direct)).toBe("http://localhost:3000");
    const forwarded = new Request("http://internal:3000/api/auth/challenge", { headers: { host: "internal:3000", "x-forwarded-host": "treasury.example.com", "x-forwarded-proto": "https" } });
    expect(() => getRequestOrigin(forwarded)).toThrow("Request origin is not allowed");
  });

  it("uses SIWS fields and preserves the requesting page origin", () => {
    const message = buildAuthChallengeMessage({
      publicKey: "83astBRguLMdt2h5U1Tpdq5tjFoJ6noeGwaY3mDLVcri",
      nonce: "0123456789abcdef0123456789abcdef",
      issuedAt: new Date("2026-12-12T06:00:00.000Z"),
      expiresAt: new Date("2026-12-12T06:05:00.000Z"),
      origin: "http://10.255.255.254:3000/treasury"
    });
    expect(message).toContain("10.255.255.254:3000 wants you to sign in with your Solana account:");
    expect(message).toContain("URI: http://10.255.255.254:3000\n");
    expect(message).toContain("Chain ID: solana:mainnet\n");
    expect(message).not.toContain("Chain: solana:mainnet");
    expect(message).toContain("Nonce: 0123456789abcdef0123456789abcdef\n");
    expect(message).not.toContain("localhost");
  });

  it("rejects non-web origins", () => {
    expect(() => buildAuthChallengeMessage({
      publicKey: "wallet",
      nonce: "0123456789abcdef",
      issuedAt: new Date(),
      expiresAt: new Date(),
      origin: "file:///tmp/wallet"
    })).toThrow("Invalid application origin");
  });

  it("validates the stored challenge domain and URI", () => {
    const message = buildAuthChallengeMessage({ publicKey: "wallet", nonce: "nonce", issuedAt: new Date(), expiresAt: new Date(), origin: "http://localhost:3000" });
    expect(challengeMatchesAppOrigin(message)).toBe(true);
    expect(challengeMatchesAppOrigin(message.replace("localhost:3000", "attacker.example"))).toBe(false);
  });
});
