import Link from "next/link";
import { Headset, Ticket } from "lucide-react";
import { SignOutButton } from "@/components/SideGuard";
import { teamTabsForUser } from "@/components/team/StaffOnly";
import { getSide } from "@/config/sides";
import type { CurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** Today for the Support role: two real counts and a plain list of what this person can open. */
export async function SupportToday({ user }: { user: CurrentUser }) {
  const first = user.fullName.split(" ")[0] || "there";
  const db = await createClient();
  const [open, live] = await Promise.all([
    db.rpc("tickets_list", { p_department: null }),
    db.rpc("tickets_list", { p_department: "people_support" }),
  ]);
  const tabs = new Set(teamTabsForUser(user));
  const opens = (getSide("team")?.tabs ?? []).filter((t) => t.id !== "today" && tabs.has(t.id));
  return (
    <div className="flex flex-col gap-3.5 pt-2">
      <div className="flex flex-col gap-[3px]">
        <h2 className="text-[22px] font-extrabold">Welcome back, {first}</h2>
        <span className="text-[13px] text-text-2">You are on the Support team.</span>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <Link href="/team/tickets" className="flex flex-col gap-1 rounded-2xl border border-border bg-surface p-3.5">
          <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-[1px] text-text-2">
            <Ticket aria-hidden size={14} className="text-accent" /> OPEN TICKETS
          </span>
          <span className="text-[26px] leading-none font-extrabold">{(open.data ?? []).length}</span>
        </Link>
        <Link href="/team/live" className="flex flex-col gap-1 rounded-2xl border border-border bg-surface p-3.5">
          <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-[1px] text-text-2">
            <Headset aria-hidden size={14} className="text-warn" /> IN LIVE SUPPORT
          </span>
          <span className="text-[26px] leading-none font-extrabold text-warn">{(live.data ?? []).length}</span>
        </Link>
      </div>
      <div className="flex flex-col gap-1.5 rounded-2xl border border-border bg-surface p-4">
        <span className="text-[11px] font-bold tracking-[1px] text-text-2">WHAT YOU CAN OPEN</span>
        {opens.length === 0 ? (
          <span className="text-[13px] text-text-2">Nothing yet. Ask an Admin to add you to a department.</span>
        ) : (
          <span className="text-[13px] leading-relaxed">
            {opens.map((t) => (t.id === "applications" ? "Applications (view only)" : t.label)).join(" · ")}
          </span>
        )}
        <span className="text-xs text-text-3">No money, jobs, approvals or team settings.</span>
      </div>
      <div className="mt-4">
        <SignOutButton />
      </div>
    </div>
  );
}
