import { Suspense } from "react";
import Link from "next/link";
import { Loading, guardSide } from "@/components/SideGuard";
import { getOwnerJobs, getOwnerProperties } from "@/lib/owner-data";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Properties />
    </Suspense>
  );
}

const open = new Set(["quoting", "awaiting_payment", "open", "accepted", "checked_in", "in_review", "disputed"]);

/** Properties tab: every property and its units, with how many repairs are open. */
async function Properties() {
  const { user, blocked } = await guardSide("owner");
  if (!user) return blocked;
  const [properties, jobs] = await Promise.all([getOwnerProperties(), getOwnerJobs()]);
  return (
    <div className="flex flex-col gap-3.5 pt-2">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-extrabold">Properties</h1>
        <p className="text-[13px] text-text-2">Your buildings and units.</p>
      </div>
      {properties.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface p-5 text-center text-sm text-text-2">
          No properties yet.
        </div>
      ) : (
        properties.map((p) => {
          const openJobs = jobs.filter((j) => j.property?.id === p.id && open.has(j.status)).length;
          return (
            <section key={p.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4">
              <Link href={`/owner/properties/${p.id}`} className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-base font-bold">{p.name} ›</span>
                  {p.area && <span className="text-[13px] text-text-2">{p.area}</span>}
                </div>
                <span className="shrink-0 rounded-full bg-accent/15 px-2.5 py-1 text-[11px] font-bold text-accent">
                  {openJobs === 0 ? "No open repairs" : `${openJobs} open ${openJobs === 1 ? "repair" : "repairs"}`}
                </span>
              </Link>
              {p.units.map((u) => (
                <div key={u.id} className="flex items-center justify-between gap-2.5 border-t border-border pt-2.5">
                  <span className="text-sm font-semibold">{u.label}</span>
                  <span className="text-xs text-text-3">Rent status later</span>
                </div>
              ))}
            </section>
          );
        })
      )}
    </div>
  );
}
