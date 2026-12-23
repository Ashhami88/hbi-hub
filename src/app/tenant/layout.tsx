import { Suspense } from "react";
import { SideShell } from "@/components/SideShell";
import { getCurrentUser } from "@/lib/auth";
import { tenantPortalMenu } from "@/config/tenant";
import { getTenantHome } from "@/lib/tenant-data";

export default function Layout({ children }: LayoutProps<"/tenant">) {
  return (
    <SideShell
      role="tenant"
      wideMenu={tenantPortalMenu}
      headerExtra={
        <Suspense fallback={null}>
          <UnitPill />
        </Suspense>
      }
    >
      {children}
    </SideShell>
  );
}

/** "Sample Property A1 · Unit 1" in the header (spec 3.4). */
async function UnitPill() {
  const user = await getCurrentUser();
  if (!user?.roles.includes("tenant")) return null;
  const home = await getTenantHome();
  if (!home) return null;
  // Full name, never cut off: the property on one line, the unit under it on phones.
  return (
    <span className="flex max-w-[150px] flex-col items-end rounded-xl border border-border bg-surface px-3 py-1.5 text-right text-xs leading-tight font-semibold lg:max-w-none lg:flex-row lg:gap-1 lg:rounded-full">
      <span>{home.property_name}</span>
      <span className="text-text-2 lg:text-text">
        <span className="hidden lg:inline">· </span>
        {home.unit_label}
      </span>
    </span>
  );
}
