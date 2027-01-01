"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { MAX_SESSION_FILE_BYTES, SESSION_FILES_BUCKET } from "@/lib/sessionFiles";

type Option = { id: string; label: string };

/**
 * Tutor-side upload of a session PDF for one client. The file goes straight
 * from the browser to Supabase Storage through a one-time signed URL.
 */
export default function SessionFileUpload({
  clientId,
  sessions,
  defaultSessionId,
}: {
  clientId: string;
  sessions: Option[];
  defaultSessionId?: string;
}) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [sessionId, setSessionId] = useState(defaultSessionId ?? "");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const file = fileInput.current?.files?.[0];
    if (!file) {
      setStatus({ kind: "error", text: "Pick a PDF first." });
      return;
    }
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setStatus({ kind: "error", text: "Only PDF files can be uploaded." });
      return;
    }
    if (file.size > MAX_SESSION_FILE_BYTES) {
      setStatus({ kind: "error", text: "That PDF is over the 50 MB limit." });
      return;
    }

    setBusy(true);
    setStatus(null);
    try {
      const start = await fetch("/api/session-files/upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId, size: file.size }),
      });
      const startBody = await start.json();
      if (!start.ok) throw new Error(startBody.error || "Couldn't start the upload.");

      const supabase = createClient();
      const { error: uploadError } = await supabase.storage
        .from(SESSION_FILES_BUCKET)
        .uploadToSignedUrl(startBody.path, startBody.token, file, { contentType: "application/pdf" });
      if (uploadError) throw new Error(uploadError.message || "Upload failed.");

      const save = await fetch("/api/session-files", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          sessionId: sessionId || null,
          path: startBody.path,
          fileName: file.name,
          size: file.size,
        }),
      });
      const saveBody = await save.json();
      if (!save.ok) throw new Error(saveBody.error || "Couldn't save the file.");

      if (fileInput.current) fileInput.current.value = "";
      setStatus({ kind: "success", text: `Uploaded ${file.name}.` });
      router.refresh();
    } catch (err) {
      setStatus({ kind: "error", text: err instanceof Error ? err.message : "Upload failed." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="file-upload" onSubmit={handleSubmit}>
      <label>
        Session
        <select value={sessionId} onChange={(e) => setSessionId(e.target.value)} disabled={busy}>
          <option value="">General (not tied to a session)</option>
          {sessions.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        PDF
        <input ref={fileInput} type="file" accept="application/pdf,.pdf" disabled={busy} />
      </label>
      <div>
        <button className="btn btn-auto" type="submit" disabled={busy}>
          {busy ? "Uploading..." : "Upload"}
        </button>
        {status && (
          <span className={status.kind === "success" ? "saved-flag" : "file-upload-error"}>{status.text}</span>
        )}
      </div>
    </form>
  );
}
