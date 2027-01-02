"use client";

import { useEffect, useState } from "react";
import { groupSlotsByDay } from "@/lib/slotDisplay";
import { CAMPUSES } from "@/lib/campusCourses";

// Special values for the school dropdown, besides the campus ids.
const OTHER_COLLEGE = "other-college";
const HIGH_SCHOOL = "high-school";
const NOT_IN_SCHOOL = "not-in-school";
// Special value for the course dropdown.
const OTHER_COURSE = "other";

/**
 * One line for the tutor, e.g. "Virginia Tech · MATH 2204 Multivariable Calculus".
 * Every part is optional, so this leaves out whatever the student skipped.
 */
function describeCourse(school: string, otherSchool: string, course: string, otherCourse: string) {
  const campus = CAMPUSES.find((c) => c.id === school);
  const typed = otherCourse.trim();
  let schoolText = "";
  let courseText = typed;
  if (campus) {
    schoolText = campus.name;
    const picked = campus.courses.find(([code]) => code === course);
    courseText = picked ? `${picked[0]} ${picked[1]}` : course === OTHER_COURSE ? typed : "";
  } else if (school === OTHER_COLLEGE) {
    schoolText = otherSchool.trim() || "Another college";
  } else if (school === HIGH_SCHOOL) {
    schoolText = "High school";
  } else if (school === NOT_IN_SCHOOL) {
    schoolText = "Not in school";
  }
  return [schoolText, courseText].filter(Boolean).join(" · ");
}

type SlotsResponse = {
  slots: string[];
  timezone: string;
  durationMinutes: number;
};

