import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { APP_URL } from "@/lib/shared/constants";
import { getSessionPubkey } from "@/lib/server/auth";
import { dbOne, dbRun, newId, nowIso, num } from "@/lib/server/db";

/**
 * OpenRouter image generation proxy.
 *
 * Uses GPT Image 2 at low quality for predictable cost (~$0.006 per 1024x1024
 * image). Requires a signed-in wallet session and applies per-account and
 * per-IP hourly caps so a public generation button cannot drain credits.
 */

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const OPENROUTER_URL = "https://openrouter.ai/api/v1/images/generations";
const OPENROUTER_MODEL = "openai/gpt-image-2";
const QUALITY = process.env.OPENROUTER_IMAGE_QUALITY === "auto" ? "auto" : "low";
const HOURLY_ACCOUNT_LIMIT = 25;
const HOURLY_IP_LIMIT = 60;

function clientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

function ipHash(ip: string): string {
  const salt = process.env.AUTH_SECRET ?? "frani-mint-image-ip-salt";
  return crypto.createHash("sha256").update(`${salt}::${ip}`).digest("hex").slice(0, 40);
}

function fail(status: number, message: string, code: string) {
  return NextResponse.json({ error: message, code }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: NextRequest) {
  let pubkey: string | null = null;
  try {
    pubkey = await getSessionPubkey();
  } catch {
    pubkey = null;
  }
  if (!pubkey) {
    return fail(401, "Connect your wallet and sign in before generating an image.", "UNAUTHENTICATED");
  }

  let body: { prompt?: string };
  try {
    body = (await req.json()) as { prompt?: string };
  } catch {
    return fail(400, "Invalid JSON body.", "INVALID_JSON");
  }
  const prompt = (body.prompt ?? "").trim();
  if (!prompt) {
    return fail(400, "Describe the image you want to create before generating.", "VALIDATION_ERROR");
  }
  if (prompt.length > 1000) {
    return fail(400, "The prompt is longer than 1,000 characters. Shorten it and try again.", "VALIDATION_ERROR");
  }

  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) {
    return fail(503, "AI image generation is not configured on this deployment yet. Choose another artwork method.", "IMAGE_NOT_CONFIGURED");
  }

  const account = pubkey.toLowerCase();
  const ip = ipHash(clientIp(req));
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  try {
    const [accountRow, ipRow] = await Promise.all([
      dbOne<Record<string, unknown>>(
        `SELECT COUNT(*) AS count FROM fm_image_generations WHERE account_pubkey = ? AND created_at >= ?`,
        [account, since]
      ),
      dbOne<Record<string, unknown>>(
        `SELECT COUNT(*) AS count FROM fm_image_generations WHERE ip_hash = ? AND created_at >= ?`,
        [ip, since]
      ),
    ]);
    if (num(accountRow ?? {}, "count") >= HOURLY_ACCOUNT_LIMIT) {
      return fail(429, `This wallet has generated ${HOURLY_ACCOUNT_LIMIT} images in the last hour. Try again later or use the generative or upload options.`, "RATE_LIMITED");
    }
    if (num(ipRow ?? {}, "count") >= HOURLY_IP_LIMIT) {
      return fail(429, "This connection has generated many images in the last hour. Try again later.", "RATE_LIMITED");
    }
  } catch {
    /* If the usage table is unavailable, continue; OpenRouter still enforces credits. */
  }

  let upstream: Response;
  let data: Record<string, unknown>;
  try {
    upstream = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": APP_URL,
        "X-Title": "Frani Mint",
      },
      body: JSON.stringify({
        model: OPENROUTER_MODEL,
        prompt,
        quality: QUALITY,
        aspect_ratio: "1:1",
        output_format: "webp",
        output_compression: 85,
        response_format: "b64_json",
        n: 1,
      }),
      signal: AbortSignal.timeout(55_000),
    });
    data = (await upstream.json().catch(() => ({}))) as Record<string, unknown>;
  } catch (error) {
    console.error("[image] OpenRouter request failed:", error instanceof Error ? error.message : error);
    return fail(504, "The image generator took too long to answer. Please try again in a moment.", "IMAGE_TIMEOUT");
  }

  if (!upstream.ok) {
    const upstreamMessage =
      typeof (data.error as { message?: unknown } | undefined)?.message === "string"
        ? String((data.error as { message: string }).message)
        : typeof data.message === "string"
          ? data.message
          : "";
    console.error("[image] OpenRouter error", upstream.status, upstreamMessage.slice(0, 300));
    if (upstream.status === 401 || upstream.status === 403) {
      return fail(503, "AI image generation is not configured correctly. Please use another artwork method and let the team know.", "IMAGE_CONFIG");
    }
    if (upstream.status === 402) {
      return fail(503, "Image generation credit is exhausted right now. Please use the generative or upload option and try again later.", "IMAGE_CREDITS");
    }
    if (upstream.status === 429) {
      return fail(429, "Image generation is busy right now. Wait a few seconds and try again.", "RATE_LIMITED");
    }
    if (upstream.status === 400 && /moderation|safety|policy|content/i.test(upstreamMessage)) {
      return fail(400, "That prompt was rejected by the image safety filter. Adjust the description and try again.", "PROMPT_REJECTED");
    }
    return fail(502, "The image could not be generated right now. Please try again in a moment.", "IMAGE_FAILED");
  }

  const rows = Array.isArray(data.data) ? (data.data as Array<Record<string, unknown>>) : [];
  const first = rows[0];
  if (!first) return fail(502, "The image generator finished without returning an image.", "IMAGE_EMPTY");

  let dataUrl = "";
  if (typeof first.b64_json === "string" && first.b64_json.length > 0) {
    const mime = typeof first.media_type === "string" && first.media_type.startsWith("image/") ? first.media_type : "image/webp";
    dataUrl = `data:${mime};base64,${first.b64_json}`;
  } else if (typeof first.url === "string" && /^https:\/\//i.test(first.url)) {
    try {
      const imageRes = await fetch(first.url, { signal: AbortSignal.timeout(25_000) });
      if (!imageRes.ok) throw new Error(`image download ${imageRes.status}`);
      const mime = imageRes.headers.get("content-type")?.split(";")[0] || "image/webp";
      const bytes = Buffer.from(await imageRes.arrayBuffer());
      if (bytes.length === 0 || bytes.length > 4 * 1024 * 1024) throw new Error("unexpected image size");
      dataUrl = `data:${mime};base64,${bytes.toString("base64")}`;
    } catch {
      return fail(502, "The image was generated but could not be downloaded. Please try again.", "IMAGE_DOWNLOAD");
    }
  } else {
    return fail(502, "The image generator finished without returning an image.", "IMAGE_EMPTY");
  }

  const usage = (data.usage ?? {}) as { cost?: unknown };
  const cost = typeof usage.cost === "number" && Number.isFinite(usage.cost) ? usage.cost : 0;
  try {
    await dbRun(
      `INSERT INTO fm_image_generations (id, account_pubkey, ip_hash, model, cost_usd, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
      [newId("img", 8), account, ip, OPENROUTER_MODEL, cost, nowIso()]
    );
  } catch {
    /* usage logging is best-effort */
  }

  return NextResponse.json(
    { image: dataUrl, model: OPENROUTER_MODEL, quality: QUALITY, costUsd: cost },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}
