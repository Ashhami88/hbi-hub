import { getSide, type AppRole, type Tab } from "@/config/sides";
import { AppHeader } from "./AppHeader";
import { NotificationBell } from "@/components/jobs/NotificationBell";
import { Suspense } from "react";
import {
  BottomTabs,
  BottomTabsView,
  SideMenu,
  SideMenuView,
  TopTabs,
  TopTabsView,
} from "./SideTabs";

/**
 * The frame every side shares: header, tabs, and the screen in between.
 * It holds no private data, so it can show instantly; each screen inside
 * checks who is signed in before showing anything.
 */
export function SideShell({
  role,
  headerExtra,
  wideMenu,
  wideFill = false,
  topTabs,
  menu,
  children,
}: {
  role: AppRole;
  /** Small extra in the header, like the owner's plan chip. */
  headerExtra?: React.ReactNode;
  /**
   * Web portal menu. When given, wide screens (computers) get a left menu and
   * a wider page; phones look exactly as before, with the bottom tabs.
   */
  wideMenu?: Tab[];
  /** Let the page use all the room next to the left menu (Owner and Pro), not the narrow reading column. */
  wideFill?: boolean;
  /** Replaces the top pill row (the Control center shows only the tabs a team role may open). */
  topTabs?: React.ReactNode;
  /** Replaces the left menu built from wideMenu (the Control center's menu depends on the team role). */
  menu?: React.ReactNode;
  children: React.ReactNode;
}) {
  const side = getSide(role)!;
  const header = (
    <div className="flex items-center gap-2">
      {role !== "agent" && (
        <Suspense fallback={null}>
          <NotificationBell />
        </Suspense>
      )}
      {headerExtra}
    </div>
  );
  const bottom = side.tabStyle === "bottom" && (
    <Suspense fallback={<BottomTabsView role={role} />}>
      <BottomTabs role={role} />
    </Suspense>
  );
  const hubLook = role === "pro" || role === "owner" || role === "team";
  if (wideMenu || menu) {
    return (
      <div
        className={`mx-auto flex min-h-dvh w-full max-w-[390px] flex-col lg:max-w-[1120px] lg:px-6 ${hubLook ? "hub" : ""}`}
      >
        <div className={hubLook ? "" : "lg:border-b lg:border-border"}>
          {hubLook ? (
            <AppHeader
              title={role === "owner" ? "Owner Portal" : side.title}
              extra={header}
              hub
              showTheme={role !== "owner"}
              skylineSrc="/images/owner-skyline.jpg"
            />
          ) : (
            <AppHeader title={side.title} extra={header} />
          )}
        </div>
        {/* Phones keep the top pills; computers use the left menu instead. */}
        {side.tabStyle === "top" && topTabs && (
          <div className="lg:hidden">{topTabs}</div>
        )}
        <div className="flex flex-1 lg:gap-8 lg:pt-6">
          {menu ?? (
            <Suspense fallback={<SideMenuView role={role} tabs={wideMenu!} />}>
              <SideMenu role={role} tabs={wideMenu!} />
            </Suspense>
          )}
          <main
            className={`flex min-w-0 flex-1 flex-col px-5 ${hubLook ? "pb-[calc(2.5rem+env(safe-area-inset-bottom))] lg:pb-6" : "pb-6"} lg:px-0 ${menu || wideFill ? "" : "lg:max-w-[760px]"}`}
          >
            {children}
          </main>
        </div>
        {bottom && (
          <div className={`lg:hidden ${hubLook ? "" : "sticky bottom-0"}`}>{bottom}</div>
        )}
      </div>
    );
  }
  return (
    <div
      className={`mx-auto flex min-h-dvh w-full max-w-[390px] flex-col ${hubLook ? "hub" : ""}`}
    >
      <AppHeader
        title={role === "owner" ? "Owner Portal" : side.title}
        extra={header}
        hub={hubLook}
        showTheme={role !== "owner"}
        skylineSrc={role === "owner" || role === "pro" || role === "team" ? "/images/owner-skyline.jpg" : undefined}
      />
      {side.tabStyle === "top" &&
        (topTabs ?? (
          <Suspense fallback={<TopTabsView role={role} />}>
            <TopTabs role={role} />
          </Suspense>
        ))}
      <main className="flex flex-1 flex-col px-5 pb-[calc(2.5rem+env(safe-area-inset-bottom))]">{children}</main>
      {bottom}
    </div>
  );
}
