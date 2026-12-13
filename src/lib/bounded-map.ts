export function boundMap<Key, Value>(map: Map<Key, Value>, isExpired: (value: Value) => boolean, maxEntries = 5000) {
  for (const [key, value] of map) if (isExpired(value)) map.delete(key);
  while (map.size > maxEntries) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
}
