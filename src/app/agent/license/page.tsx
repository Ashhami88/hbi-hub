import { Suspense } from "react";
import Link from "next/link";
import { BadgeCheck, Check, Clock, ShieldCheck } from "lucide-react";
import { Loading, guardSide } from "@/components/SideGuard";
import { getMyAgentProfile } from "@/lib/agent-avatar";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <License />
    </Suspense>
  );
}

const day = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" }) : "";

/** License status: where the agent's license check stands, and what it unlocks. */
async function License() {
  const { user, blocked } = await guardSide("agent");
  if (!user) return blocked;
  const p = await getMyAgentProfile(user.id);
  const verified = !!p.licenseCheckedAt;
  const card = "flex flex-col gap-2 rounded-2xl border border-accent/50 bg-gradient-to-br from-accent/10 via-surface to-surface p-4";
  const steps = [
    { label: "Submitted", note: p.addedAt ? `Added ${day(p.addedAt)}` : "", done: true },
    { label: "HBI reviewing", note: verified ? "Checked by HBI" : "HBI checks your license by hand", done: verified, now: !verified },
    { label: "Verified", note: verified ? day(p.licenseCheckedAt) : "Unlocks picking blocks", done: verified },
  ];
  return (
    <div className="flex flex-col gap-4 pt-2">
      <Link href="/agent/profile" className="text-[13px] font-bold text-accent">‹ Profile</Link>
      <h1 className="text-[26px] leading-tight font-extrabold">License status</h1>

      <div className={`${card} ${verified ? "" : "border-signal"}`}>
        <div className="flex items-center gap-2 text-[17px] font-extrabold">
          {verified ? <BadgeCheck aria-hidden size={22} className="text-accent" /> : <Clock aria-hidden size={22} className="text-warn" />}
          {verified ? "Verified" : "Pending review"}
        </div>
        <ol className="flex flex-col gap-3 pt-1">
          {steps.map((s) => (
            <li key={s.label} className="flex items-start gap-3">
              <span className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border text-xs ${s.done ? "border-accent bg-accent text-bg" : s.now ? "border-signal text-signal" : "border-border text-text-3"}`}>
                {s.done ? <Check aria-hidden size={14} /> : s.now ? <Clock aria-hidden size={13} /> : null}
              </span>
              <span className="flex flex-col">
                <span className={`text-[15px] font-bold ${s.done || s.now ? "" : "text-text-3"}`}>{s.label}</span>
                {s.note && <span className="text-xs text-text-2">{s.note}</span>}
              </span>
            </li>
          ))}
        </ol>
      </div>

      <div className={card}>
        <div className="flex items-center gap-2 text-[17px] font-extrabold"><ShieldCheck aria-hidden size={20} className="text-accent" /> Your license</div>
        <div className="flex justify-between text-[15px]"><span className="text-text-2">License number</span><span className="font-bold">{p.licenseNumber || "Not on file"}</span></div>
        <div className="flex justify-between text-[15px]"><span className="text-text-2">Status</span><span className="font-bold">{verified ? "Verified" : "Pending"}</span></div>
      </div>

      <div className={card}>
        <div className="text-[17px] font-extrabold">What you can do</div>
        <ul className="flex flex-col gap-1 text-[14px] text-text-2">
          <li>✓ Browse showing blocks and your profile</li>
          <li>{verified ? "✓" : "•"} Pick and drop blocks{verified ? "" : " (after verification)"}</li>
          <li>{verified ? "✓" : "•"} Add renter leads{verified ? "" : " (after verification)"}</li>
        </ul>
      </div>

      {!verified && (
        <p className="text-xs text-text-3">Questions about your license number? Ask the HBI team. They update it for you.</p>
      )}
    </div>
  );
}
