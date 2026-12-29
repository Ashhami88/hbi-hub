import { SideShell } from "@/components/SideShell";
import { getSide } from "@/config/sides";

export default function Layout({ children }: LayoutProps<"/pro">) {
  return (
    <SideShell role="pro" wideMenu={getSide("pro")!.tabs} wideFill>
      {children}
    </SideShell>
  );
}
