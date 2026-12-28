import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import {
  FLYER_COOKIE_DAYS,
  FLYER_SOURCE_COOKIE,
  FLYER_VISITOR_COOKIE,
  cleanFlyerCode,
} from "@/lib/flyers";

// A flyer's QR code lands here: log the scan, tag the visitor, go home.
export async function GET(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { code: rawCode } = await params;
  const code = cleanFlyerCode(rawCode);
  const response = NextResponse.redirect(new URL("/", request.url), 302);
  if (!code) return response;

  const visitorId = request.cookies.get(FLYER_VISITOR_COOKIE)?.value || crypto.randomUUID();

  const { error } = await createAdminClient().from("flyer_scans").insert({
    code,
    visitor_id: visitorId,
    user_agent: request.headers.get("user-agent")?.slice(0, 300) ?? null,
  });
  // Never strand someone who scanned a flyer because logging failed.
  if (error) console.error("Flyer scan log failed", error);

  const cookie = { httpOnly: true, sameSite: "lax" as const, secure: true, path: "/" };
  response.cookies.set(FLYER_SOURCE_COOKIE, code, { ...cookie, maxAge: FLYER_COOKIE_DAYS * 86400 });
  response.cookies.set(FLYER_VISITOR_COOKIE, visitorId, { ...cookie, maxAge: 365 * 86400 });
  return response;
}
