import { Suspense } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { Loading, guardSide } from "@/components/SideGuard";
import { Checklist } from "@/components/tenant/Checklist";
import { bigButton } from "@/components/tenant/bits";
import { formatCents } from "@/lib/money";
import { getTenantHome } from "@/lib/tenant-data";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Setup />
    </Suspense>
  );
}

/** Startup checklist after the first sign-in (spec 3.8 item 3). */
async function Setup() {
  const { user, blocked } = await guardSide("tenant");
  if (!user) return blocked;
  const home = await getTenantHome();
  if (!home) {
    return (
      <section className="flex flex-col gap-3 pt-6">
        <h2 className="text-xl font-extrabold">
          Your home isn&apos;t set up yet
        </h2>
        <p className="text-sm text-text-2">
          HBI hasn&apos;t linked this account to a unit. Call or email HBI and
          they&apos;ll fix it.
        </p>
      </section>
    );
  }

  if (home.setup_done_at) {
    return (
      <div className="flex flex-col gap-3.5 pt-1">
        <div className="flex flex-col items-center gap-2 pt-6 pb-1 text-center">
          <div className="flex size-[60px] items-center justify-center rounded-full bg-good">
            <Check aria-hidden size={30} strokeWidth={3} className="text-bg" />
          </div>
          <h2 className="text-xl font-extrabold">You&apos;re all set</h2>
          <span className="text-[13px] text-text-2">
            Welcome home, {home.full_name}.
          </span>
        </div>
        <Link href="/tenant" className={bigButton}>
          Go to Home
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3.5 pt-1">
      <div className="flex flex-col gap-1">
        <h2 className="text-[22px] font-extrabold">
          Welcome, {home.full_name}
        </h2>
        <span className="text-[13px] text-text-2">
          Three quick steps and you&apos;re set up.
        </span>
      </div>
      <Checklist
        done={{
          details: !!home.details_confirmed_at,
          notices: !!home.notices_set_at,
          emergency: !!home.emergency_seen_at,
        }}
        details={{
          name: home.full_name,
          email: home.email,
          home: `${home.property_name} · ${home.unit_label}`,
          rent: formatCents(home.monthly_rent_cents),
          due: String(home.due_day),
        }}
      />
      <Link
        href="/tenant"
        className="text-center text-sm font-semibold text-text-2"
      >
        Finish later
      </Link>
    </div>
  );
}
