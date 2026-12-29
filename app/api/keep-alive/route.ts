import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";

// Vercel runs this on a schedule (see vercel.json) so the Supabase free
// project sees database activity every day and isn't paused for inactivity.
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  // Vercel sends "Authorization: Bearer <CRON_SECRET>" when CRON_SECRET is set.
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();
  const { count, error } = await supabase
    .from("clients")
    .select("id", { count: "exact", head: true });

  if (error) {
    console.error("keep-alive query failed", error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, clients: count, at: new Date().toISOString() });
}
