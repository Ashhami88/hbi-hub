import { Suspense } from "react";
import { LogOut } from "lucide-react";
import { AskHbi } from "@/components/owner/AskHbi";
import { signOut } from "@/app/auth-actions";
import { SideMenu, SideMenuView } from "@/components/SideTabs";
import { createClient } from "@/lib/supabase/server";
import { getOwnerJobs, getOwnerTenantReports } from "@/lib/owner-data";
import { buildOwnerTickets, ownerTicketCounts } from "@/lib/owner-tickets";
import Link from "next/link";
import { SideShell } from "@/components/SideShell";
import { getCurrentUser } from "@/lib/auth";
import { getSide } from "@/config/sides";

/** Computer menu: the five phone tabs, plus Tickets (computers only, so the phone bar stays at five). */
const ownerTabs = getSide("owner")!.tabs;
const ownerWideMenu = [
  ...ownerTabs.filter((t) => t.id !== "money" && t.id !== "profile"),
  { id: "tickets", label: "Tickets", href: "/owner/tickets" },
  ...ownerTabs.filter((t) => t.id === "money" || t.id === "profile"),
];

export default function Layout({ children }: LayoutProps<"/owner">) {
  return (
    <SideShell
      role="owner"
      menu={
        <Suspense fallback={<SideMenuView role="owner" tabs={ownerWideMenu} footer={<SignOutRow />} />}>
          <OwnerMenu />
        </Suspense>
      }
      wideFill
      headerExtra={
        <Suspense fallback={null}>
          <ProfileCircle />
        </Suspense>
      }
    >
      {children}
      <Suspense fallback={null}>
        <AskHbiForOwners />
      </Suspense>
    </SideShell>
  );
}

/** Initials circle in the header; opens the Profile tab. */
async function ProfileCircle() {
  const user = await getCurrentUser();
  if (!user?.roles.includes("owner")) return null;
  const letters =
    user.fullName.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "?";
  return (
    <Link
      href="/owner/profile"
      aria-label="Open your profile"
      className="flex size-[38px] items-center justify-center rounded-full border border-border bg-surface text-[13px] font-extrabold text-accent"
    >
      {letters}
    </Link>
  );
}

/** The computer menu, with the number of open tickets on Tickets. A failed count shows no number. */
async function OwnerMenu() {
  const user = await getCurrentUser();
  if (!user?.roles.includes("owner")) return <SideMenuView role="owner" tabs={ownerWideMenu} footer={<SignOutRow />} />;
  let open = 0;
  try {
    await createClient();
    const [jobs, reports] = await Promise.all([getOwnerJobs(), getOwnerTenantReports()]);
    open = ownerTicketCounts(buildOwnerTickets(jobs, reports)).open;
  } catch {
    open = 0;
  }
  return <SideMenu role="owner" tabs={ownerWideMenu} badges={open > 0 ? { tickets: open } : {}} footer={<SignOutRow />} />;
}

/** Sign out, at the bottom of the computer menu. */
function SignOutRow() {
  return (
    <form action={signOut}>
      <button
        type="submit"
        className="flex h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-bold text-text-2 hover:text-text"
      >
        <LogOut aria-hidden size={19} strokeWidth={2} />
        Sign out
      </button>
    </form>
  );
}

/** The Ask HBI button, only for signed-in owners. */
async function AskHbiForOwners() {
  const user = await getCurrentUser();
  if (!user?.roles.includes("owner")) return null;
  return <AskHbi />;
}
