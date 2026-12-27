import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import {
  AUTH_NONCE_TTL_MS,
  CSRF_COOKIE,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
} from "@/lib/shared/constants";
import { buildAuthMessage } from "@/lib/shared/messages";
import { dbOne, dbRun, nowIso } from "@/lib/server/db";
import { DomainError } from "@/lib/server/errors";
import {
  isValidDirectAddress,
  normalizeDirectAddress,
  normalizePubkey,
  normalizeSignature,
  recoverSigner,
} from "@/lib/server/signing";
import { ensureAccount } from "@/lib/server/accounts";
import type { AccountPublic } from "@/lib/shared/types";

const DEV_AUTH_SECRET = "frani-mint-development-session-secret-change-me";

let cachedSecret: string | null = null;

function authSecret(): string {
  if (cachedSecret) return cachedSecret;
  const configured = process.env.AUTH_SECRET;
  if (!configured) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_SECRET is not configured.");
    }
    cachedSecret = DEV_AUTH_SECRET;
    return cachedSecret;
  }
  cachedSecret = configured;
  return cachedSecret;
}

export function resetAuthCacheForTests(): void {
  cachedSecret = null;
}

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

function hmac(value: string): string {
  return crypto.createHmac("sha256", authSecret()).update(value).digest("base64url");
}

export function createSessionToken(chainPubkey: string): string {
  const now = Math.floor(Date.now() / 1000);
  const payload = b64url(
    JSON.stringify({ sub: chainPubkey.toLowerCase(), iat: now, exp: now + SESSION_TTL_SECONDS })
  );
  return `${payload}.${hmac(payload)}`;
}

export function verifySessionToken(token: string | null | undefined): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, signature] = parts;
  const expected = hmac(payload);
  const left = Buffer.from(signature);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      sub?: string;
      exp?: number;
    };
    if (!decoded.sub || typeof decoded.exp !== "number") return null;
    if (decoded.exp < Math.floor(Date.now() / 1000)) return null;
    return decoded.sub.toLowerCase();
  } catch {
    return null;
  }
}

export function createCsrfToken(): string {
  return crypto.randomBytes(24).toString("base64url");
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}

export function csrfCookieOptions() {
  return {
    httpOnly: false,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}

export function attachSessionCookies(response: NextResponse, chainPubkey: string): string {
  const csrf = createCsrfToken();
  response.cookies.set(SESSION_COOKIE, createSessionToken(chainPubkey), sessionCookieOptions());
  response.cookies.set(CSRF_COOKIE, csrf, csrfCookieOptions());
  return csrf;
}

export function clearSessionCookies(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions(), maxAge: 0 });
  response.cookies.set(CSRF_COOKIE, "", { ...csrfCookieOptions(), maxAge: 0 });
}

function extractNonce(message: string): string | null {
  const match = message.match(/^Nonce: ([0-9a-f]{32,64})$/m);
  return match ? match[1] : null;
}

export async function createAuthChallenge(input: {
  chainPubkey: string;
  directAddress: string;
  origin: string;
}) {
  const chainPubkey = normalizePubkey(input.chainPubkey);
  const directAddress = normalizeDirectAddress(input.directAddress);
  if (!/^(02|03)[0-9a-f]{64}$/.test(chainPubkey)) {
    throw new DomainError(400, "The wallet supplied an invalid chain public key.", "INVALID_PUBKEY");
  }
  if (!isValidDirectAddress(directAddress)) {
    throw new DomainError(400, "The wallet supplied an invalid Unicity address.", "INVALID_ADDRESS");
  }
  const nonce = crypto.randomBytes(24).toString("hex");
  const issuedAt = nowIso();
  const expiresAt = new Date(Date.now() + AUTH_NONCE_TTL_MS).toISOString();
  const origin = input.origin.replace(/\/$/, "") || "https://frani-mint.vercel.app";
  const message = buildAuthMessage({ address: directAddress, chainPubkey, nonce, issuedAt, expiresAt, origin });

  await dbRun(`DELETE FROM fm_auth_nonces WHERE expires_at < ?`, [nowIso()]);
  await dbRun(
    `INSERT INTO fm_auth_nonces (nonce, chain_pubkey, direct_address, message, expires_at, consumed_at, created_at)
     VALUES (?, ?, ?, ?, ?, NULL, ?)`,
    [nonce, chainPubkey, directAddress, message, expiresAt, issuedAt]
  );
  return { nonce, message, issuedAt, expiresAt };
}

