import { Suspense } from "react";
import Link from "next/link";
import { Loading, guardSide } from "@/components/SideGuard";
import { RepairsPills, StatusText, tenantCard } from "@/components/tenant/bits";
import { issueLabel, when } from "@/config/repairs";
import { repairStatus, ticket } from "@/config/tenant";
import {
  getTenantJobs,
  getTenantReports,
  mergeRepairs,
} from "@/lib/tenant-data";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <RepairHistory />
    </Suspense>
  );
}

/** Repair history (spec 3.4): tap an order to see what was done. */
async function RepairHistory() {
  const { user, blocked } = await guardSide("tenant");
  if (!user) return blocked;
  const [reports, jobs] = await Promise.all([
    getTenantReports(),
    getTenantJobs(),
  ]);
  const repairs = mergeRepairs(reports, jobs, issueLabel);

  return (
    <div className="flex flex-col gap-3.5 pt-1">
      <RepairsPills active="history" />
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-extrabold">Repair history</h2>
        <span className="text-[13px] text-text-2">
          {repairs.length
            ? "Tap an order to see what was done."
            : "Nothing yet. Problems you report show here."}
        </span>
      </div>
      {repairs.map((r) => (
        <Link
          key={r.key}
          href={`/tenant/repairs/${r.key}`}
          className={tenantCard}
        >
          <span className="flex items-center justify-between gap-2.5">
            <span className="min-w-0 truncate text-[15px] font-extrabold">
              {r.title}
            </span>
            <StatusText {...repairStatus(r)} />
          </span>
          <span className="text-xs text-text-2">
            {[
              ticket(r.ticket_no) && `Ticket ${ticket(r.ticket_no)}`,
              when(r.started_at),
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </Link>
      ))}
    </div>
  );
}
