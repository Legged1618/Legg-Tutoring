import { redirect } from "next/navigation";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { getOrCreateClientForUser } from "@/lib/clients";
import { fetchSessionFiles, formatBytes, type SessionFile } from "@/lib/sessionFiles";
import { formatDate, formatWhen } from "@/lib/format";
import { TUTOR_NAME } from "@/lib/tutor";

// The client's downloads: the board PDFs the tutor uploads after each session.
export default async function ClientFilesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/portal/login");
  }

  if (process.env.TUTOR_EMAIL && user.email === process.env.TUTOR_EMAIL) {
    redirect("/portal/admin/clients");
  }

  const admin = createAdminClient();
  const client = await getOrCreateClientForUser(admin, user);
  const files = await fetchSessionFiles(admin, client.id);

  const sessionIds = [...new Set(files.map((f) => f.session_id).filter(Boolean))] as string[];
  const { data: sessions } = sessionIds.length
    ? await admin.from("sessions").select("id, scheduled_at").in("id", sessionIds)
    : { data: [] };
  const sessionStart = new Map<string, string>(
    ((sessions ?? []) as { id: string; scheduled_at: string }[]).map((s) => [s.id, s.scheduled_at])
  );

  // One group per session, newest session first; general files last.
  const groups = new Map<string, { title: string; sortKey: string; files: SessionFile[] }>();
  for (const f of files) {
    const start = f.session_id ? sessionStart.get(f.session_id) : undefined;
    const key = start ? f.session_id! : "general";
    if (!groups.has(key)) {
      groups.set(key, {
        title: start ? formatWhen(new Date(start)) : "Other files",
        sortKey: start ?? "",
        files: [],
      });
    }
    groups.get(key)!.files.push(f);
  }
  const ordered = [...groups.values()].sort((a, b) => b.sortKey.localeCompare(a.sortKey));

  return (
    <div className="portal-shell wrap">
      <div className="section-head">
        <h2>Session files</h2>
        <p>The board from each session, as a PDF. {TUTOR_NAME} posts it here after your session.</p>
      </div>

      <div className="files-page">
        {ordered.length === 0 && <p className="empty-state">No files yet. They&apos;ll appear here after your first session.</p>}
        {ordered.map((g) => (
          <section className="files-group" key={g.title}>
            <h3>{g.title}</h3>
            <ul className="file-list">
              {g.files.map((f) => (
                <li key={f.id}>
                  <div>
                    <strong>{f.file_name}</strong>
                    <div className="meta">
                      {f.uploaded_by === "client" ? "You sent this " : "Posted "}
                      {formatDate(new Date(f.created_at))}
                      {f.size_bytes ? ` · ${formatBytes(f.size_bytes)}` : ""}
                    </div>
                  </div>
                  <div className="file-actions">
                    <a
                      href={`/api/session-files/${f.id}/download?view=1`}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-secondary btn-auto btn-sm"
                    >
                      View
                    </a>
                    <a href={`/api/session-files/${f.id}/download`} className="btn btn-auto btn-sm">
                      Download
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
