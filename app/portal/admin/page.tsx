import { redirect } from "next/navigation";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import AdminTabs from "@/components/AdminTabs";
import { formatWhen } from "@/lib/format";
import { consultationMeetingUrl } from "@/lib/consultationMeeting";

export default async function AdminPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isTutor = Boolean(
    user && process.env.TUTOR_EMAIL && user.email === process.env.TUTOR_EMAIL
  );

  if (!user) {
    redirect("/portal/login");
  }

  if (!isTutor) {
    return (
      <>
        <div className="portal-shell wrap">
          <p className="notice error">This page is only for the tutor account.</p>
        </div>
      </>
    );
  }

  const meetingUrl = consultationMeetingUrl();
  const admin = createAdminClient();
  const { data: pending } = await admin
    .from("consultations")
    .select("*")
    .eq("outcome", "pending")
    .order("scheduled_at", { ascending: true });

  return (
    <>
      <div className="portal-shell wrap">
        <AdminTabs />
        <div className="section-head">
          <h2>Consultations</h2>
          <p>
            Everyone is auto-approved for portal access when they book. Mark
            &quot;Not a fit&quot; after a call to revoke that.
          </p>
        </div>

        {!meetingUrl && (
          <p className="notice error portal-banner">
            No video call link is set, so clients have no way to join a consultation. In Vercel, add
            your Google Meet link as <code>CONSULTATION_MEETING_URL</code> (it must start with
            https://), then redeploy.
          </p>
        )}

        <div className="session-list">
          {(pending ?? []).length === 0 && <p className="empty-state">Nothing pending.</p>}
          {(pending ?? []).map((c: Record<string, any>) => (
            <div className="session-row" key={c.id}>
              <div>
                <strong>{c.full_name}</strong>
                <div className="meta">
                  {formatWhen(new Date(c.scheduled_at))} &middot; {c.email}
                  {c.phone ? ` · ${c.phone}` : ""}
                </div>
                {c.subject && <div className="meta">Course: {c.subject}</div>}
                {c.notes && (
                  <div className="meta consult-challenges">
                    <strong>Current challenges:</strong> {c.notes}
                  </div>
                )}
              </div>
              <div className="row-actions">
                {meetingUrl && (
                  <a href={meetingUrl} target="_blank" rel="noopener noreferrer" className="btn btn-auto btn-sm">
                    Join call
                  </a>
                )}
                <form action={`/api/consultations/${c.id}/outcome`} method="post">
                  <input type="hidden" name="outcome" value="good_fit" />
                  <button className="btn btn-auto btn-sm" type="submit">
                    Good fit
                  </button>
                </form>
                <form action={`/api/consultations/${c.id}/outcome`} method="post">
                  <input type="hidden" name="outcome" value="not_a_fit" />
                  <button className="btn btn-secondary btn-auto btn-sm" type="submit">
                    Not a fit
                  </button>
                </form>
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
