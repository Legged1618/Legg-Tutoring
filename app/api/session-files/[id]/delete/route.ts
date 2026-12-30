import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { isTutorRequest } from "@/lib/tutorAuth";
import { SESSION_FILES_BUCKET } from "@/lib/sessionFiles";

// The tutor removing a file (wrong student, wrong PDF). Deletes it from
// storage too, so the client loses access right away.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(await isTutorRequest())) {
    return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  }

  const admin = createAdminClient();
  const { data: file } = await admin.from("session_files").select("*").eq("id", id).maybeSingle();
  if (file) {
    await admin.storage.from(SESSION_FILES_BUCKET).remove([file.storage_path]);
    await admin.from("session_files").delete().eq("id", id);
  }

  const back = file ? `/portal/admin/clients/${file.client_id}#files` : "/portal/admin/clients";
  return NextResponse.redirect(new URL(back, request.url), { status: 303 });
}
