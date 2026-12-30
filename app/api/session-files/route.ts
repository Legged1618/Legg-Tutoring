import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { isTutorRequest } from "@/lib/tutorAuth";
import { SESSION_FILES_BUCKET, cleanPdfName } from "@/lib/sessionFiles";

// Step 2 of a tutor upload: once the PDF is in storage, record it so it shows
// up on the client's Session files page.
export async function POST(request: Request) {
  if (!(await isTutorRequest())) {
    return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    clientId?: string;
    sessionId?: string | null;
    path?: string;
    fileName?: string;
    size?: number;
  };
  const { clientId, path } = body;
  if (!clientId || !path || !path.startsWith(`${clientId}/`)) {
    return NextResponse.json({ error: "Bad upload." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: exists } = await admin.storage.from(SESSION_FILES_BUCKET).exists(path);
  if (!exists) {
    return NextResponse.json({ error: "The file didn't finish uploading. Try again." }, { status: 400 });
  }

  // Only attach to a session that belongs to this client.
  let sessionId: string | null = null;
  if (body.sessionId) {
    const { data: session } = await admin
      .from("sessions")
      .select("id")
      .eq("id", body.sessionId)
      .eq("client_id", clientId)
      .maybeSingle();
    sessionId = session?.id ?? null;
  }

  const { error } = await admin.from("session_files").insert({
    client_id: clientId,
    session_id: sessionId,
    file_name: cleanPdfName(body.fileName || ""),
    storage_path: path,
    size_bytes: typeof body.size === "number" ? body.size : null,
  });
  if (error) {
    await admin.storage.from(SESSION_FILES_BUCKET).remove([path]);
    return NextResponse.json({ error: "Couldn't save the file record." }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
