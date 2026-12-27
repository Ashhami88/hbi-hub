import { Suspense } from "react";
import { Loading, SignOutButton, guardSide } from "@/components/SideGuard";
import { LimitStepper } from "@/components/owner/JobButtons";
import { ReviewSettings } from "@/components/owner/ReviewSettings";
import { ThemeToggle } from "@/components/ThemeToggle";
import { formatCents } from "@/lib/money";
import { getOwnerSettings } from "@/lib/owner-data";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Profile />
    </Suspense>
  );
}

const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "?";

/** Profile tab: who is signed in, plan, auto-approve limit, appearance and sign out. */
async function Profile() {
  const { user, blocked } = await guardSide("owner");
  if (!user) return blocked;
  const settings = await getOwnerSettings(user.id);
  return (
    <div className="flex flex-col gap-3.5 pt-2">
      <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-4">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-accent/15 text-lg font-extrabold text-accent">
          {initials(user.fullName)}
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate text-lg font-extrabold">{user.fullName}</span>
          <span className="text-[13px] text-text-2">Property Owner</span>
          <span className="self-start rounded-full border border-border px-2.5 py-0.5 text-[11px] font-bold text-text-2">
            {settings.plan === "premium" ? "Premium plan" : "Standard plan"}
          </span>
        </div>
      </div>
      <div className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4">
        <span className="text-[15px] font-bold">Auto-approve repairs</span>
        <span className="text-xs text-text-2">
          Repairs under {formatCents(settings.autoApproveLimitCents)} are paid for you automatically.
        </span>
        <LimitStepper cents={settings.autoApproveLimitCents} />
      </div>
      <ReviewSettings initialOn={settings.autoApproveReviews} windowDays={settings.problemWindowDays} />
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-1">
        <span className="text-sm font-semibold">Light or dark mode</span>
        <ThemeToggle />
      </div>
      <SignOutButton />
    </div>
  );
}
