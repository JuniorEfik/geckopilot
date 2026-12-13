interface WindowState { count: number; resetAt: number }
const globalRateLimits = globalThis as unknown as { windows?: Map<string, WindowState> };
const windows = globalRateLimits.windows ?? new Map<string, WindowState>();
globalRateLimits.windows = windows;

export function checkRateLimit(key: string, limit: number, windowMs: number): { allowed: boolean; retryAfter: number } {
  const now = Date.now();
  const current = windows.get(key);
  if (!current || current.resetAt <= now) {
    windows.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfter: 0 };
  }
  current.count += 1;
  return { allowed: current.count <= limit, retryAfter: Math.max(1, Math.ceil((current.resetAt - now) / 1000)) };
}

export function requestIdentity(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
}

export function rateLimitResponse(scope: string, request: Request, limit: number, windowMs: number): Response | null {
  const result = checkRateLimit(`${scope}:${requestIdentity(request)}`, limit, windowMs);
  if (result.allowed) return null;
  return Response.json({ error: { code: "rate_limited", message: "Too many requests. Try again shortly." } }, { status: 429, headers: { "Retry-After": String(result.retryAfter) } });
}
