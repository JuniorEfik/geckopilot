import { createHash } from "node:crypto";
import Redis from "ioredis";
import { env } from "@/lib/runtime-env";
import { boundMap } from "@/lib/bounded-map";

interface CacheEnvelope<T> {
  data: T;
  retrievedAt: string;
  staleAfter: string;
  expiresAt: string;
}

export interface ProviderResult<T> {
  data: T;
  provider: "coingecko";
  endpoint: string;
  retrievedAt: string;
  freshness: "fresh" | "stale";
  cache: "hit" | "miss" | "stale-fallback";
  warning?: string;
}

const globalCache = globalThis as unknown as {
  envelopes?: Map<string, CacheEnvelope<unknown>>;
  inFlight?: Map<string, Promise<CacheEnvelope<unknown>>>;
  redis?: Redis;
  redisDisabledUntil?: number;
};
const envelopes = globalCache.envelopes ?? new Map();
const inFlight = globalCache.inFlight ?? new Map();
globalCache.envelopes = envelopes;
globalCache.inFlight = inFlight;

function getRedis(): Redis | null {
  if (!env.REDIS_URL) return null;
  if (Date.now() < (globalCache.redisDisabledUntil ?? 0)) return null;
  if (!globalCache.redis) {
    globalCache.redis = new Redis(env.REDIS_URL, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      connectTimeout: 750,
      commandTimeout: 750,
      enableOfflineQueue: false
    });
    globalCache.redis.on("error", () => undefined);
  }
  return globalCache.redis;
}

async function readRedis<T>(key: string): Promise<CacheEnvelope<T> | null> {
  const redis = getRedis();
  if (!redis) return null;
  try {
    if (redis.status === "wait") await redis.connect();
    const value = await redis.get(key);
    return value ? JSON.parse(value) as CacheEnvelope<T> : null;
  } catch {
    globalCache.redisDisabledUntil = Date.now() + 30_000;
    return null;
  }
}

async function writeRedis<T>(key: string, envelope: CacheEnvelope<T>): Promise<void> {
  const redis = getRedis();
  if (!redis) return;
  try {
    if (redis.status === "wait") await redis.connect();
    const ttl = Math.max(1, Math.ceil((new Date(envelope.expiresAt).getTime() - Date.now()) / 1000));
    await redis.set(key, JSON.stringify(envelope), "EX", ttl);
  } catch {
    globalCache.redisDisabledUntil = Date.now() + 30_000;
  }
}

export async function coingeckoCached<T>(options: {
  endpoint: string;
  keyParts: unknown[];
  ttlSeconds: number;
  staleGraceSeconds: number;
  loader: () => Promise<T>;
}): Promise<ProviderResult<T>> {
  const digest = createHash("sha256").update(JSON.stringify(options.keyParts)).digest("hex");
  const key = `geckopilot:cg:${digest}`;
  const now = Date.now();
  let envelope = envelopes.get(key) as CacheEnvelope<T> | undefined;
  if (!envelope) envelope = await readRedis<T>(key) ?? undefined;
  if (envelope && new Date(envelope.expiresAt).getTime() <= now) {
    envelopes.delete(key);
    envelope = undefined;
  }
  if (envelope && new Date(envelope.staleAfter).getTime() > now) {
    return { data: envelope.data, provider: "coingecko", endpoint: options.endpoint, retrievedAt: envelope.retrievedAt, freshness: "fresh", cache: "hit" };
  }

  const pending = inFlight.get(key) as Promise<CacheEnvelope<T>> | undefined;
  if (pending) {
    const result = await pending;
    return { data: result.data, provider: "coingecko", endpoint: options.endpoint, retrievedAt: result.retrievedAt, freshness: "fresh", cache: "hit" };
  }

  const request = (async () => {
    const data = await options.loader();
    const retrievedAt = new Date();
    const next: CacheEnvelope<T> = {
      data,
      retrievedAt: retrievedAt.toISOString(),
      staleAfter: new Date(retrievedAt.getTime() + options.ttlSeconds * 1000).toISOString(),
      expiresAt: new Date(retrievedAt.getTime() + (options.ttlSeconds + options.staleGraceSeconds) * 1000).toISOString()
    };
    envelopes.set(key, next as CacheEnvelope<unknown>);
    if (envelopes.size >= 5000) boundMap(envelopes, (value) => new Date(value.expiresAt).getTime() <= Date.now());
    await writeRedis(key, next);
    return next;
  })();
  inFlight.set(key, request as Promise<CacheEnvelope<unknown>>);

  try {
    const result = await request;
    return { data: result.data, provider: "coingecko", endpoint: options.endpoint, retrievedAt: result.retrievedAt, freshness: "fresh", cache: "miss" };
  } catch (error) {
    if (envelope && new Date(envelope.expiresAt).getTime() > now) {
      return {
        data: envelope.data,
        provider: "coingecko",
        endpoint: options.endpoint,
        retrievedAt: envelope.retrievedAt,
        freshness: "stale",
        cache: "stale-fallback",
        warning: error instanceof Error ? error.message : "Live provider request failed"
      };
    }
    throw error;
  } finally {
    inFlight.delete(key);
  }
}
