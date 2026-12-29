/**
 * Flyer QR tracking. Each printed flyer's QR code points at /f/<code>
 * (for example /f/vt). That route logs the scan, remembers the code in a
 * cookie for FLYER_COOKIE_DAYS, and sends the visitor on to the homepage.
 * If they book a free consultation while the cookie is set, the
 * consultation is tagged with that code, which is how the admin Flyers
 * tab connects scans to consultations and then to paid sessions.
 */
export const FLYER_SOURCE_COOKIE = "lt_src";
export const FLYER_VISITOR_COOKIE = "lt_vid";
export const FLYER_COOKIE_DAYS = 30;

/** Lowercase letters, digits and dashes, up to 40 characters; otherwise null. */
export function cleanFlyerCode(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const code = raw.trim().toLowerCase();
  return /^[a-z0-9][a-z0-9-]{0,39}$/.test(code) ? code : null;
}
