import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";

/** For people with two sides (a Leasing team member who is also a showing agent): a link to the other one. */
export async function SideSwitch({ to }: { to: "team" | "agent" }) {
  const user = await getCurrentUser();
  if (!user?.roles.includes(to)) return null;
  const href = to === "agent" ? "/agent" : "/team";
  const label = to === "agent" ? "Showing blocks →" : "Control center →";
  return (
    <Link
      href={href}
      className="flex h-9 items-center rounded-full border border-border bg-surface px-3 text-xs font-bold"
    >
      {label}
    </Link>
  );
}
