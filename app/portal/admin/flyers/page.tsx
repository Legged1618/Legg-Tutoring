import { redirect } from "next/navigation";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import AdminTabs from "@/components/AdminTabs";
import { formatShort } from "@/lib/format";
import { FLYER_COOKIE_DAYS } from "@/lib/flyers";

type Row = {
  code: string;
  scans: number;
  scanners: Set<string>;
  lastScan: string | null;
  consultations: number;
  goodFit: number;
  emails: Set<string>;
  payingClients: number;
  revenueCents: number;
};

const dollars = (cents: number) =>
  (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });

const pct = (n: number, d: number) => (d ? `${Math.round((100 * n) / d)}%` : "–");

export default async function AdminFlyersPage() {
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

  const admin = createAdminClient();
  const [{ data: scans, error: scansError }, { data: consultations }] = await Promise.all([
    admin.from("flyer_scans").select("code, visitor_id, scanned_at").limit(20000),
    admin
      .from("consultations")
      .select("email, source, outcome, status")
      .not("source", "is", null),
  ]);

  const rows = new Map<string, Row>();
  const rowFor = (code: string) => {
    let row = rows.get(code);
    if (!row) {
      row = {
        code,
        scans: 0,
        scanners: new Set(),
        lastScan: null,
        consultations: 0,
        goodFit: 0,
        emails: new Set(),
        payingClients: 0,
        revenueCents: 0,
      };
      rows.set(code, row);
    }
    return row;
  };

  for (const s of (scans ?? []) as { code: string; visitor_id: string | null; scanned_at: string }[]) {
    const row = rowFor(s.code);
    row.scans += 1;
    if (s.visitor_id) row.scanners.add(s.visitor_id);
    if (!row.lastScan || s.scanned_at > row.lastScan) row.lastScan = s.scanned_at;
  }

  // Each email is credited to the first flyer it booked a consultation through.
  const emailToCode = new Map<string, string>();
  for (const c of (consultations ?? []) as Record<string, any>[]) {
    const row = rowFor(c.source);
    if (c.status !== "cancelled") row.consultations += 1;
    if (c.outcome === "good_fit") row.goodFit += 1;
    const email = String(c.email).toLowerCase();
    row.emails.add(email);
    if (!emailToCode.has(email)) emailToCode.set(email, c.source);
  }

  if (emailToCode.size > 0) {
    const { data: clients } = await admin
      .from("clients")
      .select("id, email")
      .in("email", [...emailToCode.keys()]);
    const clientCode = new Map<string, string>();
    for (const c of (clients ?? []) as { id: string; email: string }[]) {
      const code = emailToCode.get(c.email.toLowerCase());
      if (code) clientCode.set(c.id, code);
    }
    if (clientCode.size > 0) {
      const { data: sessions } = await admin
        .from("sessions")
        .select("client_id, amount_paid_cents, refund_cents")
        .in("client_id", [...clientCode.keys()])
        .gt("amount_paid_cents", 0);
      const paying = new Set<string>();
      for (const s of (sessions ?? []) as Record<string, any>[]) {
        const row = rowFor(clientCode.get(s.client_id)!);
        row.revenueCents += (s.amount_paid_cents ?? 0) - (s.refund_cents ?? 0);
        if (!paying.has(s.client_id)) {
          paying.add(s.client_id);
          row.payingClients += 1;
        }
      }
    }
  }

  const list = [...rows.values()].sort((a, b) => b.scans - a.scans || a.code.localeCompare(b.code));
  const total = list.reduce(
    (t, r) => ({
      scans: t.scans + r.scans,
      scanners: t.scanners + r.scanners.size,
      consultations: t.consultations + r.consultations,
      goodFit: t.goodFit + r.goodFit,
      paying: t.paying + r.payingClients,
      revenue: t.revenue + r.revenueCents,
    }),
    { scans: 0, scanners: 0, consultations: 0, goodFit: 0, paying: 0, revenue: 0 }
  );

  return (
    <div className="portal-shell wrap">
      <AdminTabs />
      <div className="section-head">
        <h2>Flyers</h2>
        <p>
          QR scans from printed flyers, and how many of those people went on to book. A flyer gets
          credit for an intro call booked within {FLYER_COOKIE_DAYS} days of a scan on the same
          phone or browser.
        </p>
      </div>

      {scansError && (
        <p className="notice error">
          Flyer tracking isn&apos;t set up yet. Run supabase/migrations/2026-12-28-flyer-tracking.sql
          in the Supabase SQL editor.
        </p>
      )}

      {list.length === 0 ? (
        <p className="empty-state">No flyer scans yet.</p>
      ) : (
        <div className="flyer-table-wrap">
          <table className="flyer-table">
            <thead>
              <tr>
                <th>Flyer</th>
                <th>Scans</th>
                <th>People</th>
                <th>Intro calls</th>
                <th>Booked</th>
                <th>Good fit</th>
                <th>Paying clients</th>
                <th>Revenue</th>
                <th>Last scan</th>
              </tr>
            </thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.code}>
                  <td><code>{r.code}</code></td>
                  <td>{r.scans}</td>
                  <td>{r.scanners.size}</td>
                  <td>{r.consultations}</td>
                  <td>{pct(r.consultations, r.scanners.size)}</td>
                  <td>{r.goodFit}</td>
                  <td>{r.payingClients}</td>
                  <td>{dollars(r.revenueCents)}</td>
                  <td>{r.lastScan ? formatShort(new Date(r.lastScan)) : "–"}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>All flyers</td>
                <td>{total.scans}</td>
                <td>{total.scanners}</td>
                <td>{total.consultations}</td>
                <td>{pct(total.consultations, total.scanners)}</td>
                <td>{total.goodFit}</td>
                <td>{total.paying}</td>
                <td>{dollars(total.revenue)}</td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      <div className="section-head sub">
        <h3>Adding a flyer</h3>
        <p>
          Point the flyer&apos;s QR code at <code>https://www.leggtutoring.com/f/</code> followed by
          a short code of your choice, using lowercase letters, numbers and dashes (for example{" "}
          <code>/f/vt-library</code>). It shows up here after its first scan. &ldquo;People&rdquo;
          counts different phones or browsers, so one person scanning twice counts once.
        </p>
      </div>
    </div>
  );
}
