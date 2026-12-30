import Link from "next/link";
import { JOIN_OPENS_MINUTES_BEFORE, type JoinWindowState } from "@/lib/sessionMeeting";
import { TUTOR_TIMEZONE } from "@/lib/availability";

/**
 * The session join page body: a "Join on Google Meet" button once the join
 * window is open, or a notice saying when it opens. The tutor sees the
 * button any time, so he can start the call and set up the board early.
 */
export default function SessionRoom({
  heading,
  scheduledAt,
  durationMinutes,
  closedMessage,
  windowState,
  meetingUrl,
  isTutor,
  backHref,
  backLabel,
  tutorTools,
}: {
  heading: string;
  scheduledAt: Date;
  durationMinutes: number;
  /** Set when the booking can't be joined at all (cancelled, unpaid). */
  closedMessage: string | null;
  windowState: JoinWindowState;
  /** The Meet link, or null when it isn't set or not yet shown to this viewer. */
  meetingUrl: string | null;
  isTutor: boolean;
  backHref: string;
  backLabel: string;
  /** Tutor only: board and follow-up shortcuts under the join button. */
  tutorTools?: React.ReactNode;
}) {
  const when = scheduledAt.toLocaleString("en-US", {
    timeZone: TUTOR_TIMEZONE,
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });

  return (
    <div className="portal-shell wrap session-room">
      <div className="section-head">
        <h2>{heading}</h2>
        <p>
          {when} &middot; {durationMinutes} min
        </p>
      </div>

      {closedMessage ? (
        <p className="notice">{closedMessage}</p>
      ) : !isTutor && windowState === "early" ? (
        <p className="notice">
          The video call link appears here {JOIN_OPENS_MINUTES_BEFORE} minutes before the session
          begins. Come back to this page then to join.
        </p>
      ) : !isTutor && windowState === "ended" ? (
        <p className="notice">This session has ended.</p>
      ) : !meetingUrl ? (
        <p className="notice">
          {isTutor
            ? "No meeting link is set. Add your Google Meet link as SESSION_MEETING_URL in Vercel, then redeploy."
            : "Your video call link isn't ready yet. Please reload in a minute, or check your messages from your tutor."}
        </p>
      ) : (
        <div className="session-join">
          {isTutor && windowState !== "open" && (
            <p className="notice" style={{ marginTop: 0 }}>
              {windowState === "early"
                ? `The client sees the join link ${JOIN_OPENS_MINUTES_BEFORE} minutes before the start. You can open the call and set up your board now.`
                : "This session's join window has closed for the client."}
            </p>
          )}
          <a href={meetingUrl} target="_blank" rel="noopener noreferrer" className="btn btn-auto">
            Join on Google Meet
          </a>
          {isTutor ? (
            <p className="notice">
              Admit the student when they ask to join, then share your board window with
              &ldquo;Share screen&rdquo;. Export the board to PDF afterward if you want to send it.
            </p>
          ) : (
            <p className="notice">
              The call opens in a new tab and works on a laptop, tablet or phone. Click &ldquo;Ask
              to join&rdquo; and your tutor will let you in. Allow camera and microphone access
              when asked; headphones help prevent echo.
            </p>
          )}
        </div>
      )}

      {isTutor && tutorTools && <div className="session-tools">{tutorTools}</div>}

      <p style={{ textAlign: "center", marginTop: 20 }}>
        <Link href={backHref} className="cal-today-link">
          &larr; {backLabel}
        </Link>
      </p>
    </div>
  );
}
