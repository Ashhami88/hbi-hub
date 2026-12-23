import { Suspense } from "react";
import { SideShell } from "@/components/SideShell";
import { getCurrentUser } from "@/lib/auth";
import { getOwnerSettings } from "@/lib/owner-data";

export default function Layout({ children }: LayoutProps<"/owner">) {
  return (
    <SideShell
      role="owner"
      headerExtra={
        <Suspense fallback={null}>
          <PlanChip />
        </Suspense>
      }
    >
      {children}
    </SideShell>
  );
}

/** "Standard plan" or "Premium plan" in the header (spec 3.3). */
async function PlanChip() {
  const user = await getCurrentUser();
  if (!user?.roles.includes("owner")) return null;
  const { plan } = await getOwnerSettings(user.id);
  return (
    <span className="rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-semibold">
      {plan === "premium" ? "Premium plan" : "Standard plan"}
    </span>
  );
}
