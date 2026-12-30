import { NextResponse } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { getOrCreateClientForUser } from "@/lib/clients";
import { SESSION_FILES_BUCKET } from "@/lib/sessionFiles";

// Sends the tutor, or the client the file belongs to, to a short-lived
// signed link for the PDF. ?view=1 opens it in the browser instead of
// downloading.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.redirect(new URL("/portal/login", request.url));
  }

  const admin = createAdminClient();
  const { data: file } = await admin.from("session_files").select("*").eq("id", id).maybeSingle();
  if (!file) {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  const isTutor = Boolean(process.env.TUTOR_EMAIL && user.email === process.env.TUTOR_EMAIL);
  if (!isTutor) {
    const client = await getOrCreateClientForUser(admin, user);
    if (client.id !== file.client_id) {
      return NextResponse.json({ error: "File not found." }, { status: 404 });
    }
  }

  const view = new URL(request.url).searchParams.get("view") === "1";
  const { data, error } = await admin.storage
    .from(SESSION_FILES_BUCKET)
    .createSignedUrl(file.storage_path, 300, view ? undefined : { download: file.file_name });
  if (error || !data) {
    return NextResponse.json({ error: "Couldn't fetch that file." }, { status: 500 });
  }

  return NextResponse.redirect(data.signedUrl, { status: 303 });
}
