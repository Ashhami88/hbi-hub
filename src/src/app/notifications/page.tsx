import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Bell, Check } from "lucide-react";
import { markAllNotificationsRead } from "@/app/notifications/actions";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

type Notification = {
  id: string;
  job_id: string;
  job_title: string;
  event_type: "message" | "status";
  from_status: string | null;
  to_status: string | null;
  created_at: string;
  read_at: string | null;
};

export default function NotificationsPage() {
  return (
    <Suspense fallback={<main className="mx-auto w-full max-w-2xl px-5 py-6 text-sm text-text-2">Loading notifications…</main>}>
      <NotificationContent />
    </Suspense>
  );
}

async function NotificationContent() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  const role = user.teamRole && ["admin", "operations"].includes(user.teamRole)
    ? "team"
    : user.roles.includes("tenant")
      ? "tenant"
      : user.roles.includes("pro")
        ? "pro"
        : user.roles.includes("owner")
          ? "owner"
          : null;
  if (!role) return <main className="mx-auto max-w-xl p-6">No job notifications for this account.</main>;

  const db = await createClient();
  const { data } = await db.rpc("my_job_notifications", { p_limit: 100 });
  const items = (data ?? []) as Notification[];
  const linkFor = (jobId: string) => {
    if (role === "tenant") return `/tenant/repairs/j-${jobId}`;
    if (role === "pro") return `/pro/job/${jobId}`;
    if (role === "owner") return `/owner/request/${jobId}`;
    return "/team/jobs";
  };
  const labelFor = (item: Notification) =>
    item.event_type === "message"
      ? `New job message · ${item.job_title}`
      : `${statusLabel(item.to_status)} · ${item.job_title}`;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-5 py-6">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold">Notifications</h1>
          <p className="text-sm text-text-2">Job messages and status changes</p>
        </div>
        {items.some((item) => !item.read_at) && (
          <form action={markAllNotificationsRead}>
            <button className="rounded-xl border border-border px-3 py-2 text-xs font-bold">Mark all read</button>
          </form>
        )}
      </header>
      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-surface p-8 text-center">
          <Bell aria-hidden="true" size={22} className="text-text-2" />
          <p className="font-bold">You&apos;re all caught up</p>
          <p className="text-sm text-text-2">New job messages and updates will show here.</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((item) => (
            <li key={item.id}>
              <Link
                href={linkFor(item.job_id)}
                className={`flex items-start gap-3 rounded-2xl border p-4 ${item.read_at ? "border-border bg-surface" : "border-accent/40 bg-accent/5"}`}
              >
                <span className="mt-0.5 text-accent"><Check aria-hidden="true" size={17} /></span>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-sm font-bold">{labelFor(item)}</span>
                  <span className="text-xs text-text-2">{new Date(item.created_at).toLocaleString()}</span>
                </span>
                {!item.read_at && <span className="mt-1 h-2 w-2 rounded-full bg-accent" aria-label="Unread" />}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

function statusLabel(status: string | null) {
  if (!status) return "Job updated";
  return status.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}
