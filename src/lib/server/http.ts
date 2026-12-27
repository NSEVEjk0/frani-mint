import { NextRequest, NextResponse } from "next/server";
import type { ZodTypeAny, z } from "zod";
import { firstZodError } from "@/lib/shared/validation";
import { CSRF_COOKIE, SESSION_COOKIE } from "@/lib/shared/constants";
import { getSessionAccount, getSessionPubkey, verifySessionToken } from "@/lib/server/auth";

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, message: string, code = "API_ERROR", details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
} as const;

export function ok<T>(data: T, init?: ResponseInit): NextResponse {
  return NextResponse.json(data, {
    ...init,
    headers: { ...NO_STORE_HEADERS, ...(init?.headers ?? {}) },
  });
}

export function created<T>(data: T): NextResponse {
  return ok(data, { status: 201 });
}

export function fail(
  status: number,
  message: string,
  code = "API_ERROR",
  details?: unknown
): NextResponse {
  return NextResponse.json(
    { error: message, code, ...(details !== undefined ? { details } : {}) },
    { status, headers: NO_STORE_HEADERS }
  );
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof ApiError) {
    return fail(error.status, error.message, error.code, error.details);
  }
  if (error && typeof error === "object" && "code" in error && "status" in error) {
    const e = error as { status?: number; message?: string; code?: string };
    if (typeof e.status === "number") {
      return fail(e.status, e.message || "Request could not be completed.", e.code || "API_ERROR");
    }
  }
  console.error("[api]", error);
  return fail(500, "Something went wrong on our side. Please try again.", "INTERNAL_ERROR");
}

export async function parseJson<T extends ZodTypeAny>(
  req: NextRequest,
  schema: T
): Promise<z.infer<T>> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new ApiError(400, "The request body is not valid JSON.", "INVALID_JSON");
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiError(400, firstZodError(parsed.error), "VALIDATION_ERROR", parsed.error.flatten());
  }
  return parsed.data;
}

export function getRequestOrigin(req: NextRequest): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  if (configured) return configured;
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  const proto = req.headers.get("x-forwarded-proto") || (host?.startsWith("localhost") ? "http" : "https");
  if (host) return `${proto}://${host}`;
  return new URL(req.url).origin;
}

function assertOrigin(req: NextRequest): void {
  const origin = req.headers.get("origin");
  if (!origin) return;
  const allowed = new Set<string>();
  const requestOrigin = getRequestOrigin(req);
  allowed.add(requestOrigin);
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  if (host) {
    allowed.add(`https://${host}`);
    allowed.add(`http://${host}`);
  }
  const configured = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  if (configured) allowed.add(configured);
  if (!allowed.has(origin)) {
    throw new ApiError(403, "This request came from an unexpected origin.", "ORIGIN_MISMATCH");
  }
}

export function readSessionPubkey(req: NextRequest): string | null {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

/** Verify a mutation came from a signed-in wallet with a matching CSRF token. */
export async function requireMutationAccount(req: NextRequest) {
  assertOrigin(req);
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) throw new ApiError(401, "Connect your wallet to continue.", "UNAUTHENTICATED");
  const pubkey = verifySessionToken(token);
  if (!pubkey) throw new ApiError(401, "Your session has expired. Sign in again.", "SESSION_EXPIRED");
  const csrfCookie = req.cookies.get(CSRF_COOKIE)?.value;
  const csrfHeader = req.headers.get("x-fm-csrf");
  if (!csrfCookie || !csrfHeader || csrfCookie !== csrfHeader) {
    throw new ApiError(403, "The security token for this request is missing or expired.", "CSRF_FAILED");
  }
  const account = await getSessionAccount();
  if (!account || account.chainPubkey !== pubkey) {
    throw new ApiError(401, "Your account could not be loaded. Sign in again.", "UNAUTHENTICATED");
  }
  return account;
}

export async function requireSessionAccount() {
  const pubkey = await getSessionPubkey();
  if (!pubkey) throw new ApiError(401, "Connect your wallet to continue.", "UNAUTHENTICATED");
  const account = await getSessionAccount();
  if (!account) throw new ApiError(401, "Your account could not be loaded. Sign in again.", "UNAUTHENTICATED");
  return account;
}

export function paginationFrom(req: NextRequest, defaults = { limit: 24, max: 60 }) {
  const url = req.nextUrl;
  const rawLimit = Number(url.searchParams.get("limit") ?? defaults.limit);
  const rawOffset = Number(url.searchParams.get("offset") ?? 0);
  const limit = Number.isFinite(rawLimit) ? Math.min(defaults.max, Math.max(1, Math.floor(rawLimit))) : defaults.limit;
  const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.floor(rawOffset)) : 0;
  return { limit, offset };
}

type RouteContext = Record<string, unknown>;

/** Wrap a route handler with consistent JSON errors for domain and unexpected failures. */
export function route<C extends RouteContext = RouteContext>(
  handler: (req: NextRequest, ctx: C) => Promise<Response>
): (req: NextRequest, ctx: C) => Promise<Response> {
  return async (req, ctx) => {
    try {
      return await handler(req, ctx);
    } catch (error) {
      return handleApiError(error);
    }
  };
}

export async function readOptionalPubkey(): Promise<string | null> {
  try {
    return await getSessionPubkey();
  } catch {
    return null;
  }
}
