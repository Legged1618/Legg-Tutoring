import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import AdminTabs from "@/components/AdminTabs";
import MessageThread from "@/components/MessageThread";
import { fetchThread, markThreadRead, messagePreview } from "@/lib/messages";
import { formatShort } from "@/lib/format";

type Conversation = {
  clientId: string;
  name: string;
  preview: string;
  lastSender: string;
  lastAt: string;
  unread: number;
};

/**
 * The tutor's inbox: every conversation on the left, the open one on the
 * right (?c=<client id>). On a phone only one side shows at a time.
 */
export default async function AdminMessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ c?: string }>;
}) {
  const { c: selectedParam } = await searchParams;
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
  const [{ data }, { data: clients }] = await Promise.all([
    admin
      .from("messages")
      .select("id, client_id, sender, body, created_at, read_at")
      .order("created_at", { ascending: false })
      .limit(500),
    admin.from("clients").select("id, full_name, email").order("full_name", { ascending: true }),
  ]);

  const clientList = (clients ?? []) as { id: string; full_name: string | null; email: string }[];
  const nameFor = new Map(clientList.map((c) => [c.id, c.full_name || c.email]));

  // Newest-first rows, so the first one seen per client is its latest.
  const byClient = new Map<string, Conversation>();
  for (const m of (data ?? []) as Record<string, any>[]) {
    let convo = byClient.get(m.client_id);
    if (!convo) {
      convo = {
        clientId: m.client_id,
        name: nameFor.get(m.client_id) || "Client",
        preview: m.body ? messagePreview(m.body, null, 90) : "Sent a PDF",
        lastSender: m.sender,
        lastAt: m.created_at,
        unread: 0,
      };
      byClient.set(m.client_id, convo);
    }
    if (m.sender === "client" && !m.read_at) convo.unread += 1;
  }
  const conversations = [...byClient.values()];

  const selectedId = selectedParam && nameFor.has(selectedParam) ? selectedParam : null;
  const selected = selectedId ? clientList.find((c) => c.id === selectedId)! : null;

  let thread = null;
  if (selected) {
    const [messages, { data: sessions }] = await Promise.all([
      fetchThread(admin, selected.id),
      admin
        .from("sessions")
        .select("id, scheduled_at, duration_minutes")
        .eq("client_id", selected.id)
        .in("status", ["scheduled", "completed"])
        .order("scheduled_at", { ascending: false })
        .limit(20),
    ]);
    await markThreadRead(admin, selected.id, "tutor");
    // It's read now, so don't show it as unread in the list beside it.
    const convo = byClient.get(selected.id);
    if (convo) convo.unread = 0;
    thread = {
      messages,
      sessionOptions: ((sessions ?? []) as Record<string, any>[]).map((s) => ({
        id: s.id as string,
        label: `${formatShort(new Date(s.scheduled_at))} session`,
      })),
    };
  }

  const selfHref = selected ? `/portal/admin/messages?c=${selected.id}` : "/portal/admin/messages";
  const noConvoClients = clientList.filter((c) => !byClient.has(c.id));

  return (
    <div className="portal-shell wrap">
      <AdminTabs />

      <div className={`inbox${selected ? " has-selection" : ""}`}>
        <aside className="inbox-list" aria-label="Conversations">
          <div className="inbox-list-head">
            <h2>Messages</h2>
            <form action="/portal/admin/messages" method="get" className="inbox-new">
              <select name="c" defaultValue="" aria-label="Message a client" required>
                <option value="" disabled>
                  New message to...
                </option>
                {[...clientList.filter((c) => byClient.has(c.id)), ...noConvoClients].map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name || c.email}
                  </option>
                ))}
              </select>
              <button type="submit" className="btn btn-secondary btn-auto btn-sm">
                Open
              </button>
            </form>
          </div>

          {conversations.length === 0 && <p className="empty-state">No messages yet.</p>}
          {conversations.map((c) => (
            <Link
              href={`/portal/admin/messages?c=${c.clientId}`}
              className={`inbox-item${c.unread ? " unread" : ""}${c.clientId === selectedId ? " active" : ""}`}
              key={c.clientId}
              scroll={false}
            >
              <span className="inbox-avatar" aria-hidden="true">
                {c.name.trim().charAt(0).toUpperCase()}
              </span>
              <span className="inbox-item-text">
                <span className="inbox-item-top">
                  <strong>{c.name}</strong>
                  <span className="inbox-item-when">{formatShort(new Date(c.lastAt))}</span>
                </span>
                <span className="inbox-item-preview">
                  {c.lastSender === "tutor" ? "You: " : ""}
                  {c.preview}
                </span>
              </span>
              {c.unread > 0 && <span className="unread-dot">{c.unread}</span>}
            </Link>
          ))}
        </aside>

        <section className="inbox-pane">
          {selected && thread ? (
            <>
              <div className="inbox-pane-head">
                <Link href="/portal/admin/messages" className="inbox-back">
                  &larr; All
                </Link>
                <div>
                  <h3>{selected.full_name || selected.email}</h3>
                  <div className="meta">{selected.email}</div>
                </div>
                <div className="row-actions">
                  <Link href={`/portal/admin/clients/${selected.id}`} className="btn btn-secondary btn-auto btn-sm">
                    Client page
                  </Link>
                  <Link href={`/portal/admin/clients/${selected.id}#files`} className="btn btn-secondary btn-auto btn-sm">
                    Files
                  </Link>
                </div>
              </div>
              <MessageThread
                messages={thread.messages}
                viewer="tutor"
                action={`/api/clients/${selected.id}/messages?next=${encodeURIComponent(selfHref)}`}
                otherName={selected.full_name || "Client"}
                sessionOptions={thread.sessionOptions}
                clientId={selected.id}
                placeholder={`Message ${selected.full_name?.split(" ")[0] || "this client"}...`}
                emptyText="No messages yet. Say hello, or attach a PDF."
              />
            </>
          ) : (
            <div className="inbox-empty">
              <p>Pick a conversation, or start a new one from the menu.</p>
              <p className="meta">You can attach a PDF to any message. It also lands on the client&apos;s Session files page.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
