import { NextRequest } from "next/server";
import { clearSessionCookies } from "@/lib/server/auth";
import { ok, route } from "@/lib/server/http";

export const POST = route(async (_req: NextRequest) => {
  const response = ok({ ok: true });
  clearSessionCookies(response);
  return response;
});
