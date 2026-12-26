import { Suspense } from "react";
import Link from "next/link";
import { SideShell } from "@/components/SideShell";
import { getCurrentUser } from "@/lib/auth";

export default function Layout({ children }: LayoutProps<"/owner">) {
  return (
    <SideShell
      role="owner"
      headerExtra={
        <Suspense fallback={null}>
          <ProfileCircle />
        </Suspense>
      }
    >
      {children}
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
