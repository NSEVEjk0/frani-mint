import { NextRequest } from "next/server";
import { CSRF_COOKIE } from "@/lib/shared/constants";
import { createCsrfToken, csrfCookieOptions, getSessionPubkey } from "@/lib/server/auth";
import { getAccountByPubkey } from "@/lib/server/accounts";
import { ok, route } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export const GET = route(async (req: NextRequest) => {
  const pubkey = await getSessionPubkey();
  if (!pubkey) return ok({ account: null, csrfToken: null });
  const account = await getAccountByPubkey(pubkey);
  if (!account) return ok({ account: null, csrfToken: null });
  let csrf = req.cookies.get(CSRF_COOKIE)?.value ?? null;
  const response = ok({ account, csrfToken: csrf });
  if (!csrf) {
    csrf = createCsrfToken();
    response.cookies.set(CSRF_COOKIE, csrf, csrfCookieOptions());
    // Keep the JSON body in sync with the freshly issued cookie.
    const body = JSON.stringify({ account, csrfToken: csrf });
    return new Response(body, {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store, max-age=0",
        ...(response.headers.get("set-cookie") ? { "Set-Cookie": response.headers.get("set-cookie")! } : {}),
      },
    });
  }
  return response;
});
