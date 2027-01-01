import { notFound, redirect } from "next/navigation";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { joinWindowState, sessionMeetingUrl } from "@/lib/sessionMeeting";
import Link from "next/link";
import SessionRoom from "@/components/SessionRoom";
import BoardButtons from "@/components/BoardButtons";

export default async function SessionRoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/portal/login");
  }

  const isTutor = Boolean(process.env.TUTOR_EMAIL && user.email === process.env.TUTOR_EMAIL);

  const admin = createAdminClient();
  const { data: session } = await admin
    .from("sessions")
    .select("*, clients(full_name, email, auth_user_id)")
    .eq("id", id)
    .maybeSingle();

  const client = session?.clients as {
    full_name: string | null;
    email: string;
    auth_user_id: string | null;
  } | null;

  // Only the client who booked it (or the tutor) can see a session's room.
  if (!session || (!isTutor && client?.auth_user_id !== user.id)) {
    notFound();
  }

  const clientLabel = client?.full_name || client?.email || "Client";
  const scheduledAt = new Date(session.scheduled_at);
  const windowState = joinWindowState(scheduledAt, session.duration_minutes);
  const closedMessage =
    session.status === "pending_payment"
      ? "This session isn't paid yet, so it can't be joined."
      : session.status === "scheduled" || session.status === "completed"
        ? null
        : "This session was cancelled, so it can't be joined.";

  // The client only gets the link inside their own join window.
  const meetingUrl = !closedMessage && (isTutor || windowState === "open") ? sessionMeetingUrl() : null;

  return (
    <SessionRoom
      heading={isTutor ? `Session with ${clientLabel}` : "Your tutoring session"}
      scheduledAt={scheduledAt}
      durationMinutes={session.duration_minutes}
      closedMessage={closedMessage}
      windowState={windowState}
      meetingUrl={meetingUrl}
      isTutor={isTutor}
      backHref={isTutor ? "/portal/admin/hub" : "/portal"}
      backLabel={isTutor ? "Back to the hub" : "Back to your sessions"}
      tutorTools={
        isTutor ? (
          <>
            <BoardButtons student={clientLabel} showExport />
            <Link href={`/portal/admin/messages?c=${session.client_id}`} className="btn btn-secondary btn-auto btn-sm">
              Message
            </Link>
            <Link href={`/portal/admin/clients/${session.client_id}#files`} className="btn btn-secondary btn-auto btn-sm">
              Upload PDF
            </Link>
          </>
        ) : null
      }
    />
  );
}
