import { appOrigin } from "@/lib/app-origin";
import { AppError } from "@/lib/errors";

export function assertSameOriginRequest(request: Request) {
  if (request.headers.get("origin") !== appOrigin()) throw new AppError("Request origin is not allowed", 403, "invalid_origin");
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin") throw new AppError("Cross-site requests are not allowed", 403, "invalid_origin");
}

export function assertJsonRequest(request: Request) {
  const contentType = request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase();
  if (contentType !== "application/json") throw new AppError("Content-Type must be application/json", 415, "unsupported_media_type");
}

export function assertSameOriginJsonRequest(request: Request) {
  assertJsonRequest(request);
  assertSameOriginRequest(request);
}
