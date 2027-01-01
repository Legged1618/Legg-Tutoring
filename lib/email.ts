import { Resend } from "resend";
import { formatWhen } from "@/lib/format";
import { consultationMeetingUrl } from "@/lib/consultationMeeting";

let resendClient: Resend | null = null;

// Lazily constructed, same reasoning as lib/stripe.ts: don't require the
// API key at build/import time, only when an email actually needs sending.
function getResend(): Resend {
  if (!resendClient) {
    if (!process.env.RESEND_API_KEY) {
      throw new Error("RESEND_API_KEY is not set.");
    }
    resendClient = new Resend(process.env.RESEND_API_KEY);
  }
  return resendClient;
}

function fromAddress(): string {
  return process.env.EMAIL_FROM || "Legg Tutoring <onboarding@resend.dev>";
}

type Outgoing = { to: string; subject: string; text: string };

/**
 * Resend's SDK doesn't throw when an email is refused (unverified sender,
 * bad address, rate limit): it returns { error }. Turn that into a thrown
 * error so callers' try/catch actually sees the failure and can report it.
 */
async function send(msg: Outgoing): Promise<void> {
  const { error } = await getResend().emails.send({ from: fromAddress(), ...msg });
  if (error) {
    throw new Error(`Resend refused the email to ${msg.to}: ${error.message}`);
  }
}

/**
 * Where tutor alert emails go: TUTOR_ALERT_EMAIL if set, otherwise the admin
 * login address (TUTOR_EMAIL). Set TUTOR_ALERT_EMAIL to "off" to stop them.
 */
export function tutorAlertAddress(): string | null {
  const raw = (process.env.TUTOR_ALERT_EMAIL || process.env.TUTOR_EMAIL || "").trim();
  if (!raw || raw.toLowerCase() === "off") return null;
  return raw;
}

export type ConsultationDetails = {
  id: string;
  fullName: string;
  email: string;
  phone?: string | null;
  subject?: string | null;
  notes?: string | null;
  scheduledAt: Date;
};


export async function sendConsultationConfirmationToClient(
  c: ConsultationDetails,
  origin: string
) {
  const when = formatWhen(c.scheduledAt);
  const cancelUrl = `${origin}/consultation/cancel/${c.id}`;
  const meetingUrl = consultationMeetingUrl();
  const joinText = meetingUrl
    ? `Join the video call here at the scheduled time:

${meetingUrl}

It works on a laptop, tablet or phone with a camera.`
    : "You'll get the video call link by email before the call. It works on a laptop, tablet or phone with a camera.";
  await send({
    to: c.email,
    subject: "Your free consultation is booked — Legg Tutoring",
    text: `Hi ${c.fullName},

Your free 15-minute consultation is confirmed for:

${when}

${joinText}

We'll cover what you're looking for help with and whether it's a good fit. If you need to cancel, use this link:

${cancelUrl}

Talk soon,
Legg Tutoring`,
  });
}

/** Alert to the tutor that someone booked a free consultation. */
export async function sendConsultationAlertToTutor(
  c: ConsultationDetails,
  origin: string,
  clientEmailProblem?: string
) {
  const to = tutorAlertAddress();
  if (!to) return;
  const meetingUrl = consultationMeetingUrl();
  const lines = [
    `${c.fullName} booked a free consultation for:`,
    "",
    formatWhen(c.scheduledAt),
    "",
    `Email: ${c.email}`,
    c.phone ? `Phone: ${c.phone}` : null,
    c.subject ? `Course: ${c.subject}` : null,
    c.notes ? `\nWhat's giving them trouble right now:\n${c.notes}\n` : null,
    "",
    meetingUrl
      ? `Video call: ${meetingUrl}`
      : "No video call link is set. Add CONSULTATION_MEETING_URL in Vercel and redeploy, or the client has no way to join.",
    clientEmailProblem
      ? `\nThe client's confirmation email did NOT send: ${clientEmailProblem}`
      : null,
    "",
    `Consultations tab: ${origin}/portal/admin`,
  ].filter((l): l is string => l !== null);
  await send({
    to,
    subject: `New consultation: ${c.fullName}, ${formatWhen(c.scheduledAt)}`,
    text: lines.join("\n"),
  });
}

export type SessionDetails = {
  id: string;
  scheduledAt: Date;
  durationMinutes: number;
  rateCents: number;
  clientName: string | null;
  clientEmail: string;
  clientPhone: string | null;
};

export async function sendSessionConfirmationToClient(s: SessionDetails, origin: string) {
  const when = formatWhen(s.scheduledAt);
  const roomUrl = `${origin}/portal/session/${s.id}`;
  await send({
    to: s.clientEmail,
    subject: "Your session is confirmed!",
    text: `Hello${s.clientName ? ` ${s.clientName}` : ""},

Your ${s.durationMinutes}-minute virtual tutoring session is confirmed and paid for:

${when}

At the scheduled time, sign in and join your session here. The Google Meet video call link appears 10 minutes before the start:

${roomUrl}

To cancel your session, sign in to your portal at any time.

See you then,
Legg Tutoring`,
  });
}


export async function sendNewMessageToClient(
  c: { clientName: string | null; clientEmail: string },
  origin: string
) {
  await send({
    to: c.clientEmail,
    subject: "You have a new message from Legg Tutoring",
    text: `Hello${c.clientName ? ` ${c.clientName}` : ""},

You have a new message from your tutor. Read and reply in your portal:

${origin}/portal/messages

Legg Tutoring`,
  });
}
