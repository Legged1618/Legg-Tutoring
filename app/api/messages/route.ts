import { NextResponse, after } from "next/server";
import { notifyTutor } from "@/lib/push";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { getOrCreateClientForUser } from "@/lib/clients";
import { MAX_MESSAGE_LENGTH, messagePreview } from "@/lib/messages";
import { attachmentFromForm, attachmentIsValid, saveAttachment } from "@/lib/messageAttachments";
import { safeNext } from "@/lib/safeNext";

// A client sending the tutor a message, either a general question or one
// about a specific booking of theirs, optionally with a PDF attached.
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const formData = await request.formData();
  const body = String(formData.get("body") || "").trim().slice(0, MAX_MESSAGE_LENGTH);
  const sessionId = String(formData.get("sessionId") || "") || null;
  const next = safeNext(new URL(request.url).searchParams.get("next"), "/portal/messages");

  const admin = createAdminClient();
  const client = await getOrCreateClientForUser(admin, user);

  let attachment = attachmentFromForm(formData);
  if (attachment && !(await attachmentIsValid(admin, client.id, attachment))) attachment = null;

  if (!body && !attachment) {
    return NextResponse.redirect(new URL(next, request.url), { status: 303 });
  }

  // Only tag the message with a booking that belongs to this client.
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
    .insert({ client_id: client.id, session_id: ownedSessionId, sender: "client", body })
    .select("id")
    .single();

  if (message && attachment) {
    await saveAttachment(admin, {
      clientId: client.id,
      messageId: message.id,
      sessionId: ownedSessionId,
      uploadedBy: "client",
      attachment,
    });
  }

  after(() =>
    notifyTutor({
      title: `${attachment ? "PDF" : "Message"} from ${client.full_name || client.email}`,
      body: messagePreview(body, attachment?.fileName),
      url: `/portal/admin/messages?c=${client.id}`,
      tag: `message-${client.id}`,
    })
  );

  return NextResponse.redirect(new URL(next, request.url), { status: 303 });
}
