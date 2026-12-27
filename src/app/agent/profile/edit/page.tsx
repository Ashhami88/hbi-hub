import { Suspense } from "react";
import Link from "next/link";
import { Loading, guardSide } from "@/components/SideGuard";
import { AgentAvatarUpload, AgentProfileForm } from "@/components/agent/AgentProfileForms";
import { getMyAgentProfile } from "@/lib/agent-avatar";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Edit />
    </Suspense>
  );
}

async function Edit() {
  const { user, blocked } = await guardSide("agent");
  if (!user) return blocked;
  const p = await getMyAgentProfile(user.id);
  return (
    <div className="flex flex-col gap-4 pt-2">
      <Link href="/agent/profile" className="text-[13px] font-bold text-accent">‹ Profile</Link>
      <h1 className="text-[26px] leading-tight font-extrabold">Edit profile</h1>
      <AgentAvatarUpload url={p.avatarUrl} name={user.fullName || "Agent"} />
      <AgentProfileForm bio={p.bio} phone={p.phone} areas={p.areas} />
      <p className="text-xs text-text-3">HBI&apos;s team can see your profile. Your license number and checked status are managed by HBI.</p>
    </div>
  );
}
