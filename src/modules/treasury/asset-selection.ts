import type { DiscoveredAsset } from "./types";

export function selectDiscoveredAssets(assets: DiscoveredAsset[], identifiedMints: Set<string>, limit = 250) {
  return assets
    .map((asset, index) => ({ asset, index }))
    .sort((left, right) => {
      const leftPriority = left.asset.isNative ? 0 : identifiedMints.has(left.asset.mintAddress) ? 1 : 2;
      const rightPriority = right.asset.isNative ? 0 : identifiedMints.has(right.asset.mintAddress) ? 1 : 2;
      return leftPriority - rightPriority || left.index - right.index;
    })
    .slice(0, limit)
    .map(({ asset }) => asset);
}
