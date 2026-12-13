import { ZodError } from "zod";

export class AppError extends Error {
  constructor(message: string, public readonly status = 400, public readonly code = "bad_request") {
    super(message);
    this.name = "AppError";
  }
}

export function errorResponse(error: unknown) {
  if (error instanceof ZodError) {
    return Response.json({ error: { code: "invalid_input", message: "Request validation failed", fields: error.flatten().fieldErrors } }, { status: 400 });
  }
  if (error instanceof SyntaxError) {
    return Response.json({ error: { code: "invalid_json", message: "Request body must be valid JSON" } }, { status: 400 });
  }
  const status = error instanceof AppError ? error.status : 500;
  const code = error instanceof AppError ? error.code : "internal_error";
  const message = error instanceof AppError ? error.message : "An unexpected server error occurred";
  if (status >= 500) console.error(JSON.stringify({ level: "error", message: error instanceof Error ? error.message : "Unexpected server error", code }));
  return Response.json({ error: { code, message } }, { status });
}
