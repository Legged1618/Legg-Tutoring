import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { launchSpace } from "@/lib/lessonspace";
import SessionRoom from "@/components/SessionRoom";
import { TUTOR_NAME } from "@/lib/tutor";
import { TUTOR_TIMEZONE } from "@/lib/availability";

/**
 * A practice session room for the tutor: the same Lessonspace room and
 * page a real paid session uses, without booking or paying, and without
 * signing in separately as a client. No booking row is created.
 *
 * ?view=tutor (default) opens it as the tutor (leader). ?view=student
 * opens the same room as a pretend student, with the client's page
 * wording, so both sides can be tried at once in two tabs or devices.
 *
 * The room id changes each day, so the board starts blank daily.
 * Time spent in it counts toward Lessonspace usage hours like any session.
 */
export default async function TestRoomPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const { view } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/portal/login");
  }

  const isTutor = Boolean(process.env.TUTOR_EMAIL && user.email === process.env.TUTOR_EMAIL);
  if (!isTutor) {
    return (
      <div className="portal-shell wrap">
        <p className="notice error">This page is only for the tutor account.</p>
      </div>
    );
  }

  const asStudent = view === "student";
  const day = new Date().toLocaleDateString("en-CA", { timeZone: TUTOR_TIMEZONE });
  const spaceId = `admin-test-room-${day}`;
  const spaceName = "Legg Tutoring: Test session";

  const [clientUrl, studentUrl] = await Promise.all([
    launchSpace({
      spaceId,
      spaceName,
      user: asStudent
        ? { id: "test-student", name: "Test Student", leader: false }
        : { id: "tutor", name: TUTOR_NAME, email: user.email, leader: true },
    }),
    // A direct student link for a phone or another computer, which needs no sign-in.
    asStudent
      ? Promise.resolve(null)
      : launchSpace({
          spaceId,
          spaceName,
          user: { id: "test-student-device", name: "Test Student (device)", leader: false },
        }),
  ]);

  return (
    <>
      <div className="portal-shell wrap" style={{ paddingBottom: 0 }}>
        <div className="notice" style={{ marginTop: 0 }}>
          <strong>Test session.</strong>{" "}
          {asStudent
            ? "You're seeing the room the way a client does. Nothing here is booked or billed to anyone."
            : "This is a practice room just for you. Nothing is booked or charged, and no client can see it."}{" "}
          {asStudent ? (
            <Link href="/portal/admin/test-room">Switch to the tutor view</Link>
          ) : (
            <>
              To see the student&apos;s side at the same time,{" "}
              <a href="/portal/admin/test-room?view=student" target="_blank" rel="noopener noreferrer">
                open the student view in a new tab
              </a>
              {studentUrl && (
                <>
                  {" "}
                  or open{" "}
                  <a href={studentUrl} target="_blank" rel="noopener noreferrer">
                    this student link
                  </a>{" "}
                  on your phone or another computer (copy it with right-click, no sign-in needed)
                </>
              )}
              . The board resets each day. Time in the room counts toward your Lessonspace hours.
            </>
          )}
        </div>
      </div>
      <SessionRoom
        heading={asStudent ? "Your tutoring session" : "Test session"}
        scheduledAt={new Date()}
        durationMinutes={60}
        closedMessage={null}
        windowState="open"
        clientUrl={clientUrl}
        isTutor={!asStudent}
        backHref={asStudent ? "/portal/admin/test-room" : "/portal/admin/sessions"}
        backLabel={asStudent ? "Back to the tutor view" : "Back to sessions"}
      />
    </>
  );
}
