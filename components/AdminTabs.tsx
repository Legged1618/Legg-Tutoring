import { createAdminClient } from "@/lib/supabase/server";
import AdminTabsNav from "@/components/AdminTabsNav";
import LiveRefresh from "@/components/LiveRefresh";
import AttentionBadge from "@/components/AttentionBadge";

/**
 * The admin section tabs, with counts for what's waiting on the tutor:
 * consultations still needing a Good fit / Not a fit call, and unread
 * client messages. Only rendered on tutor-gated pages, so it also keeps
 * every admin page fresh without a reload.
 *
 * Grouped as: Hub (start here), the schedule (Calendar, Consultations,
 * Sessions), people (Messages, Clients), then Flyers and Activity.
 */
export default async function AdminTabs() {
  const admin = createAdminClient();
  const [{ count: pendingConsultations }, { count: unreadMessages }] = await Promise.all([
    admin
      .from("consultations")
      .select("id", { count: "exact", head: true })
      .eq("outcome", "pending")
      .eq("status", "scheduled"),
    admin
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("sender", "client")
      .is("read_at", null),
  ]);

  return (
    <>
      <LiveRefresh seconds={20} />
      <AttentionBadge count={(pendingConsultations ?? 0) + (unreadMessages ?? 0)} />
      <AdminTabsNav
        tabs={[
          { href: "/portal/admin/hub", label: "Hub", group: "home" },
          { href: "/portal/admin/calendar", label: "Calendar", group: "schedule" },
          { href: "/portal/admin", label: "Consultations", count: pendingConsultations ?? 0, group: "schedule" },
          { href: "/portal/admin/sessions", label: "Sessions", group: "schedule" },
          { href: "/portal/admin/messages", label: "Messages", count: unreadMessages ?? 0, group: "people" },
          { href: "/portal/admin/clients", label: "Clients", group: "people" },
          { href: "/portal/admin/flyers", label: "Flyers", group: "more" },
          { href: "/portal/admin/notifications", label: "Activity", group: "more" },
        ]}
      />
    </>
  );
}
