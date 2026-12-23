import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSide, teamRoleLabels, type AppRole } from "@/config/sides";
import { canOpenSide } from "@/lib/access";
import { getCurrentUser } from "@/lib/auth";
import { signOut } from "@/app/auth-actions";

/** A Phase 1 placeholder screen for one tab. Checks access on the server first. */
export function EmptyTab({ role, tab }: { role: AppRole; tab: string }) {
  return (
    <Suspense fallback={<p className="pt-6 text-sm text-text-2">Loading…</p>}>
      <GuardedEmptyTab role={role} tab={tab} />
    </Suspense>
  );
}

async function GuardedEmptyTab({ role, tab }: { role: AppRole; tab: string }) {
  const side = getSide(role)!;
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  if (!canOpenSide(user.roles, role)) {
    return (
      <section className="flex flex-col gap-3 pt-6">
        <h2 className="text-xl font-extrabold">
          This account can&apos;t open the {side.pickerLabel} side
        </h2>
        <p className="text-sm text-text-2">
          Sign out and pick the side your account is set up for.
        </p>
        <SignOutButton />
      </section>
    );
  }

  const tabLabel = side.tabs.find((t) => t.id === tab)?.label ?? side.title;
  // Tenants are greeted by full name (spec 3.4), everyone else by first name.
  const name = role === "tenant" ? user.fullName : user.fullName.split(" ")[0];

  return (
    <section className="flex flex-1 flex-col gap-4 pt-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-[22px] font-extrabold">Hi, {name || "there"}</h2>
        {role === "team" && user.teamRole && (
          <p className="text-sm text-text-2">
            Signed in as {teamRoleLabels[user.teamRole]}
          </p>
        )}
      </div>
      <div className="rounded-2xl border border-border bg-surface p-4">
        <p className="text-[15px] font-bold">{tabLabel}</p>
        <p className="mt-1 text-[13px] text-text-2">
          This screen gets built in Phase {side.builtInPhase}.
        </p>
      </div>
      <div className="mt-auto">
        <SignOutButton />
      </div>
    </section>
  );
}

function SignOutButton() {
  return (
    <form action={signOut}>
      <button
        type="submit"
        className="h-12 w-full rounded-[14px] border border-border text-sm font-bold"
      >
        Sign out
      </button>
    </form>
  );
}
