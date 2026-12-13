import { describe, expect, it } from "vitest";
import { aggregateTokenAccounts } from "@/modules/solana/token-accounts";
import { selectDiscoveredAssets } from "@/modules/treasury/asset-selection";
import { NATIVE_SOL_MINT, type DiscoveredAsset } from "@/modules/treasury/types";

const mint = "83astBRguLMdt2h5U1Tpdq5tjFoJ6noeGwaY3mDLVcri";
const account = (decimals: number, amount = "1") => ({ account: { data: { parsed: { info: { mint, tokenAmount: { amount, decimals } } } } } });

describe("Solana token-account isolation", () => {
  it("skips malformed and extreme-decimal accounts without dropping valid balances", () => {
    const result = aggregateTokenAccounts([account(19), account(6, "42"), { account: { data: new Uint8Array([1]) } }]);
    expect(result.aggregated.get(mint)).toEqual({ rawAmount: 42n, decimals: 6 });
    expect(result.skippedAccountCount).toBe(2);
  });

  it("keeps native and identified assets when limiting spam-heavy wallets", () => {
    const native = { mintAddress: NATIVE_SOL_MINT, rawAmount: "1", decimals: 9, isNative: true };
    const known = { mintAddress: mint, rawAmount: "1", decimals: 6, isNative: false };
    const spam: DiscoveredAsset[] = Array.from({ length: 300 }, (_, index) => ({ mintAddress: `spam-${index}`, rawAmount: "1", decimals: 6, isNative: false }));
    const selected = selectDiscoveredAssets([...spam, known, native], new Set([mint]));
    expect(selected).toHaveLength(250);
    expect(selected[0]).toEqual(native);
    expect(selected[1]).toEqual(known);
  });
});
