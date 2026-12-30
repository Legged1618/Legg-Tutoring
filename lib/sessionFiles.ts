import type { SupabaseClient } from "@supabase/supabase-js";

/** Private Supabase Storage bucket holding the session PDFs. */
export const SESSION_FILES_BUCKET = "session-files";

/** Matches the bucket's file_size_limit in the migration. */
export const MAX_SESSION_FILE_BYTES = 50 * 1024 * 1024;

export type SessionFile = {
  id: string;
  client_id: string;
  session_id: string | null;
  file_name: string;
  storage_path: string;
  size_bytes: number | null;
  created_at: string;
  /** Set once the message-attachments SQL has run. */
  message_id?: string | null;
  uploaded_by?: "client" | "tutor";
};

export async function fetchSessionFiles(admin: SupabaseClient, clientId: string): Promise<SessionFile[]> {
  const { data } = await admin
    .from("session_files")
    .select("*")
    .eq("client_id", clientId)
    .order("created_at", { ascending: false });
  return (data ?? []) as SessionFile[];
}

/** Keeps a name readable but safe for a download header. Always ends in .pdf. */
export function cleanPdfName(raw: string): string {
  const base = raw
    .replace(/\.pdf$/i, "")
    .replace(/[^\w\s.()-]+/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
  return `${base || "Session notes"}.pdf`;
}

/** "1.2 MB" / "340 KB" */
export function formatBytes(bytes: number | null): string {
  if (!bytes) return "";
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
