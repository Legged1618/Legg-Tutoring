import { NextResponse } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { MAX_MESSAGE_LENGTH } from "@/lib/messages";
import { attachmentFromForm, attachmentIsValid, saveAttachment } from "@/lib/messageAttachments";
import { sendNewMessageToClient } from "@/lib/email";
import { safeNext } from "@/lib/safeNext";

// The tutor writing to a client, optionally with a PDF attached (a
// follow-up worksheet, the session board). The client also gets a short
// email saying there's a new message waiting in their portal.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isTutor = Boolean(user && process.env.TUTOR_EMAIL && user.email === process.env.TUTOR_EMAIL);
  if (!isTutor) {
    return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  }

  const formData = await request.formData();
  const body = String(formData.get("body") || "").trim().slice(0, MAX_MESSAGE_LENGTH);
  const sessionId = String(formData.get("sessionId") || "") || null;
  const back = new URL(
    safeNext(new URL(request.url).searchParams.get("next"), `/portal/admin/messages?c=${id}`),
    request.url
  );

  const admin = createAdminClient();
  const { data: client } = await admin.from("clients").select("id, email, full_name").eq("id", id).maybeSingle();
  if (!client) {
    return NextResponse.json({ error: "Client not found." }, { status: 404 });
  }

  let attachment = attachmentFromForm(formData);
  if (attachment && !(await attachmentIsValid(admin, client.id, attachment))) attachment = null;

  if (!body && !attachment) {
    return NextResponse.redirect(back, { status: 303 });
  }

  let ownedSessionId: string | null = null;
  if (sessionId) {
    const { data: session } = await admin
      .from("sessions")
      .select("id")
      .eq("id", sessionId)
      .eq("client_id", client.id)
      .maybeSingle();
    ownedSessionId = session?.id ?? null;
  }

  const { data: message } = await admin
    .from("messages")
    .insert({ client_id: client.id, session_id: ownedSessionId, sender: "tutor", body })
    .select("id")
    .single();

  if (message && attachment) {
    await saveAttachment(admin, {
      clientId: client.id,
      messageId: message.id,
      sessionId: ownedSessionId,
      uploadedBy: "tutor",
      attachment,
    });
  }

  try {
    await sendNewMessageToClient(
      { clientName: client.full_name, clientEmail: client.email },
      new URL(request.url).origin
    );
  } catch (err) {
    // The message is saved either way; the email is just a heads-up.
    console.error("New-message email failed", err);
  }

  return NextResponse.redirect(back, { status: 303 });
}
