import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Loading, guardSide } from "@/components/SideGuard";
import { PropertyPulse } from "@/components/owner/PropertyPulse";
import { FinancialsForm } from "@/components/owner/FinancialsForm";
import { getOwnerFinancials, getOwnerJobs, getOwnerProperties, getOwnerResidents } from "@/lib/owner-data";
import { propertyStats } from "@/lib/portfolio";
import { formatCents } from "@/lib/money";
import { statusLabel } from "@/config/repairs";

export default function Page({ params }: PageProps<"/owner/properties/[propertyId]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Property params={params} />
    </Suspense>
  );
}

const when = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" });

/** One property: status, units, and its repair history. Everything comes from the owner's own records. */
async function Property({ params }: { params: PageProps<"/owner/properties/[propertyId]">["params"] }) {
  const { propertyId } = await params;
  const { user, blocked } = await guardSide("owner");
  if (!user) return blocked;
  const [properties, allJobs, residents, finances] = await Promise.all([
    getOwnerProperties(),
    getOwnerJobs(),
    getOwnerResidents(),
    getOwnerFinancials(),
  ]);
  const p = properties.find((x) => x.id === propertyId);
  if (!p) notFound();
  const jobs = allJobs.filter((j) => j.property?.id === p.id);
  const mapLink = p.address
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.address)}`
    : null;
  const stats = propertyStats(p.units.map((u) => u.id), residents);
  const spent = jobs
    .filter((j) => j.status === "approved")
    .reduce((n, j) => n + j.total_cents, 0);
  return (
    <div className="flex flex-col gap-3.5 pt-2">
      <Link href="/owner/properties" className="text-[13px] font-bold text-accent">
        ‹ Properties
      </Link>
      <div className="flex flex-col gap-0.5">
        <span className="text-[11px] font-extrabold tracking-[2px] text-accent">PROPERTY</span>
        <h1 className="text-xl font-extrabold">{p.name}</h1>
        {p.area && <span className="text-[13px] text-text-2">{p.area}</span>}
        {p.address && <span className="text-[13px] text-text-2">{p.address}</span>}
        {mapLink && (
          <a href={mapLink} target="_blank" rel="noreferrer" className="mt-1 text-[13px] font-bold text-accent">
            Open in Maps ›
          </a>
        )}
      </div>

      <PropertyPulse jobs={jobs} label="PROPERTY PULSE" />

      <section className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[15px] font-extrabold">Units</h2>
          <span className="text-xs text-text-2">
            {stats.occupancyPct === null ? "" : `${stats.occupancyPct}% occupied · ${formatCents(stats.rentCents)}/mo`}
          </span>
        </div>
        {p.units.length === 0 && <span className="text-sm text-text-2">No units yet.</span>}
        {p.units.map((u) => {
          const open = jobs.filter((j) => j.unit?.label === u.label && !["approved", "refunded", "cancelled"].includes(j.status)).length;
          const res = residents.find((r) => r.unit_id === u.id && !r.moved_out_at);
          return (
            <div key={u.id} className="flex items-start justify-between gap-2 border-t border-border pt-2.5">
              <span className="flex flex-col gap-0.5">
                <span className="text-sm font-semibold">{u.label}</span>
                <span className="text-xs text-text-2">
                  {res
                    ? `${res.full_name} · ${formatCents(res.monthly_rent_cents)}/mo${res.lease_end ? ` · lease ends ${when(res.lease_end + "T12:00:00")}` : ""}`
                    : "Vacant"}
                </span>
              </span>
              <span className="shrink-0 text-xs text-text-2">
                {open === 0 ? "No open repairs" : `${open} open ${open === 1 ? "repair" : "repairs"}`}
              </span>
            </div>
          );
        })}
        <span className="text-xs text-text-3">Rent payments received show once payments are connected.</span>
      </section>

      <FinancialsForm propertyId={p.id} fin={finances[p.id] ?? null} />

      <section className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[15px] font-extrabold">Repair history</h2>
          <span className="text-xs text-text-2">Approved so far: {formatCents(spent)}</span>
        </div>
        {jobs.length === 0 && <span className="text-sm text-text-2">No repairs yet for this property.</span>}
        {jobs.map((j) => (
          <Link
            key={j.id}
            href={`/owner/request/${j.id}`}
            className="flex items-start justify-between gap-3 border-t border-border pt-2.5"
          >
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-sm font-bold">{j.title}</span>
              <span className="text-xs text-text-2">
                {[j.unit?.label, when(j.requested_at)].filter(Boolean).join(" · ")}
              </span>
            </span>
            <span className="flex shrink-0 flex-col items-end gap-0.5">
              <span className="text-sm font-extrabold">{formatCents(j.total_cents)}</span>
              <span className="text-[11px] font-bold text-text-2">{statusLabel[j.status]}</span>
            </span>
          </Link>
        ))}
      </section>
    </div>
  );
}
