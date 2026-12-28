import { Suspense } from "react";
import { Loading } from "@/components/SideGuard";
import { guardTeamTab } from "@/components/team/StaffOnly";
import { ApplicationButtons } from "@/components/team/ApplicationButtons";
import { shortDate } from "@/config/tenant";
import { createClient } from "@/lib/supabase/server";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Applications />
    </Suspense>
  );
}

type App = {
  id: string;
  role: "owner" | "pro" | "agent";
  full_name: string;
  email: string;
  phone: string;
  trade: string;
  service_area: string;
  license_number: string;
  property_note: string;
  status: "pending" | "approved" | "declined";
  created_at: string;
};

const roleLabel = { owner: "Owner", pro: "Pro", agent: "Agent" } as const;

/** Applications (Admin only): people who signed up as an Owner, Pro or Agent, waiting for HBI. */
async function Applications() {
  const { user, blocked } = await guardTeamTab("applications");
  if (!user) return blocked;
  const canDecide = user.teamRole === "admin" || user.fullAccess;
  const db = await createClient();
  const { data } = await db
    .from("applications")
    .select(
      "id, role, full_name, email, phone, trade, service_area, license_number, property_note, status, created_at",
    )
    .order("created_at", { ascending: false });
  const all = (data ?? []) as App[];
  const waiting = all.filter((a) => a.status === "pending");
  const done = all.filter((a) => a.status !== "pending");

  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-[17px] font-extrabold">
        Waiting for you ({waiting.length})
      </h2>
      {waiting.length === 0 && (
        <p className="text-[13px] text-text-2">No new applications.</p>
      )}
      {waiting.map((a) => (
        <div
          key={a.id}
          className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4"
        >
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[15px] font-bold">{a.full_name}</span>
            <span className="text-xs font-bold text-accent">
              {roleLabel[a.role]}
            </span>
          </div>
          <span className="text-[13px] text-text-2">
            {a.email} · {a.phone}
          </span>
          {a.role === "pro" && (
            <span className="text-[13px]">
              {a.trade} · {a.service_area}
            </span>
          )}
          {a.role === "agent" && (
            <span className="text-[13px]">License {a.license_number}</span>
          )}
          {a.role === "owner" && a.property_note && (
            <span className="text-[13px]">{a.property_note}</span>
          )}
          <span className="text-xs text-text-3">
            Applied {shortDate(a.created_at)}
          </span>
          {canDecide ? (
            <ApplicationButtons id={a.id} />
          ) : (
            <span className="text-[12px] text-text-2">
              Only an Admin can approve or decline.
            </span>
          )}
        </div>
      ))}
      {done.length > 0 && (
        <>
          <h2 className="mt-2 text-[15px] font-extrabold">Decided</h2>
          {done.map((a) => (
            <div
              key={a.id}
              className="flex items-baseline justify-between gap-2 rounded-xl border border-border px-3.5 py-2.5 text-[13px]"
            >
              <span>
                {a.full_name} · {roleLabel[a.role]}
              </span>
              <span className="font-bold text-text-2">
                {a.status === "approved" ? "Approved" : "Declined"}
              </span>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
