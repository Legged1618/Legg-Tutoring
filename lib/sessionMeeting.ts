import { consultationMeetingUrl } from "@/lib/consultationMeeting";

/**
 * Paid sessions run on the tutor's own Google Meet (or Zoom) room, with the
 * tutor sharing his digital blackboard (e.g. Xournal++) into the call.
 *
 * The link is set as SESSION_MEETING_URL, falling back to
 * CONSULTATION_MEETING_URL so one Meet room can serve both. It is never put
 * in emails: clients reach it only through /portal/session/<id>, signed in,
 * and only during their own join window. Meet also makes outside guests
 * "ask to join", so the tutor admits each student himself.
 */
export function sessionMeetingUrl(): string | null {
  const raw = process.env.SESSION_MEETING_URL?.trim();
  if (!raw) return consultationMeetingUrl();
  try {
    const url = new URL(raw);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

// The join link shows to the client this long before the start, and stays
// up this long after the scheduled end in case a session runs over.
export const JOIN_OPENS_MINUTES_BEFORE = 10;
export const JOIN_CLOSES_MINUTES_AFTER = 30;

export type JoinWindowState = "early" | "open" | "ended";

export function joinWindowState(scheduledAt: Date, durationMinutes: number, now = new Date()): JoinWindowState {
  const opensAt = scheduledAt.getTime() - JOIN_OPENS_MINUTES_BEFORE * 60000;
  const closesAt = scheduledAt.getTime() + (durationMinutes + JOIN_CLOSES_MINUTES_AFTER) * 60000;
  if (now.getTime() < opensAt) return "early";
  if (now.getTime() > closesAt) return "ended";
  return "open";
}