export default function ConsultationBooking() {
  const [data, setData] = useState<SlotsResponse | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [school, setSchool] = useState("");
  const [otherSchool, setOtherSchool] = useState("");
  const [course, setCourse] = useState("");
  const [otherCourse, setOtherCourse] = useState("");
  const [challenges, setChallenges] = useState("");
  const [status, setStatus] = useState<"idle" | "submitting" | "error" | "done">("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [booked, setBooked] = useState<{ when: string; meetingUrl: string | null } | null>(null);

  async function loadSlots() {
    try {
      const res = await fetch("/api/consultations/slots");
      if (!res.ok) throw new Error("failed");
      const json: SlotsResponse = await res.json();
      setData(json);
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }

  useEffect(() => {
    loadSlots();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setStatus("submitting");
    setErrorMessage("");

    const res = await fetch("/api/consultations/book", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName,
        email,
        subject: describeCourse(school, otherSchool, course, otherCourse),
        notes: challenges,
        scheduledAt: selected,
      }),
    });

    const json = await res.json();

    if (!res.ok) {
      setStatus("error");
      setErrorMessage(json.error ?? "Something went wrong. Please try again.");
      if (res.status === 409) {
        setSelected(null);
        loadSlots();
      }
      return;
    }

    setBooked({ when: selected, meetingUrl: json.meetingUrl ?? null });
    setStatus("done");
  }

  if (status === "done") {
    const when = booked
      ? new Date(booked.when).toLocaleString("en-US", {
          timeZone: data?.timezone,
          weekday: "long",
          month: "long",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
          timeZoneName: "short",
        })
      : null;
    return (
      <div className="notice success" style={{ textAlign: "left" }}>
        <p style={{ margin: 0 }}>
          <strong>You&apos;re booked{when ? ` for ${when}` : ""}!</strong> A confirmation is on its
          way to your email.
        </p>
        {booked?.meetingUrl ? (
          <p style={{ margin: "10px 0 0" }}>
            At that time, join the video call here:{" "}
            <a href={booked.meetingUrl} target="_blank" rel="noopener noreferrer">
              {booked.meetingUrl}
            </a>
            . You can also find it in your portal once you sign in.
          </p>
        ) : (
          <p style={{ margin: "10px 0 0" }}>The video call link will be emailed to you before the call.</p>
        )}
      </div>
    );
  }

  if (loadError) {
    return (
      <p className="notice error">
        Couldn&apos;t load available times right now. Please email
        ed@leggtutoring.com to set up a call.
      </p>
    );
  }

  if (!data) {
    return <p className="notice">Loading available times&hellip;</p>;
  }

  if (data.slots.length === 0) {
    return (
      <p className="notice">
        Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do
        eiusmod tempor incididunt ut labore et dolore magna aliqua.
      </p>
    );
  }

  const days = groupSlotsByDay(data.slots, data.timezone);
  const selectedCampus = CAMPUSES.find((c) => c.id === school);

  return (
    <div className="slot-picker">
      {!selected ? (
        <div className="slot-days">
          {days.map(([day, isoSlots]) => (
            <div className="slot-day" key={day}>
              <h4>{day}</h4>
              <div className="slot-buttons">
                {isoSlots.map((iso) => (
                  <button
                    key={iso}
                    type="button"
                    className="slot-btn"
                    onClick={() => setSelected(iso)}
                  >
                    {new Date(iso).toLocaleTimeString("en-US", {
                      timeZone: data.timezone,
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <>
          <p className="notice" style={{ textAlign: "left", marginBottom: 14 }}>
            {new Date(selected).toLocaleString("en-US", {
              timeZone: data.timezone,
              weekday: "long",
              month: "long",
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
              timeZoneName: "short",
            })}{" "}
            &middot; {data.durationMinutes} min &middot;{" "}
            <button
              type="button"
              onClick={() => setSelected(null)}
              style={{
                background: "none",
                border: "none",
                textDecoration: "underline",
                cursor: "pointer",
                font: "inherit",
                color: "inherit",
                padding: 0,
              }}
            >
              change time
            </button>
          </p>
          <form onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="fullName">Name</label>
              <input
                id="fullName"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="school">
                Where are you in school? <span className="field-optional">(optional)</span>
              </label>
              <select
                id="school"
                value={school}
                onChange={(e) => {
                  setSchool(e.target.value);
                  setCourse("");
                }}
              >
                <option value="">
                  Choose one
                </option>
                {CAMPUSES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
                <option value={OTHER_COLLEGE}>Another college or university</option>
                <option value={HIGH_SCHOOL}>High school</option>
                <option value={NOT_IN_SCHOOL}>Not in school right now</option>
              </select>
            </div>
            {school === OTHER_COLLEGE && (
              <div className="field">
                <label htmlFor="otherSchool">Which school?</label>
                <input
                  id="otherSchool"
                  maxLength={120}
                  value={otherSchool}
                  onChange={(e) => setOtherSchool(e.target.value)}
                />
              </div>
            )}
            {selectedCampus && (
              <div className="field">
                <label htmlFor="course">Which course?</label>
                <select
                  id="course"
                  value={course}
                  onChange={(e) => setCourse(e.target.value)}
                >
                  <option value="">
                    Choose your course
                  </option>
                  {selectedCampus.courses.map(([code, title]) => (
                    <option key={code} value={code}>
                      {code} &middot; {title}
                    </option>
                  ))}
                  <option value={OTHER_COURSE}>Something else</option>
                </select>
              </div>
            )}
            {school && (!selectedCampus || course === OTHER_COURSE) && (
              <div className="field">
                <label htmlFor="otherCourse">
                  {school === HIGH_SCHOOL
                    ? "Which class?"
                    : school === NOT_IN_SCHOOL
                      ? "What do you want to work on?"
                      : "Which course?"}
                </label>
                <input
                  id="otherCourse"
                  maxLength={120}
                  placeholder={
                    school === HIGH_SCHOOL
                      ? "e.g. Algebra 2, AP Calculus AB, SAT math"
                      : school === NOT_IN_SCHOOL
                        ? "e.g. a placement test, brushing up before a class"
                        : "e.g. MATH 151, Calculus II"
                  }
                  value={otherCourse}
                  onChange={(e) => setOtherCourse(e.target.value)}
                />
              </div>
            )}
            <div className="field">
              <label htmlFor="challenges">
                What&apos;s giving you trouble right now? <span className="field-optional">(optional)</span>
              </label>
              <textarea
                id="challenges"
                rows={4}
                maxLength={2000}
                placeholder="A topic that isn't clicking, a homework set, an exam coming up... Anything that helps me prepare for the call."
                value={challenges}
                onChange={(e) => setChallenges(e.target.value)}
              />
            </div>
            <button className="btn" type="submit" disabled={status === "submitting"}>
              {status === "submitting" ? "Booking..." : "Confirm free intro call"}
            </button>
          </form>
          {status === "error" && <p className="notice error">{errorMessage}</p>}
        </>
      )}
    </div>
  );
}
