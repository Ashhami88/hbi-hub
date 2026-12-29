import { Suspense } from "react";
import { SideShell } from "@/components/SideShell";
import { SideSwitch } from "@/components/SideSwitch";
import { getSide } from "@/config/sides";

export default function Layout({ children }: LayoutProps<"/agent">) {
  return (
    <SideShell
      role="agent"
      wideMenu={getSide("agent")!.tabs}
      wideFill
      headerExtra={
        <Suspense fallback={null}>
          <SideSwitch to="team" />
        </Suspense>
      }
    >
      {children}
    </SideShell>
  );
}
