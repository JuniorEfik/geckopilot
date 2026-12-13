import { env } from "@/lib/runtime-env";

export function appOrigin() {
  return new URL(env.APP_URL).origin;
}
