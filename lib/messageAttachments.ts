import type { SupabaseClient } from "@supabase/supabase-js";
import type { MessageSender } from "@/lib/messages";
import { SESSION_FILES_BUCKET, cleanPdfName } from "@/lib/sessionFiles";

export type PendingAttachment = { path: string; fileName: string; size: number | null };

/** Reads the hidden attachment fields the composer adds after uploading a PDF. */
export function attachmentFromForm(formData: FormData): PendingAttachment | null {
  const path = String(formData.get("attachmentPath") || "");
  if (!path) return null;
  const size = Number(formData.get("attachmentSize") || "");
  return {
    path,
    fileName: cleanPdfName(String(formData.get("attachmentName") || "")),
    size: Number.isFinite(size) && size > 0 ? size : null,
  };
}

/**
 * Checks an uploaded PDF really sits in this client's folder in storage.
 * Paths are always "<clientId>/<uuid>.pdf", handed out by the upload-url route.
 */
export async function attachmentIsValid(
  admin: SupabaseClient,
  clientId: string,
  attachment: PendingAttachment
): Promise<boolean> {
  if (!/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.pdf$/i.test(attachment.path)) return false;
  if (!attachment.path.startsWith(`${clientId}/`)) return false;
  const { data } = await admin.storage.from(SESSION_FILES_BUCKET).exists(attachment.path);
  return Boolean(data);
}

/** Records the PDF as a session file tied to its message. */
export async function saveAttachment(
  admin: SupabaseClient,
  opts: {
    clientId: string;
    messageId: string;
    sessionId: string | null;
    uploadedBy: MessageSender;
    attachment: PendingAttachment;
  }
): Promise<boolean> {
  const { error } = await admin.from("session_files").insert({
    client_id: opts.clientId,
    session_id: opts.sessionId,
    message_id: opts.messageId,
    uploaded_by: opts.uploadedBy,
    file_name: opts.attachment.fileName,
    storage_path: opts.attachment.path,
    size_bytes: opts.attachment.size,
  });
  if (error) console.error("Saving message attachment failed", error);
  return !error;
}
