import { Suspense } from "react";
import { BadgeCheck, Briefcase, Clock, FileText, Mail, MapPin, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { Pencil } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getMyAgentProfile } from "@/lib/agent-avatar";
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
  const db = await createClient();
  const [{ data: auth }, { data: prof }, ap] = await Promise.all([
    db.auth.getUser(),
    db.from("profiles").select("created_at").eq("id", user.id).maybeSingle(),
    getMyAgentProfile(user.id),
  ]);
  const email = auth.user?.email ?? "";
  const since = prof?.created_at
    ? new Date(prof.created_at).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "America/New_York" })
    : "";
  const verified = !!home?.license_checked;
  const card = "rise flex flex-col gap-2 rounded-2xl border border-accent/50 bg-gradient-to-br from-accent/10 via-surface to-surface p-4 shadow-[0_0_14px_color-mix(in_srgb,var(--accent)_18%,transparent)]";
  const head = "flex items-center gap-2 text-[17px] font-extrabold";
  return (
    <div className="flex flex-col gap-4 pt-1">
      <div className="rise relative -mx-5 overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-cover bg-[position:70%_55%]" style={{ backgroundImage: "url(/images/owner-skyline.jpg)" }} />
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-r from-bg via-bg/65 to-bg/10" />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-bg to-transparent" />
        <div className="relative flex items-center gap-4 px-5 py-6">
          <span className="rounded-full p-[3px] shadow-[0_0_20px_color-mix(in_srgb,var(--accent)_55%,transparent)] ring-2 ring-accent">
            <Avatar url={ap.avatarUrl} name={user.fullName || "Agent"} size={92} />
          </span>
          <div className="flex min-w-0 flex-col gap-1.5">
            <h1 className="flex items-center gap-2 text-[26px] leading-tight font-extrabold">
              <span className="truncate">{user.fullName}</span>
              {verified && <BadgeCheck aria-label="Verified" size={24} className="shrink-0 text-accent" />}
            </h1>
            <span className="text-[15px] text-text-2">HBI Showing Agent</span>
            <div className="flex flex-wrap gap-2">
              {verified ? (
                <Link href="/agent/license" className="flex items-center gap-1 rounded-full border border-signal bg-signal/15 px-2.5 py-1 text-xs font-bold"><ShieldCheck aria-hidden size={14} /> Verified ›</Link>
              ) : (
                <Link href="/agent/license" className="flex items-center gap-1 rounded-full border border-warn px-2.5 py-1 text-xs font-bold text-warn"><Clock aria-hidden size={14} /> License pending ›</Link>
              )}
            </div>
            {since && <span className="text-xs text-text-2">Member since {since}</span>}
            <Link href="/agent/profile/edit" className="mt-1 flex w-fit items-center gap-1.5 rounded-full border border-accent px-3 py-1 text-xs font-extrabold text-accent">
              <Pencil aria-hidden size={13} /> Edit profile
            </Link>
          </div>
        </div>
      </div>

      <section className={card} style={{ "--i": 1 } as React.CSSProperties}>
        <h2 className={head}><FileText aria-hidden size={20} className="text-accent" /> About Me</h2>
        {ap.bio ? <p className="text-[14px] leading-snug text-text-2">{ap.bio}</p> : <Link href="/agent/profile/edit" className="text-[13px] font-bold text-accent">Add your bio ›</Link>}
      </section>

      <section className={card} style={{ "--i": 2 } as React.CSSProperties}>
        <h2 className={head}><Briefcase aria-hidden size={20} className="text-accent" /> Professional Info</h2>
        <dl className="flex flex-col divide-y divide-border text-[14px]">
          <div className="flex justify-between gap-3 py-2.5"><dt className="font-bold">License Number</dt><dd className="text-text-2">{ap.licenseNumber || "Not added yet"}</dd></div>
          <div className="flex justify-between gap-3 py-2.5"><dt className="font-bold">License Status</dt><dd className={verified ? "font-bold text-good-text" : "font-bold text-warn"}>{verified ? "Verified by HBI" : "HBI is checking"}</dd></div>
          <div className="flex justify-between gap-3 py-2.5"><dt className="font-bold">Works under</dt><dd className="text-text-2">HBI&apos;s broker</dd></div>
        </dl>
      </section>

      <section className={card} style={{ "--i": 3 } as React.CSSProperties}>
        <h2 className={head}><MapPin aria-hidden size={20} className="text-accent" /> Service Areas</h2>
        {ap.areas.length ? (
          <div className="flex flex-wrap gap-2">
            {ap.areas.map((a) => (
              <span key={a} className="rounded-full border border-border bg-surface-2 px-3 py-1.5 text-[13px] font-semibold">{a}</span>
            ))}
          </div>
        ) : (
          <Link href="/agent/profile/edit" className="text-[13px] font-bold text-accent">Add your service areas ›</Link>
        )}
      </section>

      {(email || ap.phone) && (
        <section className={card} style={{ "--i": 4 } as React.CSSProperties}>
          <h2 className={head}><Mail aria-hidden size={20} className="text-accent" /> Contact Information</h2>
          <span className="text-[14px] text-text-2">{ap.phone ? `${ap.phone} · ` : ""}{email}</span>
        </section>
      )}

      {home && (
        <div className="rise flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4" style={{ "--i": 5 } as React.CSSProperties}>
          <div className="flex items-center justify-between">
            <span className="text-[15px] font-bold">Standing</span>
            <span className="text-[15px] font-extrabold text-accent">{level}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-surface-2" role="meter" aria-label="Standing" aria-valuenow={home.score} aria-valuemin={0} aria-valuemax={100}>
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
