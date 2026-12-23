import { Suspense } from "react";
import { Loading } from "@/components/SideGuard";
import { AddResidentForm } from "@/components/team/ResidentForms";
import { ResidentList } from "@/components/team/ResidentList";
import { guardTeamTab } from "@/components/team/StaffOnly";
import type { ResidentRow } from "@/config/residents";
import { createClient } from "@/lib/supabase/server";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Residents />
    </Suspense>
  );
}

type Raw = Omit<ResidentRow, "building" | "unit"> & {
  unit: { label: string; property: { name: string } | null } | null;
};

/** Residents (spec 3.6): Add a resident, then the full list with filters and who needs help. */
async function Residents() {
  const { user, blocked } = await guardTeamTab("residents");
  if (!user) return blocked;

  const now = new Date().toISOString();
  const db = await createClient();
  const [units, residents] = await Promise.all([
    db
      .from("units")
      .select("id, label, property:properties(name)")
      .order("label"),
    db
      .from("residents")
      .select(
        "id, full_name, email, monthly_rent_cents, due_day, created_at, signed_up_at, details_confirmed_at, notices_set_at, emergency_seen_at, setup_done_at, unit:units(label, property:properties(name))",
      )
      .is("moved_out_at", null)
      .order("created_at", { ascending: false }),
  ]);
  const unitChoices = (
    (units.data ?? []) as unknown as {
      id: string;
      label: string;
      property: { name: string } | null;
    }[]
  )
    .filter((u) => u.property?.name !== TEST_PLACE)
    .map((u) => ({
      id: u.id,
      label: `${u.property?.name ?? "Property"} · ${u.label}`,
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
  const rows: ResidentRow[] = ((residents.data ?? []) as unknown as Raw[])
    .filter((r) => r.unit?.property?.name !== TEST_PLACE)
    .map(({ unit, ...r }) => ({
      ...r,
      building: unit?.property?.name ?? "Property",
      unit: unit?.label ?? "",
    }));

  return (
    <div className="flex flex-col gap-3 pt-2">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-extrabold">Residents</h2>
        <span className="text-[13px] text-text-2">
          Tenants get accounts by invite only.
        </span>
      </div>
      <AddResidentForm units={unitChoices} />
      <ResidentList rows={rows} nowIso={now} />
    </div>
  );
}

const TEST_PLACE = "Automated test property";
