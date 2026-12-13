import Redis from "ioredis";
import { boundMap } from "@/lib/bounded-map";
import { env } from "@/lib/runtime-env";

interface WindowState { count: number; resetAt: number }
const globalRateLimits = globalThis as unknown as { windows?: Map<string, WindowState>; redis?: Redis; redisDisabledUntil?: number };
const windows = globalRateLimits.windows ?? new Map<string, WindowState>();
globalRateLimits.windows = windows;

const rateLimitScript = `
local count = redis.call('INCR', KEYS[1])
local ttl = redis.call('PTTL', KEYS[1])
if count == 1 or ttl < 0 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
  ttl = ARGV[1]
end
return {count, ttl}
`;

function getRedis() {
  if (!env.REDIS_URL || Date.now() < (globalRateLimits.redisDisabledUntil ?? 0)) return null;
  if (!globalRateLimits.redis) {
    globalRateLimits.redis = new Redis(env.REDIS_URL, { lazyConnect: true, maxRetriesPerRequest: 1, connectTimeout: 750, commandTimeout: 750, enableOfflineQueue: false });
    globalRateLimits.redis.on("error", () => undefined);
  }
  return globalRateLimits.redis;
}

function checkMemoryRateLimit(key: string, limit: number, windowMs: number): { allowed: boolean; retryAfter: number } {
  const now = Date.now();
  const current = windows.get(key);
  if (!current || current.resetAt <= now) {
    windows.set(key, { count: 1, resetAt: now + windowMs });
    if (windows.size >= 5000) boundMap(windows, (value) => value.resetAt <= now);
    return { allowed: true, retryAfter: 0 };
  }
  current.count += 1;
  return { allowed: current.count <= limit, retryAfter: Math.max(1, Math.ceil((current.resetAt - now) / 1000)) };
}

export async function checkRateLimit(key: string, limit: number, windowMs: number): Promise<{ allowed: boolean; retryAfter: number }> {
  const redis = getRedis();
  if (redis) {
    try {
      if (redis.status === "wait") await redis.connect();
      const result = await redis.eval(rateLimitScript, 1, `geckopilot:rate:${key}`, windowMs) as [number, number];
      const [count, ttl] = result;
      return { allowed: count <= limit, retryAfter: count <= limit ? 0 : Math.max(1, Math.ceil(ttl / 1000)) };
    } catch {
      globalRateLimits.redisDisabledUntil = Date.now() + 30_000;
    }
  }
  return checkMemoryRateLimit(key, limit, windowMs);
}

export function requestIdentity(request: Request): string {
  const netlifyIp = request.headers.get("x-nf-client-connection-ip")?.trim();
  if (netlifyIp) return netlifyIp;
  if (env.TRUSTED_PROXY_DEPTH > 0) {
    const forwarded = request.headers.get("x-forwarded-for")?.split(",").map((value) => value.trim()).filter(Boolean) ?? [];
    const index = forwarded.length - env.TRUSTED_PROXY_DEPTH;
    if (index >= 0) return forwarded[index];
  }
  return "unknown";
}

export async function rateLimitResponse(scope: string, request: Request, limit: number, windowMs: number): Promise<Response | null> {
  const result = await checkRateLimit(`${scope}:${requestIdentity(request)}`, limit, windowMs);
  if (result.allowed) return null;
  return Response.json({ error: { code: "rate_limited", message: "Too many requests. Try again shortly." } }, { status: 429, headers: { "Retry-After": String(result.retryAfter) } });
}
