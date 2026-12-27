"use client";

import type { AccountPublic } from "@/lib/shared/types";

export class ApiClientError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 0, code = "REQUEST_FAILED") {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
  }
}

export function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const prefix = `${name}=`;
  for (const part of document.cookie.split(";")) {
    const clean = part.trim();
    if (clean.startsWith(prefix)) return decodeURIComponent(clean.slice(prefix.length));
  }
  return null;
}

export async function apiFetch<T = unknown>(
  input: string,
  init: RequestInit & { csrf?: boolean } = {}
): Promise<T> {
  const method = (init.method || "GET").toUpperCase();
  const headers = new Headers(init.headers);
  const needsCsrf = init.csrf !== false && method !== "GET" && method !== "HEAD";
  if (needsCsrf) {
    const token = readCookie("fm_csrf");
    if (token) headers.set("x-fm-csrf", token);
  }
  if (init.body && typeof init.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  let response: Response;
  try {
    response = await fetch(input, {
      ...init,
      headers,
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    throw new ApiClientError("The network request could not be completed. Check your connection and try again.", 0, "NETWORK_ERROR");
  }
  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  if (!response.ok) {
    const record = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
    const message =
      typeof record.error === "string" && record.error
        ? record.error
        : response.status === 401
          ? "Connect your wallet to continue."
          : "The request could not be completed.";
    throw new ApiClientError(message, response.status, typeof record.code === "string" ? record.code : "REQUEST_FAILED");
  }
  return data as T;
}

export async function authenticateWallet(input: {
  chainPubkey: string;
  directAddress: string;
  nametag?: string | null;
  sign: (message: string) => Promise<string>;
}): Promise<{ account: AccountPublic; csrfToken: string }> {
  let challenge: { message: string };
  try {
    challenge = await apiFetch<{ message: string }>("/api/auth/challenge", {
      method: "POST",
      csrf: false,
      body: JSON.stringify({
        chainPubkey: input.chainPubkey,
        directAddress: input.directAddress,
        nametag: input.nametag ?? null,
      }),
    });
  } catch (error) {
    if (error instanceof ApiClientError) throw error;
    throw new ApiClientError("Sign-in could not start. Try again in a moment.", 0);
  }
  const signature = await input.sign(challenge.message);
  const verified = await apiFetch<{ account: AccountPublic; csrfToken: string }>("/api/auth/verify", {
    method: "POST",
    csrf: false,
    body: JSON.stringify({
      message: challenge.message,
      signature,
      chainPubkey: input.chainPubkey,
      directAddress: input.directAddress,
      nametag: input.nametag ?? null,
    }),
  });
  return verified;
}

export async function fetchSession(): Promise<{ account: AccountPublic | null; csrfToken: string | null }> {
  try {
    return await apiFetch<{ account: AccountPublic | null; csrfToken: string | null }>("/api/auth/session");
  } catch {
    return { account: null, csrfToken: null };
  }
}

export async function logoutRequest(): Promise<void> {
  try {
    await apiFetch("/api/auth/logout", { method: "POST", csrf: false });
  } catch {
    /* best effort */
  }
}
