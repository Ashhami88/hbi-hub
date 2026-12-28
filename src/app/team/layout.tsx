import { cache, Suspense } from "react";
import { HideOnHome } from "@/components/HideOnHome";
import { SideShell } from "@/components/SideShell";
import { SideSwitch } from "@/components/SideSwitch";
import {
  SideMenu,
  SideMenuView,
  type TabBadges,
  TopTabs,
  TopTabsView,
} from "@/components/SideTabs";
import { getSide } from "@/config/sides";
import { teamTabsForUser } from "@/components/team/StaffOnly";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const teamTabs = getSide("team")!.tabs;

/** Control center: pills on phones, a left menu on computers. Both show only the tabs this role may open. */
export default function Layout({ children }: LayoutProps<"/team">) {
  return (
    <SideShell
      role="team"
      headerExtra={
        <Suspense fallback={null}>
          <SideSwitch to="agent" />
        </Suspense>
      }
      topTabs={
        <Suspense fallback={null}>
          <HideOnHome home="/team">
            <Suspense fallback={<TopTabsView role="team" only={[]} />}>
              <TeamTabs />
            </Suspense>
          </HideOnHome>
        </Suspense>
      }
      menu={
        <Suspense fallback={<SideMenuView role="team" tabs={[]} />}>
          <TeamMenu />
        </Suspense>
      }
    >
      {children}
    </SideShell>
  );
}

async function allowed() {
  const user = await getCurrentUser();
  return user?.teamRole ? teamTabsForUser(user) : [];
}

/** Leads waiting for a person, for the number on the Leads tab. Asked once per page; a failed count shows no number. */
const tabBadges = cache(async (): Promise<TabBadges> => {
  if (!(await allowed()).includes("leads")) return {};
  const db = await createClient();
  const { data } = await db.rpc("lead_alert_count");
  return { leads: Number(data ?? 0) };
});

/** Only the tabs this team member's role may open (spec 2.2). */
async function TeamTabs() {
  return (
    <TopTabs role="team" only={await allowed()} badges={await tabBadges()} />
  );
}

async function TeamMenu() {
  return (
    <SideMenu
      role="team"
      tabs={teamTabs}
      only={await allowed()}
      badges={await tabBadges()}
    />
  );
}
