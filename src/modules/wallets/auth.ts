import { createHash, randomBytes, verify as verifySignature } from "node:crypto";
import { and, desc, eq, gt, isNull, lt } from "drizzle-orm";
import bs58 from "bs58";
import { cookies } from "next/headers";
import { PublicKey } from "@solana/web3.js";
import { db, schema } from "@/db";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { ensureWallet } from "@/modules/treasury/repository";
import { appOrigin } from "@/lib/app-origin";

const COOKIE_NAME = "gp_session";
const SESSION_DAYS = 30;

export function getRequestOrigin(request: Request): string {
  const url = new URL(request.url);
  const host = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() || request.headers.get("host") || url.host;
  const protocol = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || url.protocol.slice(0, -1);
  try {
    const origin = new URL(`${protocol}://${host}`).origin;
    if (origin !== appOrigin()) throw new AppError("Request origin is not allowed", 400, "invalid_origin");
    return origin;
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("Invalid application origin", 400, "invalid_origin");
  }
}

export function challengeMatchesAppOrigin(message: string) {
  const url = new URL(appOrigin());
  const lines = message.split("\n");
  return lines[0] === `${url.host} wants you to sign in with your Solana account:` && lines.includes(`URI: ${url.origin}`);
}

async function pruneExpiredAuthRecords() {
  const now = new Date();
  await Promise.all([
    db.delete(schema.authChallenges).where(lt(schema.authChallenges.expiresAt, now)),
    db.delete(schema.sessions).where(lt(schema.sessions.expiresAt, now))
  ]);
}

function hashToken(token: string): string {
  return createHash("sha256").update(`${env.SESSION_SECRET}:${token}`).digest("hex");
}

export function buildAuthChallengeMessage(input: { publicKey: string; nonce: string; issuedAt: Date; expiresAt: Date; origin: string }): string {
  const url = new URL(input.origin);
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new AppError("Invalid application origin", 400, "invalid_origin");
  const origin = url.origin;
  return [
    `${url.host} wants you to sign in with your Solana account:`,
    input.publicKey,
    "",
    "Sign in to GeckoPilot. This message proves wallet ownership and does not authorize a blockchain transaction or fund movement.",
    "",
    `URI: ${origin}`,
    "Version: 1",
    "Chain ID: solana:mainnet",
    `Nonce: ${input.nonce}`,
    `Issued At: ${input.issuedAt.toISOString()}`,
    `Expiration Time: ${input.expiresAt.toISOString()}`
  ].join("\n");
}

export async function createAuthChallenge(publicKey: string, requestOrigin = env.APP_URL) {
  if (new URL(requestOrigin).origin !== appOrigin()) throw new AppError("Request origin is not allowed", 400, "invalid_origin");
  await pruneExpiredAuthRecords();
  const nonce = randomBytes(24).toString("hex");
  const issuedAt = new Date();
  const expiresAt = new Date(issuedAt.getTime() + 5 * 60_000);
  const message = buildAuthChallengeMessage({ publicKey, nonce, issuedAt, expiresAt, origin: requestOrigin });
  await db.update(schema.authChallenges).set({ consumedAt: issuedAt }).where(and(eq(schema.authChallenges.publicKey, publicKey), isNull(schema.authChallenges.consumedAt)));
  await db.insert(schema.authChallenges).values({ publicKey, nonce, message, expiresAt });
  return { message, nonce, expiresAt: expiresAt.toISOString() };
}

function verifyEd25519(publicKey: string, message: string, signature: string): boolean {
  try {
    const keyBytes = new PublicKey(publicKey).toBytes();
    const derPrefix = Buffer.from("302a300506032b6570032100", "hex");
    const key = { key: Buffer.concat([derPrefix, Buffer.from(keyBytes)]), format: "der", type: "spki" } as const;
    return verifySignature(null, Buffer.from(message), key, bs58.decode(signature));
  } catch {
    return false;
  }
}

export async function verifyAuthChallenge(publicKey: string, signature: string) {
  await pruneExpiredAuthRecords();
  const [challenge] = await db.select().from(schema.authChallenges)
    .where(and(eq(schema.authChallenges.publicKey, publicKey), isNull(schema.authChallenges.consumedAt), gt(schema.authChallenges.expiresAt, new Date())))
    .orderBy(desc(schema.authChallenges.createdAt)).limit(1);
  if (!challenge) throw new AppError("No active sign-in challenge. Request a new one.", 401, "challenge_expired");
  if (!challengeMatchesAppOrigin(challenge.message)) throw new AppError("Sign-in challenge origin is invalid", 401, "invalid_origin");
  if (!verifyEd25519(publicKey, challenge.message, signature)) throw new AppError("Invalid wallet signature", 401, "invalid_signature");
  const [consumed] = await db.update(schema.authChallenges).set({ consumedAt: new Date() }).where(and(eq(schema.authChallenges.id, challenge.id), isNull(schema.authChallenges.consumedAt))).returning();
  if (!consumed) throw new AppError("Challenge already used", 401, "challenge_used");

  let [user] = await db.select().from(schema.users).where(eq(schema.users.walletAddress, publicKey)).limit(1);
  if (!user) [user] = await db.insert(schema.users).values({ walletAddress: publicKey }).onConflictDoNothing().returning();
  if (!user) [user] = await db.select().from(schema.users).where(eq(schema.users.walletAddress, publicKey)).limit(1);
  if (!user) throw new AppError("Unable to initialize wallet account", 500);
  const wallet = await ensureWallet(publicKey);
  if (wallet?.ownerId && wallet.ownerId !== user.id) throw new AppError("Wallet is owned by another account", 409, "wallet_conflict");
  await db.update(schema.wallets).set({ ownerId: user.id, updatedAt: new Date() }).where(eq(schema.wallets.publicKey, publicKey));

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.insert(schema.sessions).values({ userId: user.id, tokenHash: hashToken(token), expiresAt });
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, { httpOnly: true, secure: env.NODE_ENV === "production", sameSite: "lax", path: "/", expires: expiresAt });
  return { user: { id: user.id, walletAddress: user.walletAddress }, expiresAt: expiresAt.toISOString() };
}

export async function getSessionUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const [result] = await db.select({ user: schema.users, session: schema.sessions }).from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(and(eq(schema.sessions.tokenHash, hashToken(token)), gt(schema.sessions.expiresAt, new Date()))).limit(1);
  return result?.user ?? null;
}

export async function requireUser() {
  const user = await getSessionUser();
  if (!user) throw new AppError("Connect and sign in with the treasury wallet to continue", 401, "authentication_required");
  return user;
}

export async function requireWalletOwnership(address: string) {
  const user = await requireUser();
  if (user.walletAddress !== address) throw new AppError("The authenticated wallet does not match this treasury", 403, "wallet_forbidden");
  return user;
}

export async function logout() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (token) await db.delete(schema.sessions).where(eq(schema.sessions.tokenHash, hashToken(token)));
  cookieStore.delete(COOKIE_NAME);
}
