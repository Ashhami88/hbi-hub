import { Suspense } from "react";
import { SideShell } from "@/components/SideShell";
import { SideSwitch } from "@/components/SideSwitch";

export default function Layout({ children }: LayoutProps<"/agent">) {
  return (
    <SideShell
      role="agent"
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
