import { Suspense } from "react";
import { Avatar } from "@/components/Avatar";
import { Brain, Briefcase, Coins, Crown, KeyRound, UserPlus, Users, Wrench } from "lucide-react";
import { getMyAvatarUrl } from "@/lib/pro-avatar";
import Link from "next/link";
import { Loading, SignOutButton, guardSide } from "@/components/SideGuard";
import { NotForYourRole, canWorkJobs } from "@/components/team/StaffOnly";
import { SupportToday } from "@/components/team/SupportToday";
import { RemindButton } from "@/components/team/RemindButton";
import { brand } from "@/config/brand";
import { clock, when } from "@/config/repairs";
import { teamRoleLabels } from "@/config/sides";
import { formatCents } from "@/lib/money";
import { teamActionLine } from "@/config/team-activity";
import { loadControl } from "@/lib/team-cards";
import { createClient } from "@/lib/supabase/server";
import { getMapProperties, type TeamJob } from "@/lib/team-data";
import { TeamMap } from "@/components/team/TeamMap";
import { toPins } from "@/config/map";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Today />
    </Suspense>
  );
}

const edge = {
  dispute: "bg-warn",
  late: "bg-warn",
  wait: "bg-accent",
  review: "bg-accent",
} as const;
const tiles = [
  { href: "/team/jobs", label: "Maintenance", Icon: Wrench },
  { href: "/team/showings", label: "Leasing", Icon: KeyRound },
  { href: "/team/leads", label: "Leads", Icon: UserPlus },
  { href: "/team/residents", label: "People", Icon: Users },
  { href: "/team/money", label: "Finance", Icon: Coins },
  { href: "/team/team", label: "Team", Icon: Briefcase },
];
const stat =
  "flex flex-col gap-0.5 rounded-2xl border border-border bg-surface p-3";

