import { SkylineHeader } from "@/components/SkylineHeader";
import { Suspense } from "react";
import { BadgeCheck, BriefcaseBusiness, MapPin, Star } from "lucide-react";
import { Loading, guardSide } from "@/components/SideGuard";
import { ProProfileForm, type ProProfileFormValues } from "@/components/pro/ProProfileForm";
import { createClient } from "@/lib/supabase/server";
import { AvatarUpload } from "@/components/pro/AvatarUpload";
import { getMyAvatarUrl } from "@/lib/pro-avatar";

type ProProfile = ProProfileFormValues & {
  email: string;
  license_checked: boolean;
  insured: boolean;
  background_checked: boolean;
  jobs_done: number;
  hired_by: number;
  reviews: number;
  avg_stars: number | null;
  hire_again_pct: number | null;
  on_time_pct: number | null;
};

const emptyProfile: ProProfile = {
  full_name: "",
  email: "",
  business_name: "",
  area: "",
  bio: "",
  trades: [],
  license_checked: false,
  insured: false,
  background_checked: false,
  jobs_done: 0,
  hired_by: 0,
  reviews: 0,
  avg_stars: null,
  hire_again_pct: null,
  on_time_pct: null,
};

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Profile />
    </Suspense>
  );
}

async function Profile() {
  const { user, blocked } = await guardSide("pro");
  if (!user) return blocked;
  const db = await createClient();
  const { data, error } = await db.rpc("my_pro_profile");
  const profile = !error && data?.[0]
    ? ({ ...emptyProfile, ...data[0] } as ProProfile)
    : { ...emptyProfile, full_name: user.fullName };
  const avatarUrl = await getMyAvatarUrl(user.id);
  const checked = [
    [profile.license_checked, "License checked"],
    [profile.insured, "Insurance checked"],
    [profile.background_checked, "Background checked"],
  ] as const;

  return (
    <div className="flex flex-col gap-3.5 pt-2 pb-3">
      <SkylineHeader title="Profile" sub="How owners and HBI see you." />
      <section className="rise glow flex flex-col items-center gap-3 rounded-2xl border border-accent/50 bg-gradient-to-br from-accent/10 via-surface to-surface p-4">
        <AvatarUpload url={avatarUrl} name={profile.full_name} />
        <div className="flex min-w-0 flex-col items-center gap-0.5 text-center">
          <h1 className="truncate text-xl font-extrabold">{profile.full_name || "Your profile"}</h1>
          <span className="text-xs text-text-2">HBI Pro · Work profile</span>
          {profile.email && <span className="truncate text-xs text-text-2">{profile.email}</span>}
        </div>
      </section>

      <ProProfileForm values={profile} />

      <section className="rise flex flex-col gap-2 rounded-2xl border border-accent/40 bg-gradient-to-br from-accent/10 via-surface to-surface p-4">
        <h2 className="text-[15px] font-extrabold">Your HBI record</h2>
        {profile.jobs_done < 5 ? (
          <p className="text-[13px] leading-snug text-text-2">
            New to HBI · {profile.jobs_done} approved {profile.jobs_done === 1 ? "job" : "jobs"} so far. Ratings and performance scores appear after 5 approved jobs.
          </p>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            <Stat value={String(profile.jobs_done)} label="Approved jobs" icon={<BriefcaseBusiness size={15} aria-hidden="true" />} />
            <Stat value={profile.avg_stars === null ? "–" : Number(profile.avg_stars).toFixed(1)} label={`${profile.reviews} reviews`} icon={<Star size={15} aria-hidden="true" />} />
            <Stat value={profile.hire_again_pct === null ? "–" : `${profile.hire_again_pct}%`} label="Would hire again" icon={<BadgeCheck size={15} aria-hidden="true" />} />
          </div>
        )}
        {profile.jobs_done >= 5 && profile.on_time_pct !== null && (
          <p className="text-xs text-text-2">On time: {profile.on_time_pct}% · Hired by {profile.hired_by} {profile.hired_by === 1 ? "owner" : "owners"}</p>
        )}
      </section>

      <section className="rise flex flex-col gap-2 rounded-2xl border border-accent/40 bg-gradient-to-br from-accent/10 via-surface to-surface p-4">
        <h2 className="text-[15px] font-extrabold">HBI checks</h2>
        <p className="text-xs text-text-2">Only HBI can mark these as checked. Uploading documents is handled through HBI.</p>
        <div className="flex flex-wrap gap-1.5">
          {checked.map(([isChecked, label]) => (
            <span key={label} className={`rounded-full border px-3 py-1.5 text-xs font-bold ${isChecked ? "border-good bg-good/10 text-good-text" : "border-border text-text-2"}`}>
              {isChecked ? `✓ ${label}` : `${label} · pending`}
            </span>
          ))}
        </div>
      </section>

      {profile.area && (
        <p className="flex items-center gap-1.5 px-1 text-xs text-text-2">
          <MapPin aria-hidden="true" size={14} /> Owners see your general service area, not a home address.
        </p>
      )}
    </div>
  );
}

function Stat({ value, label, icon }: { value: string; label: string; icon: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-1 rounded-xl bg-bg px-2 py-3 text-center">
      <span className="flex items-center gap-1 text-lg font-extrabold">{icon}{value}</span>
      <span className="text-[10px] font-bold leading-tight text-text-2">{label}</span>
    </div>
  );
}
