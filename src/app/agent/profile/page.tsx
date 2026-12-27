import { Suspense } from "react";
import { BadgeCheck, Clock } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { Loading, SignOutButton, guardSide } from "@/components/SideGuard";
import { ThemeToggle } from "@/components/ThemeToggle";
import { standingLevel, standingRule } from "@/config/showings";
import { getAgentData } from "@/lib/agent-data";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Profile />
    </Suspense>
  );
}

/** Agent profile: who is signed in, license check, standing, appearance and sign out. */
async function Profile() {
  const { user, blocked } = await guardSide("agent");
  if (!user) return blocked;
  const data = await getAgentData();
  const home = data?.home;
  const level = home ? standingLevel(home.score) : null;
  return (
    <div className="flex flex-col gap-3.5 pt-2">
      <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-4">
        <Avatar name={user.fullName || "Agent"} size={56} />
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate text-lg font-extrabold">{user.fullName}</span>
          <span className="text-[13px] text-text-2">Showing agent</span>
        </div>
      </div>

      <div className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4">
        <span className="text-[15px] font-bold">License</span>
        {home?.license_checked ? (
          <span className="flex items-center gap-2 text-[13px] font-semibold text-good-text">
            <BadgeCheck aria-hidden size={18} /> Checked by HBI
          </span>
        ) : (
          <span className="flex items-center gap-2 text-[13px] font-semibold text-warn">
            <Clock aria-hidden size={18} /> HBI is still checking your license
          </span>
        )}
        <span className="text-xs text-text-3">
          Showings are for licensed agents working under HBI&apos;s broker.
        </span>
      </div>

      {home && (
        <div className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4">
          <div className="flex items-center justify-between">
            <span className="text-[15px] font-bold">Standing</span>
            <span className="text-[15px] font-extrabold text-accent">{level}</span>
          </div>
          <div
            className="h-2 overflow-hidden rounded-full bg-surface-2"
            role="meter"
            aria-label="Standing"
            aria-valuenow={home.score}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="h-full rounded-full bg-accent" style={{ width: `${home.score}%` }} />
          </div>
          <span className="text-xs text-text-3">
            {home.late_drops_90d === 0
              ? `No late drops in the last ${standingRule.days} days.`
              : `${home.late_drops_90d} late ${home.late_drops_90d === 1 ? "drop" : "drops"} in the last ${standingRule.days} days.`}{" "}
            A drop inside 24 hours lowers standing. Test values.
          </span>
        </div>
      )}

      <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-1">
        <span className="text-sm font-semibold">Light or dark mode</span>
        <ThemeToggle />
      </div>
      <SignOutButton />
    </div>
  );
}
