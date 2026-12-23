import { redirect } from "next/navigation";
import { getSide, type AppRole } from "@/config/sides";
import { canOpenSide } from "@/lib/access";
import { getCurrentUser, type CurrentUser } from "@/lib/auth";
import { signOut } from "@/app/auth-actions";

/**
 * The server-side check every screen runs first: signed out → sign-in page;
 * signed in without this side's role → a polite message. Returns the user
 * when they may see the screen. (The database rules are the real lock.)
 */
export async function guardSide(
  role: AppRole,
): Promise<
  | { user: CurrentUser; blocked?: undefined }
  | { user?: undefined; blocked: React.ReactNode }
> {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  if (!canOpenSide(user.roles, role))
    return { blocked: <NoAccess role={role} /> };
  return { user };
}

export function NoAccess({ role }: { role: AppRole }) {
  const side = getSide(role)!;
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

export function SignOutButton() {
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

export function Loading() {
  return <p className="pt-6 text-sm text-text-2">Loading…</p>;
}
