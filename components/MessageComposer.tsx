"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { MAX_MESSAGE_LENGTH } from "@/lib/messages";
import { MAX_SESSION_FILE_BYTES, SESSION_FILES_BUCKET, formatBytes } from "@/lib/sessionFiles";
import { createClient } from "@/lib/supabase/client";

/**
 * The reply box. Ctrl/Cmd+Enter sends. A PDF can ride along: it uploads
 * straight to storage first, then the message posts with the file's path in
 * hidden fields, so the route can tie the two together.
 */
export default function MessageComposer({
  action,
  sessionOptions,
  defaultSessionId,
  clientId,
  placeholder,
}: {
  action: string;
  sessionOptions?: { id: string; label: string }[];
  defaultSessionId?: string;
  /** Tutor side: whose folder an attachment goes into. Clients always upload to their own. */
  clientId?: string;
  placeholder?: string;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [hasText, setHasText] = useState(false);
  const [status, setStatus] = useState<"idle" | "uploading" | "sending">("idle");
  const [error, setError] = useState<string | null>(null);
  const [uploaded, setUploaded] = useState<{ path: string; name: string; size: number } | null>(null);

  function pickFile(picked: File | undefined) {
    setError(null);
    setUploaded(null);
    if (!picked) {
      setFile(null);
      return;
    }
    if (picked.type !== "application/pdf" && !picked.name.toLowerCase().endsWith(".pdf")) {
      setError("Only PDF files can be attached.");
      if (fileInput.current) fileInput.current.value = "";
      return;
    }
    if (picked.size > MAX_SESSION_FILE_BYTES) {
      setError("That PDF is over the 50 MB limit.");
      if (fileInput.current) fileInput.current.value = "";
      return;
    }
    setFile(picked);
  }

  function clearFile() {
    setFile(null);
    setUploaded(null);
    if (fileInput.current) fileInput.current.value = "";
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    if (status !== "idle") {
      event.preventDefault();
      return;
    }
    if (!file || uploaded) {
      setStatus("sending");
      return; // plain post
    }

    event.preventDefault();
    setStatus("uploading");
    setError(null);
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

      // Write the hidden fields into the form right away, then post it for real.
      flushSync(() => {
        setUploaded({ path: startBody.path, name: file.name, size: file.size });
        setStatus("sending");
      });
      formRef.current?.submit();
    } catch (err) {
      setStatus("idle");
      setError(err instanceof Error ? err.message : "Upload failed.");
    }
  }

  const busy = status !== "idle";

  return (
    <form ref={formRef} action={action} method="post" className="message-form composer" onSubmit={handleSubmit}>
      {sessionOptions && sessionOptions.length > 0 && (
        <div className="composer-about">
          <label htmlFor="sessionId">About</label>
          <select id="sessionId" name="sessionId" defaultValue={defaultSessionId ?? ""}>
            <option value="">General</option>
            {sessionOptions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="composer-box">
        <label htmlFor="body" className="visually-hidden">
          Message
        </label>
        <textarea
          id="body"
          name="body"
          rows={2}
          required={!file}
          maxLength={MAX_MESSAGE_LENGTH}
          placeholder={placeholder ?? "Write a message..."}
          readOnly={busy}
          onChange={(e) => {
            setHasText(e.currentTarget.value.trim().length > 0);
            // Grow with the text, up to the CSS max-height.
            e.currentTarget.style.height = "auto";
            e.currentTarget.style.height = `${e.currentTarget.scrollHeight}px`;
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
        />

        {file && (
          <div className="attachment-chip">
            <span className="attachment-icon" aria-hidden="true">PDF</span>
            <span className="attachment-name">{file.name}</span>
            <span className="attachment-size">{formatBytes(file.size)}</span>
            {!busy && (
              <button type="button" className="attachment-remove" onClick={clearFile} aria-label="Remove attachment">
                &times;
              </button>
            )}
          </div>
        )}

        <div className="composer-actions">
          <label className={`composer-attach${busy ? " disabled" : ""}`}>
            <input
              ref={fileInput}
              type="file"
              accept="application/pdf,.pdf"
              disabled={busy}
              onChange={(e) => pickFile(e.currentTarget.files?.[0])}
            />
            <span aria-hidden="true">&#128206;</span> Attach PDF
          </label>
          <span className="message-hint">Ctrl + Enter to send</span>
          <button className="btn btn-auto btn-sm" type="submit" disabled={busy || (!hasText && !file)}>
            {status === "uploading" ? "Uploading..." : status === "sending" ? "Sending..." : "Send"}
          </button>
        </div>
      </div>

      {uploaded && (
        <>
          <input type="hidden" name="attachmentPath" value={uploaded.path} />
          <input type="hidden" name="attachmentName" value={uploaded.name} />
          <input type="hidden" name="attachmentSize" value={uploaded.size} />
        </>
      )}
      {error && <p className="composer-error">{error}</p>}
    </form>
  );
}