async function Today() {
  const { user, blocked } = await guardSide("team");
  if (!user) return blocked;
  const first = user.fullName.split(" ")[0] || "there";

  // Leasing and Bookkeeper get a Today without jobs or job money (spec 2.2).
  if (!canWorkJobs(user)) {
    if (user.teamRole === "support") return <SupportToday user={user} />;
    const links =
      user.teamRole === "leasing"
        ? [
            {
              href: "/team/residents",
              title: "Residents",
              sub: "Add residents, send invites, see who has set up.",
            },
            {
              href: "/team/updates",
              title: "Updates",
              sub: "Send announcements, notices and forms to sign.",
            },
          ]
        : user.teamRole === "bookkeeper"
          ? [
              {
                href: "/team/money",
                title: "Money",
                sub: "Owner payouts, HBI fees and the money log.",
              },
            ]
          : [];
    return (
      <div className="flex flex-col gap-3.5 pt-2">
        <div className="flex flex-col gap-[3px]">
          <h2 className="text-[22px] font-extrabold">Welcome back, {first}</h2>
          <span className="text-[13px] text-text-2">
            Signed in as{" "}
            {user.teamRole ? teamRoleLabels[user.teamRole] : "a team member"}.
          </span>
        </div>
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="flex flex-col gap-1 rounded-2xl border border-border bg-surface p-4"
          >
            <span className="text-[15px] font-extrabold">{l.title}</span>
            <span className="text-[13px] text-text-2">{l.sub}</span>
          </Link>
        ))}
        {links.length === 0 && <NotForYourRole user={user} />}
        <div className="mt-4">
          <SignOutButton />
        </div>
      </div>
    );
  }

  const now = new Date();
  const db = await createClient();
  const avatarUrl = await getMyAvatarUrl(user.id);
  const [{ jobs, cards, reportCards, names, place }, numbers, activity, spots] =
    await Promise.all([
      loadControl(now),
      db
        .rpc("today_numbers")
        .single<{ avg_rating: number | null; ratings: number }>(),
      db.rpc("team_activity", { p_hours: 24 }),
      getMapProperties(),
    ]);
  const pins = toPins(spots, jobs, now);
  const rating = numbers.data?.avg_rating ?? null;
  const ratings = numbers.data?.ratings ?? 0;
  const late = cards.filter((c) => c.kind === "late").length;
  const needs = cards.filter((c) => c.kind !== "review");
  // Tenant reports come first: HBI looks at them before anything else happens.
  const items = [
    ...reportCards.map((r) => ({
      id: r.id,
      title: `Tenant report #${r.ticket_no}`,
      sub: r.sub,
      href: `/team/jobs#report-${r.id}`,
      edge: "bg-accent",
      kind: "report" as const,
    })),
    ...needs.map((n) => ({
      id: n.id,
      title: n.title,
      sub: n.price,
      href: `/team/jobs?show=${n.kind}#job-${n.id}`,
      edge: edge[n.kind],
      kind: n.kind,
    })),
  ];
  const needCount = items.length;

  // Jobs completed (closed by the pro) on each of the last 7 days, Baltimore time.
  const day = (d: Date) =>
    d.toLocaleDateString("en-US", { timeZone: "America/New_York" });
  const days = Array.from(
    { length: 7 },
    (_, i) => new Date(now.getTime() - (6 - i) * 86_400_000),
  );
  const perDay = days.map(
    (d) =>
      jobs.filter((j) => j.closed_at && day(new Date(j.closed_at)) === day(d))
        .length,
  );
  const peak = Math.max(1, ...perDay);

  const feed = happeningNow(
    jobs,
    names,
    place,
    now,
    (activity.data ?? []) as TeamAct[],
  );

  return (
    <div className="flex flex-col gap-3.5 pt-2">
      <div className="rise relative -mx-5 overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-cover bg-[position:70%_55%]" style={{ backgroundImage: "url(/images/owner-skyline.jpg)" }} />
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-r from-bg via-bg/65 to-bg/10" />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-bg to-transparent" />
        <div className="relative flex items-center gap-4 px-5 py-6">
          <span className="rounded-full p-[3px] shadow-[0_0_20px_color-mix(in_srgb,var(--accent)_55%,transparent)] ring-2 ring-accent">
            <Avatar url={avatarUrl} name={user.fullName || "HBI"} size={80} />
          </span>
          <div className="flex min-w-0 flex-col gap-1.5">
            <h1 className="truncate text-[26px] leading-none font-extrabold">
              Welcome, <span className="text-accent">{first}</span>
            </h1>
            <span className="text-[13px] text-text-2">HBI Team · Command Access</span>
            <span className="flex w-fit items-center gap-1.5 rounded-full border border-accent px-3 py-1 text-xs font-extrabold text-accent">
              <Crown aria-hidden size={13} /> {user.teamRole ? teamRoleLabels[user.teamRole] : "Team"}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        {tiles.map(({ href, label, Icon }, i) => (
          <Link
            key={href}
            href={href}
            className="rise glow flex h-[88px] flex-col items-center justify-center gap-2 rounded-2xl border border-accent/60 bg-gradient-to-br from-accent/10 via-surface to-surface text-[13px] font-bold"
            style={{ "--i": i } as React.CSSProperties}
          >
            <Icon aria-hidden size={26} className="text-accent" />
            {label}
          </Link>
        ))}
      </div>

      <div className="rise flex flex-col gap-1 rounded-2xl border border-signal bg-signal/10 p-3.5 shadow-[0_0_16px_color-mix(in_srgb,var(--signal)_30%,transparent)]" style={{ "--i": 6 } as React.CSSProperties}>
        <span className="flex items-center gap-2 text-[15px] font-extrabold">
          <Brain aria-hidden size={22} className="text-accent" /> HBI INTELLIGENCE
          <span className="rounded-full border border-border px-2 py-0.5 text-[10px] font-bold text-text-2">Coming soon</span>
        </span>
        <span className="text-xs text-text-2">Not built yet. Everything on this screen is done by your team, and the numbers are real.</span>
      </div>

      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-[20px] font-extrabold">
          Action Required
          {needCount > 0 && <span className="flex size-6 items-center justify-center rounded-full bg-warn text-xs font-extrabold text-bg">{needCount}</span>}
        </span>
        <Link href="/team/jobs" className="text-[13px] font-bold text-accent">View All →</Link>
      </div>
      {needCount === 0 && <span className="text-sm font-bold text-good-text">All clear. Nothing needs you right now.</span>}
      {items.slice(0, 3).map((n) => (
        <div key={n.id} className="rise flex items-center gap-3 rounded-2xl border border-accent/50 bg-gradient-to-br from-accent/10 via-surface to-surface p-3">
          <div className={`w-[5px] self-stretch rounded-full ${n.edge}`} />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-sm font-bold">{n.title}</span>
            <span className="truncate text-xs text-text-2">{n.sub}</span>
          </div>
          {n.kind === "wait" ? (
            <RemindButton jobId={n.id} />
          ) : (
            <Link href={n.href} className="flex h-9 items-center whitespace-nowrap rounded-full bg-accent px-3.5 text-xs font-extrabold text-bg">
              {n.kind === "dispute" ? "Decide" : n.kind === "report" ? "Open" : "View"}
            </Link>
          )}
        </div>
      ))}
      {needCount > 3 && (
        <Link href="/team/jobs" className="text-center text-sm font-semibold text-text-2">See all {needCount} in Jobs</Link>
      )}

      <span className="pt-1 text-[11px] font-bold tracking-[1.2px] text-text-2">TODAY AT A GLANCE</span>

      {/* Phones: one column. Computers: numbers, map and Needs you on the left; chart and feed on the right. */}
      <div className="flex flex-col gap-3.5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
        <div className="flex flex-col gap-3.5">
          <div className="grid grid-cols-3 gap-2">
            <a
              href={brand.rentPayUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={stat}
            >
              <span className="text-[15px] leading-[33px] font-extrabold text-text-2">
                In {brand.rentSystem}
              </span>
              <span className="text-[11px] font-semibold text-text-2">
                Rent paid
              </span>
            </a>
            <div
              className={stat}
              title={`From ${ratings} resident ${ratings === 1 ? "rating" : "ratings"} in the app`}
            >
              <span
                className={`text-[22px] font-extrabold ${rating === null ? "text-text-3" : ""}`}
              >
                {rating === null ? "—" : `${Number(rating).toFixed(1)}★`}
              </span>
              <span className="text-[11px] font-semibold text-text-2">
                Avg rating{ratings > 0 ? ` · ${ratings}` : ""}
              </span>
            </div>
            <Link href="/team/jobs?show=late" className={stat}>
              <span className="text-[22px] font-extrabold text-warn">
                {late}
              </span>
              <span className="text-[11px] font-semibold text-text-2">
                Late
              </span>
            </Link>
          </div>

          <TeamMap pins={pins} />
        </div>
        <div className="flex flex-col gap-3.5">
          <div className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-3.5">
            <span className="text-xs font-bold text-text-2">
              Jobs completed, last 7 days
            </span>
            <div
              className="flex h-[50px] items-end gap-1.5"
              role="img"
              aria-label={`Jobs completed each day: ${perDay.join(", ")}`}
            >
              {perDay.map((n, i) => (
                <div
                  key={i}
                  className={`flex-1 rounded ${i === 6 ? "bg-accent" : "bg-surface-2"}`}
                  style={{ height: `${Math.max(6, (n / peak) * 50)}px` }}
                  title={`${n}`}
                />
              ))}
            </div>
          </div>

          <span className="text-[11px] font-bold tracking-[1.2px] text-text-2">
            HAPPENING NOW
          </span>
          {feed.length === 0 && (
            <span className="text-sm text-text-2">
              Nothing in the last 24 hours.
            </span>
          )}
          {feed.map((f, i) => (
            <div
              key={i}
              className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-3"
            >
              <div
                className={`w-[5px] self-stretch rounded-full ${f.live ? "bg-good" : f.team ? "bg-text-3" : "bg-accent"}`}
              />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-sm font-bold">{f.title}</span>
                <span className="text-xs text-text-2">{f.sub}</span>
              </div>
              <span
                className={`rounded-full px-2 py-1 text-[11px] font-extrabold text-bg ${f.live ? "bg-good" : f.team ? "bg-text-2" : "bg-accent"}`}
              >
                {f.live ? "Live" : f.team ? "Team" : "Done"}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 lg:max-w-[360px]">
        <SignOutButton />
      </div>
    </div>
  );
}

type TeamAct = {
  id: number;
  created_at: string;
  action: string;
  job_id: string | null;
  actor_name: string;
  job_title: string | null;
  place: string | null;
};

/** The latest step of each job, plus the team's own actions, in the last 24 hours, newest first. */
function happeningNow(
  jobs: TeamJob[],
  names: Record<string, string>,
  place: (j: TeamJob) => string,
  now: Date,
  team: TeamAct[],
) {
  const since = now.getTime() - 86_400_000;
  const events: {
    at: number;
    title: string;
    sub: string;
    live: boolean;
    team?: boolean;
  }[] = [];
  const teamJobs = new Set<string>();
  for (const a of team) {
    const line = teamActionLine(a.action, a.actor_name);
    if (!line) continue;
    if (a.job_id) teamJobs.add(a.job_id);
    const what = [a.job_title, a.place].filter(Boolean).join(" · ");
    const onWay = a.action === "job.on_my_way";
    events.push({
      at: new Date(a.created_at).getTime(),
      title: line,
      sub: `${what ? `${what} · ` : ""}${when(a.created_at)}`,
      live: onWay,
      team: !onWay,
    });
  }
  for (const j of jobs) {
    const pro = j.pro_id ? (names[j.pro_id] ?? "The pro") : "The pro";
    const owner = names[j.owner_id] ?? "The owner";
    const sub = `${j.title} · ${place(j)}`;
    const steps: [string | null, string, boolean][] = [
      [j.requested_at, `${owner} requested a repair`, false],
      [
        j.paid_at,
        `${owner} paid ${formatCents(j.total_cents)}${j.auto_approved ? " (auto-approved)" : ""}`,
        false,
      ],
      [j.accepted_at, `${pro} accepted`, false],
      [
        j.checked_in_at,
        `${pro} checked in at ${clock(j.checked_in_at)}`,
        j.status === "checked_in",
      ],
      [j.closed_at, `${pro} closed the job`, false],
      [
        j.reviewed_at,
        j.status === "refunded"
          ? "HBI refunded the owner"
          : j.review_outcome === "timed_out"
            ? "Review time ran out: pro paid"
            : "Pro paid",
        false,
      ],
      [j.cancelled_at, "Job cancelled", false],
      [
        j.status === "disputed" ? j.updated_at : null,
        `${owner} reported a problem: payment on hold`,
        false,
      ],
    ];
    const latest = steps
      .filter(([t]) => t)
      .sort((a, b) => new Date(b[0]!).getTime() - new Date(a[0]!).getTime())[0];
    if (
      latest &&
      new Date(latest[0]!).getTime() >= since &&
      !(
        teamJobs.has(j.id) &&
        (latest[0] === j.reviewed_at || latest[0] === j.cancelled_at)
      )
    ) {
      events.push({
        at: new Date(latest[0]!).getTime(),
        title: latest[1],
        sub: `${sub} · ${when(latest[0])}`,
        live: latest[2],
      });
    }
  }
  return events.sort((a, b) => b.at - a.at).slice(0, 8);
}
