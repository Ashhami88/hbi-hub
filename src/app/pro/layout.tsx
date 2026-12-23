import { SideShell } from "@/components/SideShell";

export default function Layout({ children }: LayoutProps<"/pro">) {
  return <SideShell role="pro">{children}</SideShell>;
}
