import { SideShell } from "@/components/SideShell";

export default function Layout({ children }: LayoutProps<"/owner">) {
  return (
    <SideShell
      role="owner"
    >
      {children}
    </SideShell>
  );
}
