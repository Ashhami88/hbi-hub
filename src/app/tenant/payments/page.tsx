import { Suspense } from "react";
import { Loading, guardSide } from "@/components/SideGuard";
import { RentCard } from "@/components/tenant/RentCard";
import { tenantCard } from "@/components/tenant/bits";
import { getTenantHome } from "@/lib/tenant-data";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Payments />
    </Suspense>
  );
}

/** Payments (web portal menu). Rent is paid in Hemlane for now (founder's decision 2026-12-17). */
async function Payments() {
  const { user, blocked } = await guardSide("tenant");
  if (!user) return blocked;
  const home = await getTenantHome();
  return (
    <div className="flex flex-col gap-3.5 pt-1">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-extrabold">Payments</h2>
        <span className="text-[13px] text-text-2">
          Rent is paid in Hemlane for now.
        </span>
      </div>
      {home ? (
        <RentCard rentCents={home.monthly_rent_cents} dueDay={home.due_day} />
      ) : (
        <div className={tenantCard}>
          <span className="text-[15px] font-bold">
            Your home isn&apos;t set up yet
          </span>
        </div>
      )}
      <div className={tenantCard}>
        <span className="text-[15px] font-bold">Payment history</span>
        <span className="text-[13px] text-text-2">
          Receipts and past payments are in Hemlane. They&apos;ll show here once
          rent moves into HBI Hub.
        </span>
      </div>
    </div>
  );
}
