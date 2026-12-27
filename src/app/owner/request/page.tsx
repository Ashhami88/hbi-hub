import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Loading, guardSide } from "@/components/SideGuard";
import { RequestFlow } from "@/components/owner/RequestFlow";
import { statusLabel } from "@/config/repairs";
import { formatCents } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import {
  getOwnerJobs,
  getOwnerProperties,
  getOwnerSettings,
  getRepairPricing,
} from "@/lib/owner-data";

export default function Page(props: PageProps<"/owner/request">) {
  return (
    <Suspense fallback={<Loading />}>
      <RequestTab searchParams={props.searchParams} />
    </Suspense>
  );
}

/** Request tab: the 3-step request flow, then the owner's repairs (spec 3.3: no Repairs tab). */
async function RequestTab({
  searchParams,
}: {
  searchParams: PageProps<"/owner/request">["searchParams"];
}) {
  const { user, blocked } = await guardSide("owner");
  if (!user) return blocked;
  const { pro } = await searchParams;
  const requestedPro =
    typeof pro === "string" && pro ? await networkProName(pro) : null;
  const [properties, settings, pricing, jobs] = await Promise.all([
    getOwnerProperties(),
    getOwnerSettings(user.id),
    getRepairPricing(),
    getOwnerJobs(),
  ]);

  const needsYou = jobs.filter((j) => ["awaiting_payment", "quoting", "in_review"].includes(j.status)).length;

  return (
    <div className="flex flex-col gap-6 pt-2">
      <Link
        href="/owner/requests"
        className="flex items-center justify-between gap-3 rounded-2xl border border-accent/60 bg-surface px-4 py-3.5"
      >
        <span className="flex flex-col gap-0.5">
          <span className="text-[11px] font-extrabold tracking-[1.4px] text-accent">COMMAND CENTER</span>
          <span className="text-[15px] font-extrabold">
            {needsYou > 0 ? `${needsYou} ${needsYou === 1 ? "request needs" : "requests need"} you` : "Track all your requests live"}
          </span>
          <span className="text-xs text-text-2">Status, photos, messages and notices in one place</span>
        </span>
        <ChevronRight aria-hidden size={18} className="shrink-0 text-accent" />
      </Link>
      <RequestFlow
        properties={properties}
        plan={settings.plan}
        prices={pricing.prices}
        feePercent={pricing.feePercent}
        quoteHours={pricing.quoteHours}
        autoApproveLimitCents={settings.autoApproveLimitCents}
        requestedPro={requestedPro}
      />
      <Link
        href="/owner/network"
        className="flex items-center justify-between gap-3 rounded-[14px] border border-border bg-surface px-3.5 py-3"
      >
        <span className="flex flex-col gap-0.5">
          <span className="text-[15px] font-bold">Browse the HBI Network</span>
          <span className="text-xs text-text-2">
            See pros rated by owners who hired them, and request one.
          </span>
        </span>
        <ChevronRight aria-hidden size={16} className="shrink-0 text-text-2" />
      </Link>
      {jobs.length > 0 && (
        <section className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-[11px] font-bold tracking-[1.2px] text-text-2">
              YOUR REPAIRS
            </h2>
            <Link href="/owner/requests" className="text-[12px] font-bold text-accent">
              Command center ›
            </Link>
          </div>
          {jobs.map((j) => (
            <Link
              key={j.id}
              href={`/owner/request/${j.id}`}
              className="flex items-center justify-between gap-3 rounded-[14px] border border-border bg-surface px-3.5 py-3"
            >
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-[15px] font-bold">
                  {j.title}
                </span>
                <span className="truncate text-xs text-text-2">
                  {[j.property?.name, j.unit?.label]
                    .filter(Boolean)
                    .join(" · ")}{" "}
                  · {statusLabel[j.status]}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-1 text-sm font-bold">
                {j.total_cents > 0 ? formatCents(j.total_cents) : "Quotes"}
                <ChevronRight aria-hidden size={16} className="text-text-2" />
              </span>
            </Link>
          ))}
        </section>
      )}
    </div>
  );
}

/** The requested pro's name, only if they're on the HBI Network. */
async function networkProName(id: string) {
  const db = await createClient();
  const { data } = await db.rpc("network_pros");
  const p = ((data ?? []) as { user_id: string; full_name: string }[]).find(
    (x) => x.user_id === id,
  );
  return p ? { id: p.user_id, name: p.full_name } : null;
}
