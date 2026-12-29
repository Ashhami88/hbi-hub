import { Suspense } from "react";
import { SideShell } from "@/components/SideShell";
import { SideMenu, SideMenuView } from "@/components/SideTabs";
import { getSide } from "@/config/sides";
import { getCurrentUser } from "@/lib/auth";
import { getMyJobs, getMyProblems } from "@/lib/pro-data";
import { buildProTickets, proTicketCounts } from "@/lib/pro-tickets";

/** Computer menu: the four phone tabs, plus Tickets (computers only, so the phone bar stays at four). */
const proTabs = getSide("pro")!.tabs;
const proWideMenu = [
  ...proTabs.filter((t) => t.id !== "money" && t.id !== "profile"),
  { id: "tickets", label: "Tickets", href: "/pro/tickets" },
  ...proTabs.filter((t) => t.id === "money" || t.id === "profile"),
];

export default function Layout({ children }: LayoutProps<"/pro">) {
  return (
    <SideShell
      role="pro"
      wideFill
      menu={
        <Suspense fallback={<SideMenuView role="pro" tabs={proWideMenu} />}>
          <ProMenu />
        </Suspense>
      }
    >
      {children}
    </SideShell>
  );
}

/** The computer menu, with the number of open tickets on Tickets. A failed count shows no number. */
async function ProMenu() {
  const user = await getCurrentUser();
  if (!user?.roles.includes("pro")) return <SideMenuView role="pro" tabs={proWideMenu} />;
  let open = 0;
  try {
    const [jobs, problems] = await Promise.all([getMyJobs(user.id), getMyProblems()]);
    open = proTicketCounts(buildProTickets(jobs, problems)).open;
  } catch {
    open = 0;
  }
  return <SideMenu role="pro" tabs={proWideMenu} badges={open > 0 ? { tickets: open } : {}} />;
}