export async function verifyAuthChallenge(input: {
  message: string;
  signature: string;
  chainPubkey: string;
  directAddress: string;
  nametag?: string | null;
}): Promise<{ account: AccountPublic; csrfToken: string }> {
  const chainPubkey = normalizePubkey(input.chainPubkey);
  const directAddress = normalizeDirectAddress(input.directAddress);
  if (!isValidDirectAddress(directAddress)) {
    throw new DomainError(400, "The wallet supplied an invalid Unicity address.", "INVALID_ADDRESS");
  }
  const nonce = extractNonce(input.message);
  if (!nonce) throw new DomainError(400, "The sign-in message is missing its nonce.", "INVALID_NONCE");
  const record = await dbOne<Record<string, unknown>>(
    `SELECT * FROM fm_auth_nonces WHERE nonce = ?`,
    [nonce]
  );
  if (!record) throw new DomainError(401, "This sign-in request is no longer valid. Request a new challenge.", "CHALLENGE_NOT_FOUND");
  if (String(record.consumed_at ?? "") !== "") {
    throw new DomainError(401, "This sign-in request has already been used. Request a new challenge.", "CHALLENGE_USED");
  }
  if (String(record.expires_at) < nowIso()) {
    throw new DomainError(401, "This sign-in request expired. Request a new challenge.", "CHALLENGE_EXPIRED");
  }
  if (String(record.chain_pubkey).toLowerCase() !== chainPubkey) {
    throw new DomainError(401, "The sign-in request belongs to a different wallet.", "CHALLENGE_MISMATCH");
  }
  if (String(record.direct_address).toLowerCase() !== directAddress.toLowerCase()) {
    throw new DomainError(401, "The sign-in request belongs to a different address.", "CHALLENGE_MISMATCH");
  }
  if (String(record.message) !== input.message) {
    throw new DomainError(401, "The sign-in message did not match the issued challenge.", "CHALLENGE_MISMATCH");
  }
  const signer = recoverSigner(input.message, normalizeSignature(input.signature));
  if (!signer || signer !== chainPubkey) {
    throw new DomainError(401, "The wallet signature could not be verified for this key.", "INVALID_SIGNATURE");
  }
  const consumed = await dbRun(
    `UPDATE fm_auth_nonces SET consumed_at = ? WHERE nonce = ? AND consumed_at IS NULL`,
    [nowIso(), nonce]
  );
  if (consumed.rowsAffected === 0) {
    throw new DomainError(401, "This sign-in request has already been used. Request a new challenge.", "CHALLENGE_USED");
  }
  const account = await ensureAccount(chainPubkey, directAddress, input.nametag ?? null);
  return { account, csrfToken: createCsrfToken() };
}

export async function getSessionPubkey(): Promise<string | null> {
  const store = await cookies();
  return verifySessionToken(store.get(SESSION_COOKIE)?.value);
}

export async function getSessionAccount(): Promise<AccountPublic | null> {
  const pubkey = await getSessionPubkey();
  if (!pubkey) return null;
  return ensureAccountFromSession(pubkey);
}

async function ensureAccountFromSession(pubkey: string): Promise<AccountPublic | null> {
  const { getAccountByPubkey } = await import("@/lib/server/accounts");
  return getAccountByPubkey(pubkey);
}

export async function getOptionalSessionPubkey(): Promise<string | null> {
  try {
    return await getSessionPubkey();
  } catch {
    return null;
  }
}
