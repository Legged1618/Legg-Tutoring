import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { createAdminClient } from "@/lib/supabase/server";
import { isTutorRequest } from "@/lib/tutorAuth";
import { MAX_SESSION_FILE_BYTES, SESSION_FILES_BUCKET } from "@/lib/sessionFiles";

// Step 1 of a tutor upload: hand the browser a one-time signed URL so the PDF
// goes straight to Supabase Storage (Vercel caps request bodies at ~4.5 MB,
// too small for a long board export).
export async function POST(request: Request) {
  if (!(await isTutorRequest())) {
    return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  }

  const { clientId, size } = (await request.json().catch(() => ({}))) as { clientId?: string; size?: number };
  if (!clientId) {
    return NextResponse.json({ error: "Missing client." }, { status: 400 });
  }
  if (typeof size === "number" && size > MAX_SESSION_FILE_BYTES) {
    return NextResponse.json({ error: "That PDF is over the 50 MB limit." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: client } = await admin.from("clients").select("id").eq("id", clientId).maybeSingle();
  if (!client) {
    return NextResponse.json({ error: "Client not found." }, { status: 404 });
  }

  const path = `${client.id}/${randomUUID()}.pdf`;
  const { data, error } = await admin.storage.from(SESSION_FILES_BUCKET).createSignedUploadUrl(path);
  if (error || !data) {
    return NextResponse.json(
      { error: "Couldn't start the upload. Has the session-files SQL been run in Supabase?" },
      { status: 500 }
    );
  }

  return NextResponse.json({ path: data.path, token: data.token });
}
