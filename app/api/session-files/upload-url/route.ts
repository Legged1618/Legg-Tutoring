import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { getOrCreateClientForUser } from "@/lib/clients";
import { MAX_SESSION_FILE_BYTES, SESSION_FILES_BUCKET } from "@/lib/sessionFiles";

// Step 1 of a PDF upload: hand the browser a one-time signed URL so the PDF
// goes straight to Supabase Storage (Vercel caps request bodies at ~4.5 MB,
// too small for a long board export).
//
// The tutor can upload into any client's folder (clientId in the body).
// A signed-in client can only upload into their own folder, which they do
// when attaching a PDF to a message.
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const { clientId, size } = (await request.json().catch(() => ({}))) as { clientId?: string; size?: number };
  if (typeof size === "number" && size > MAX_SESSION_FILE_BYTES) {
    return NextResponse.json({ error: "That PDF is over the 50 MB limit." }, { status: 400 });
  }

  const admin = createAdminClient();
  const isTutor = Boolean(process.env.TUTOR_EMAIL && user.email === process.env.TUTOR_EMAIL);
  let folder: string;
  if (isTutor) {
    if (!clientId) {
      return NextResponse.json({ error: "Missing client." }, { status: 400 });
    }
    const { data: client } = await admin.from("clients").select("id").eq("id", clientId).maybeSingle();
    if (!client) {
      return NextResponse.json({ error: "Client not found." }, { status: 404 });
    }
    folder = client.id;
  } else {
    const client = await getOrCreateClientForUser(admin, user);
    folder = client.id;
  }

  const path = `${folder}/${randomUUID()}.pdf`;
  const { data, error } = await admin.storage.from(SESSION_FILES_BUCKET).createSignedUploadUrl(path);
  if (error || !data) {
    return NextResponse.json(
      { error: "Couldn't start the upload. Has the session-files SQL been run in Supabase?" },
      { status: 500 }
    );
  }

  return NextResponse.json({ path: data.path, token: data.token });
}
