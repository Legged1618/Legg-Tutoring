import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import AdminTabs from "@/components/AdminTabs";
import BoardButtons from "@/components/BoardButtons";
import LauncherSetup from "@/components/LauncherSetup";
import { CONSULTATION_DURATION_MINUTES } from "@/lib/availability";
import { consultationMeetingUrl } from "@/lib/consultationMeeting";
import { sessionMeetingUrl } from "@/lib/sessionMeeting";
import { isPushConfigured } from "@/lib/push";
import { formatDay, formatShort, formatTime } from "@/lib/format";
import { messagePreview } from "@/lib/messages";

const LOOKAHEAD_DAYS = 7;
const MISSING_PDF_LOOKBACK_DAYS = 14;

type Booking = {
  key: string;
  kind: "session" | "consultation";
  start: Date;
  end: Date;
  name: string;
  clientId: string | null;
  detail: string;
  roomHref: string | null;
  meetingUrl: string | null;
};

type Todo = { key: string; title: string; detail: string; href: string; action: string };

/**
 * The tutor's home base: what's next (with the Meet room and board one
 * click away), what's waiting on him, the week ahead, setup checks and
 * shortcuts. Everything else in the admin portal is a click from here.
 */
export default async function AdminHubPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/portal/login");

  const isTutor = Boolean(process.env.TUTOR_EMAIL && user.email === process.env.TUTOR_EMAIL);
  if (!isTutor) {
    return (
      <div className="portal-shell wrap">
        <p className="notice error">This page is only for the tutor account.</p>
      </div>
    );
  }

  const admin = createAdminClient();
  const now = new Date();
  const from = new Date(now.getTime() - 3 * 3600000).toISOString();
  const until = new Date(now.getTime() + LOOKAHEAD_DAYS * 86400000).toISOString();
  const pdfSince = new Date(now.getTime() - MISSING_PDF_LOOKBACK_DAYS * 86400000).toISOString();

  const [
    { data: sessions },
    { data: consultations },
    { data: pendingOutcomes },
    { data: unread },
    { data: recentSessions },
    { count: pushDevices },
    { data: clients },
  ] = await Promise.all([
    admin
      .from("sessions")
      .select("id, client_id, scheduled_at, duration_minutes, clients(full_name, email)")
      .eq("status", "scheduled")
      .gte("scheduled_at", from)
      .lt("scheduled_at", until)
      .order("scheduled_at", { ascending: true }),
    admin
      .from("consultations")
      .select("id, full_name, email, subject, scheduled_at")
      .eq("status", "scheduled")
      .gte("scheduled_at", from)
      .lt("scheduled_at", until)
      .order("scheduled_at", { ascending: true }),
    admin
      .from("consultations")
      .select("id, full_name, scheduled_at")
      .eq("status", "scheduled")
      .eq("outcome", "pending")
      .lt("scheduled_at", now.toISOString())
      .order("scheduled_at", { ascending: true }),
    admin
      .from("messages")
      .select("client_id, body, created_at")
      .eq("sender", "client")
      .is("read_at", null)
      .order("created_at", { ascending: false }),
    admin
      .from("sessions")
      .select("id, client_id, scheduled_at, duration_minutes, clients(full_name, email)")
      .in("status", ["scheduled", "completed"])
      .gte("scheduled_at", pdfSince)
      .lt("scheduled_at", now.toISOString())
      .order("scheduled_at", { ascending: false }),
    admin.from("push_subscriptions").select("id", { count: "exact", head: true }),
    admin.from("clients").select("id, email, full_name"),
  ]);

  const clientByEmail = new Map(((clients ?? []) as Record<string, any>[]).map((c) => [String(c.email).toLowerCase(), c]));
  const clientName = new Map(((clients ?? []) as Record<string, any>[]).map((c) => [c.id, c.full_name || c.email]));
  const sessionMeet = sessionMeetingUrl();
  const consultMeet = consultationMeetingUrl();

  const bookings: Booking[] = [
    ...((sessions ?? []) as Record<string, any>[]).map((s) => {
      const start = new Date(s.scheduled_at);
      return {
        key: `s-${s.id}`,
        kind: "session" as const,
        start,
        end: new Date(start.getTime() + s.duration_minutes * 60000),
        name: s.clients?.full_name || s.clients?.email || "Client",
        clientId: s.client_id,
        detail: `${s.duration_minutes} min session`,
        roomHref: `/portal/session/${s.id}`,
        meetingUrl: sessionMeet,
      };
    }),
    ...((consultations ?? []) as Record<string, any>[]).map((c) => {
      const start = new Date(c.scheduled_at);
      return {
        key: `c-${c.id}`,
        kind: "consultation" as const,
        start,
        end: new Date(start.getTime() + CONSULTATION_DURATION_MINUTES * 60000),
        name: c.full_name,
        clientId: clientByEmail.get(String(c.email).toLowerCase())?.id ?? null,
        detail: `Free ${CONSULTATION_DURATION_MINUTES} min consultation${c.subject ? ` · ${c.subject}` : ""}`,
        roomHref: null,
        meetingUrl: consultMeet,
      };
    }),
  ]
    .filter((b) => b.end.getTime() > now.getTime())
    .sort((a, b) => a.start.getTime() - b.start.getTime());

  const next = bookings[0] ?? null;
  const later = bookings.slice(1);
  const minutesToNext = next ? Math.round((next.start.getTime() - now.getTime()) / 60000) : 0;
  const nextLabel = !next
    ? ""
    : minutesToNext <= 0
      ? "Happening now"
      : minutesToNext < 60
        ? `Starts in ${minutesToNext} min`
        : minutesToNext < 24 * 60
          ? `In ${Math.floor(minutesToNext / 60)} h ${minutesToNext % 60} min`
          : formatDay(next.start);

  // Sessions that already happened with no PDF uploaded for them.
  // (If the session-files table isn't there yet, skip this check.)
  const recent = (recentSessions ?? []) as Record<string, any>[];
  let missingPdf: Record<string, any>[] = [];
  if (recent.length > 0) {
    const { data: files, error } = await admin
      .from("session_files")
      .select("session_id")
      .in("session_id", recent.map((s) => s.id));
    if (!error) {
      const withFile = new Set(((files ?? []) as Record<string, any>[]).map((f) => f.session_id));
      missingPdf = recent.filter(
        (s) => !withFile.has(s.id) && new Date(s.scheduled_at).getTime() + s.duration_minutes * 60000 < now.getTime()
      );
    }
  }

  const unreadByClient = new Map<string, { count: number; latest: string }>();
  for (const m of (unread ?? []) as Record<string, any>[]) {
    const entry = unreadByClient.get(m.client_id);
    if (entry) entry.count += 1;
    else unreadByClient.set(m.client_id, { count: 1, latest: m.body ? messagePreview(m.body, null, 80) : "Sent a PDF" });
  }

  const todos: Todo[] = [
    ...[...unreadByClient.entries()].map(([clientId, u]) => ({
      key: `m-${clientId}`,
      title: `${clientName.get(clientId) || "Client"} sent ${u.count === 1 ? "a message" : `${u.count} messages`}`,
      detail: u.latest,
      href: `/portal/admin/messages?c=${clientId}`,
      action: "Reply",
    })),
    ...((pendingOutcomes ?? []) as Record<string, any>[]).map((c) => ({
      key: `o-${c.id}`,
      title: `Mark ${c.full_name}'s consultation`,
      detail: `Was ${formatShort(new Date(c.scheduled_at))}. Good fit or Not a fit?`,
      href: "/portal/admin",
      action: "Review",
    })),
    ...missingPdf.map((s) => ({
      key: `f-${s.id}`,
      title: `Upload the board PDF for ${s.clients?.full_name || s.clients?.email || "a client"}`,
      detail: `Session on ${formatShort(new Date(s.scheduled_at))}`,
      href: `/portal/admin/clients/${s.client_id}#files`,
      action: "Upload",
    })),
  ];

  // Group the rest of the week by day.
  const days = new Map<string, Booking[]>();
  for (const b of later) {
    const day = formatDay(b.start);
    days.set(day, [...(days.get(day) ?? []), b]);
  }
  const todayLabel = formatDay(now);

  const pushReady = isPushConfigured();
  const setupMeet = Boolean(sessionMeet);
  const setupPush = pushReady && (pushDevices ?? 0) > 0;

  return (
    <div className="portal-shell wrap">
      <AdminTabs />

      <div className="hub-head">
        <div>
          <span className="next-card-eyebrow">{todayLabel}</span>
          <h2>Hub</h2>
        </div>
        <div className="row-actions">
          {sessionMeet && (
            <a href={sessionMeet} target="_blank" rel="noopener noreferrer" className="btn btn-auto btn-sm">
              Open Meet room
            </a>
          )}
          <BoardButtons student="" hint={false} />
        </div>
      </div>

      <div className="hub-grid">
        <section className="hub-card hub-next">
          <span className="next-card-eyebrow">Up next</span>
          {next ? (
            <>
              <strong className="hub-next-name">
                {next.clientId ? <Link href={`/portal/admin/clients/${next.clientId}`}>{next.name}</Link> : next.name}
              </strong>
              <span className="next-card-time">
                {formatTime(next.start)}
                {formatDay(next.start) === todayLabel ? " today" : `, ${formatDay(next.start)}`} &middot; {next.detail}
              </span>
              <span className={`hub-countdown${minutesToNext <= 15 ? " soon" : ""}`}>{nextLabel}</span>
              <div className="next-card-actions">
                <BoardButtons student={next.name} meetingUrl={next.meetingUrl} size="md" />
              </div>
              <div className="hub-links">
                {next.roomHref && <Link href={next.roomHref}>Session page</Link>}
                {next.clientId && <Link href={`/portal/admin/messages?c=${next.clientId}`}>Message</Link>}
                {next.clientId && <Link href={`/portal/admin/clients/${next.clientId}#notes`}>Notes</Link>}
                {next.clientId && <Link href={`/portal/admin/clients/${next.clientId}#files`}>Files</Link>}
              </div>
              {!next.meetingUrl && (
                <p className="meta hub-warn">
                  No Meet link is set, so there&apos;s no Start session button. See Setup below.
                </p>
              )}
            </>
          ) : (
            <span className="next-card-time">Nothing booked in the next {LOOKAHEAD_DAYS} days.</span>
          )}
        </section>

        <section className="hub-card">
          <span className="next-card-eyebrow">Needs you {todos.length > 0 && <span className="tab-count">{todos.length}</span>}</span>
          {todos.length === 0 ? (
            <p className="hub-clear">You&apos;re all caught up.</p>
          ) : (
            <ul className="todo-list">
              {todos.map((t) => (
                <li key={t.key}>
                  <div>
                    <strong>{t.title}</strong>
                    <div className="meta">{t.detail}</div>
                  </div>
                  <Link href={t.href} className="btn btn-secondary btn-auto btn-sm">
                    {t.action}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="hub-grid">
        <section className="hub-card hub-week">
          <span className="next-card-eyebrow">Coming up this week</span>
          {days.size === 0 && <p className="meta">Nothing else booked.</p>}
          {[...days.entries()].map(([day, list]) => (
            <div key={day} className="hub-day">
              <h4>{day === todayLabel ? "Today" : day}</h4>
              <ul>
                {list.map((b) => (
                  <li key={b.key}>
                    <span className="hub-time">{formatTime(b.start)}</span>
                    <span className={`hub-kind ${b.kind}`}>{b.kind === "session" ? "Session" : "Consult"}</span>
                    <span className="hub-who">
                      {b.clientId ? <Link href={`/portal/admin/clients/${b.clientId}`}>{b.name}</Link> : b.name}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <p className="hub-more">
            <Link href="/portal/admin/calendar">Full calendar &rarr;</Link>
          </p>
        </section>

        <div className="hub-side">
          <section className="hub-card">
            <span className="next-card-eyebrow">Shortcuts</span>
            <div className="shortcut-grid">
              <Link href="/portal/admin/calendar#time-off" className="shortcut">Block time off</Link>
              <Link href="/portal/admin/messages" className="shortcut">Messages</Link>
              <Link href="/portal/admin/clients" className="shortcut">Clients and files</Link>
              <Link href="/portal/admin/sessions" className="shortcut">All sessions</Link>
              <Link href="/portal/admin/notifications" className="shortcut">Activity log</Link>
              <Link href="/portal/admin/flyers" className="shortcut">Flyer scans</Link>
              <a href="https://meet.google.com" target="_blank" rel="noopener noreferrer" className="shortcut external">Google Meet</a>
              <a href="https://dashboard.stripe.com/payments" target="_blank" rel="noopener noreferrer" className="shortcut external">Stripe payments</a>
              <a href="https://supabase.com/dashboard" target="_blank" rel="noopener noreferrer" className="shortcut external">Supabase</a>
              <a href="https://vercel.com/dashboard" target="_blank" rel="noopener noreferrer" className="shortcut external">Vercel</a>
            </div>
          </section>

          <section className="hub-card">
            <span className="next-card-eyebrow">Setup</span>
            <ul className="setup-list">
              <li className={`setup-item${setupMeet ? " done" : ""}`}>
                <span className="setup-check" aria-hidden="true">{setupMeet ? "✓" : "!"}</span>
                <div>
                  <strong>Google Meet link</strong>
                  <div className="meta">
                    {setupMeet
                      ? "Set. Clients see it on their session page during the join window."
                      : "Not set. Add your Meet link as CONSULTATION_MEETING_URL in Vercel and redeploy."}
                  </div>
                </div>
              </li>
              <li className={`setup-item${setupPush ? " done" : ""}`}>
                <span className="setup-check" aria-hidden="true">{setupPush ? "✓" : "!"}</span>
                <div>
                  <strong>Desktop alerts</strong>
                  <div className="meta">
                    {setupPush ? (
                      `On for ${pushDevices} device${pushDevices === 1 ? "" : "s"}.`
                    ) : !pushReady ? (
                      "The alert keys aren't set in Vercel yet."
                    ) : (
                      <>
                        Off everywhere. <Link href="/portal/admin/notifications">Turn them on</Link> to hear about bookings and messages.
                      </>
                    )}
                  </div>
                </div>
              </li>
              <LauncherSetup />
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
