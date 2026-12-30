import type { SupabaseClient } from "@supabase/supabase-js";
import { formatShort } from "@/lib/format";

export type MessageSender = "client" | "tutor";

export type ThreadMessage = {
  id: string;
  sender: MessageSender;
  body: string;
  createdAt: string;
  readAt: string | null;
  /** e.g. "Oct 6, 3:00 PM session", when the message is about one booking */
  sessionLabel: string | null;
  /** PDFs sent with the message (stored as session files). */
  attachments: MessageAttachment[];
};

export type MessageAttachment = { id: string; fileName: string; sizeBytes: number | null };

export const MAX_MESSAGE_LENGTH = 5000;

/** One client's whole conversation with the tutor, oldest first. */
export async function fetchThread(admin: SupabaseClient, clientId: string): Promise<ThreadMessage[]> {
  const { data } = await admin
    .from("messages")
    .select("id, sender, body, created_at, read_at, sessions(scheduled_at)")
    .eq("client_id", clientId)
    .order("created_at", { ascending: true });

  const rows = (data ?? []) as Record<string, any>[];
  const attachments = await fetchAttachments(admin, rows.map((m) => m.id as string));

  return rows.map((m) => {
    const session = m.sessions as { scheduled_at: string } | null;
    return {
      id: m.id,
      sender: m.sender,
      body: m.body,
      createdAt: m.created_at,
      readAt: m.read_at,
      sessionLabel: session ? `${formatShort(new Date(session.scheduled_at))} session` : null,
      attachments: attachments.get(m.id) ?? [],
    };
  });
}

/**
 * Files sent with these messages, keyed by message id. Quietly returns
 * nothing until the message-attachments SQL has been run (no message_id
 * column yet), so the thread still loads.
 */
async function fetchAttachments(admin: SupabaseClient, messageIds: string[]) {
  const byMessage = new Map<string, MessageAttachment[]>();
  if (messageIds.length === 0) return byMessage;
  const { data, error } = await admin
    .from("session_files")
    .select("id, message_id, file_name, size_bytes")
    .in("message_id", messageIds);
  if (error) return byMessage;
  for (const f of (data ?? []) as Record<string, any>[]) {
    const list = byMessage.get(f.message_id) ?? [];
    list.push({ id: f.id, fileName: f.file_name, sizeBytes: f.size_bytes });
    byMessage.set(f.message_id, list);
  }
  return byMessage;
}

/** A short line for previews and alerts: the text, or the file name when it's only a PDF. */
export function messagePreview(body: string, fileName?: string | null, max = 140): string {
  const text = body.trim() || (fileName ? `Sent a PDF: ${fileName}` : "");
  return text.length > max ? `${text.slice(0, max)}...` : text;
}

/** Marks everything the other side sent as read, once this side has seen it. */
export async function markThreadRead(admin: SupabaseClient, clientId: string, readBy: MessageSender) {
  await admin
    .from("messages")
    .update({ read_at: new Date().toISOString() })
    .eq("client_id", clientId)
    .eq("sender", readBy === "tutor" ? "client" : "tutor")
    .is("read_at", null);
}
