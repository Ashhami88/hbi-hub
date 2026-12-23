import { Suspense } from "react";
import { Loading } from "@/components/SideGuard";
import { guardTeamTab } from "@/components/team/StaffOnly";
import { LeadButtons } from "@/components/team/LeadButtons";
import {
  leadClock,
  leadOutcomeLabels,
  leadStageLabels,
  type LeadStage,
} from "@/config/leads";
import { shortDate } from "@/config/tenant";
import { createClient } from "@/lib/supabase/server";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Leads />
    </Suspense>
  );
}

type Lead = {
  id: string;
  subject: string;
  renter_name: string | null;
  renter_phone: string | null;
  renter_email: string | null;
  listing: string | null;
  message: string;
  received_at: string;
  stage: LeadStage;
  needs_person_at: string;
  call_by: string;
  overdue: boolean;
  claimed_by_name: string | null;
  claimed_by_me: boolean;
  outcome: string | null;
};

const time = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/New_York",
  });

/** Leads (Admin and Leasing): Hemlane leads, sorted so the ones that need a person come first. */
async function Leads() {
  const { user, blocked } = await guardTeamTab("leads");
  if (!user) return blocked;
  const db = await createClient();
  const { data, error } = await db.rpc("leads_for_team");
  const leads = (data ?? []) as Lead[];
  const now = new Date();
  const groups: { title: string; items: Lead[] }[] = [
    { title: "Needs a person", items: leads.filter((l) => l.stage === "needs_person") },
    { title: "Claimed", items: leads.filter((l) => l.stage === "claimed") },
    { title: "Being nurtured by Hemlane", items: leads.filter((l) => l.stage === "nurturing") },
    {
      title: "Done",
      items: leads.filter((l) => l.stage === "showing_booked" || l.stage === "closed"),
    },
  ];

  return (
    <div className="flex flex-col gap-3 pt-2">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-extrabold">Leads</h2>
        <span className="text-[13px] text-text-2">
          New renters from Hemlane. Hemlane follows up first. A lead comes to
          you if no showing is booked within 1 hour. Claim it, then call within
          15 minutes.
        </span>
        <span className="text-xs text-text-3">
          Lease terms and property features are for licensed agents. You can
          call back, schedule a showing and forward questions.
        </span>
      </div>
      {error && (
        <span className="text-[13px] font-semibold text-warn">
          Leads could not load. Please refresh.
        </span>
      )}
      {!error && leads.length === 0 && (
        <span className="text-[13px] text-text-2">
          No leads yet. They show up here when Hemlane emails a new renter.
        </span>
      )}
      {groups
        .filter((g) => g.items.length > 0)
        .map((g) => (
          <div key={g.title} className="flex flex-col gap-2">
            <span className="pt-2 text-xs font-bold tracking-[1px] text-text-2">
              {g.title.toUpperCase()} · {g.items.length}
            </span>
            {g.items.map((l) => {
              const clock = leadClock(l, now);
              return (
                <div
                  key={l.id}
                  className={`flex flex-col gap-1.5 rounded-2xl border bg-surface p-4 ${l.overdue ? "border-warn" : "border-border"}`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <span className="text-[15px] font-bold">
                      {l.renter_name ?? "Renter (name not found)"}
                    </span>
                    <span
                      className={`shrink-0 text-xs font-bold ${l.overdue ? "text-warn" : l.stage === "needs_person" ? "text-accent" : "text-text-2"}`}
                    >
                      {l.stage === "closed" && l.outcome
                        ? leadOutcomeLabels[l.outcome]
                        : leadStageLabels[l.stage]}
                    </span>
                  </div>
                  <span className="text-xs text-text-2">
                    {[l.listing, `${shortDate(l.received_at)} ${time(l.received_at)}`]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                  {(l.renter_phone || l.renter_email) && (
                    <span className="flex flex-wrap gap-x-3 text-[13px]">
                      {l.renter_phone && (
                        <a className="font-bold text-accent" href={`tel:${l.renter_phone}`}>
                          {l.renter_phone}
                        </a>
                      )}
                      {l.renter_email && (
                        <a className="text-accent" href={`mailto:${l.renter_email}`}>
                          {l.renter_email}
                        </a>
                      )}
                    </span>
                  )}
                  {l.message && (
                    <details className="text-xs text-text-2">
                      <summary className="cursor-pointer">{l.subject || "Message"}</summary>
                      <p className="whitespace-pre-wrap pt-1">{l.message}</p>
                    </details>
                  )}
                  {clock && (
                    <span className={`text-xs font-semibold ${clock.late ? "text-warn" : "text-text-2"}`}>
                      {clock.text}
                    </span>
                  )}
                  {l.stage === "claimed" && (
                    <span className="text-xs text-text-2">
                      Claimed by {l.claimed_by_me ? "you" : (l.claimed_by_name || "a teammate")}
                    </span>
                  )}
                  <LeadButtons id={l.id} stage={l.stage} mine={l.claimed_by_me} />
                </div>
              );
            })}
          </div>
        ))}
    </div>
  );
}
