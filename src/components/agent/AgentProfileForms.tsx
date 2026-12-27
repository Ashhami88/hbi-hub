"use client";

import { useActionState, useState, useTransition } from "react";
import { Camera } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { removeAgentAvatar, saveAgentProfile, uploadAgentAvatar, type AgentProfileState } from "@/app/agent/profile/actions";

const field = "w-full rounded-xl border border-border bg-surface px-3 text-[15px]";

export function AgentAvatarUpload({ url, name }: { url: string | null; name: string }) {
  const [state, action, pending] = useActionState<AgentProfileState, FormData>(uploadAgentAvatar, {});
  const [preview, setPreview] = useState<string | null>(null);
  const [removing, startRemove] = useTransition();
  const [removeMsg, setRemoveMsg] = useState<AgentProfileState>({});
  const msg = removeMsg.error || removeMsg.done ? removeMsg : state;
  return (
    <form action={action} className="flex flex-col items-center gap-2.5">
      <span className="rounded-full p-[3px] ring-2 ring-accent shadow-[0_0_20px_color-mix(in_srgb,var(--accent)_55%,transparent)]">
        <Avatar url={preview ?? url} name={name} size={104} />
      </span>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <label className="flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-border px-3.5 text-sm font-bold">
          <Camera aria-hidden size={16} />
          {url || preview ? "Change picture" : "Add picture"}
          <input
            type="file"
            name="avatar"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              setRemoveMsg({});
              setPreview(f ? URL.createObjectURL(f) : null);
            }}
          />
        </label>
        {preview && (
          <button type="submit" disabled={pending} className="h-11 rounded-xl bg-accent px-4 text-sm font-extrabold text-bg disabled:opacity-60">
            {pending ? "Saving…" : "Save"}
          </button>
        )}
        {url && !preview && (
          <button type="button" disabled={removing} onClick={() => startRemove(async () => setRemoveMsg(await removeAgentAvatar()))} className="h-11 rounded-xl px-3 text-sm font-semibold text-text-2">
            Remove
          </button>
        )}
      </div>
      <p className="text-center text-xs text-text-2">A clear photo of your face works best. JPG, PNG or WebP, up to 3 MB.</p>
      {msg.error && <p role="alert" className="text-[13px] font-semibold text-warn">{msg.error}</p>}
      {msg.done && <p role="status" className="text-[13px] font-semibold text-good-text">{msg.done}</p>}
    </form>
  );
}

export function AgentProfileForm({ bio, phone, areas }: { bio: string; phone: string; areas: string[] }) {
  const [state, action, pending] = useActionState<AgentProfileState, FormData>(saveAgentProfile, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-[13px] font-bold">
        About Me
        <textarea name="bio" defaultValue={bio} maxLength={600} className={`${field} h-28 py-2`} placeholder="Licensed real estate professional focused on rentals and tenant placement." />
      </label>
      <label className="flex flex-col gap-1 text-[13px] font-bold">
        Phone
        <input name="phone" defaultValue={phone} maxLength={30} inputMode="tel" className={`${field} h-12`} />
      </label>
      <label className="flex flex-col gap-1 text-[13px] font-bold">
        Service areas (separate with commas)
        <input name="areas" defaultValue={areas.join(", ")} className={`${field} h-12`} placeholder="Baltimore City, Towson, Dundalk" />
      </label>
      {state.error && <p role="alert" className="text-[13px] font-semibold text-warn">{state.error}</p>}
      {state.done && <p role="status" className="text-[13px] font-semibold text-good-text">{state.done}</p>}
      <button type="submit" disabled={pending} className="glow h-[52px] rounded-2xl bg-accent text-base font-extrabold text-bg disabled:opacity-60">
        {pending ? "Saving…" : "Save profile"}
      </button>
    </form>
  );
}
