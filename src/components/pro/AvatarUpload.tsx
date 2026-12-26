"use client";

import { useActionState, useState, useTransition } from "react";
import { Camera } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import {
  removeAvatar,
  uploadAvatar,
  type AvatarState,
} from "@/app/pro/profile/avatar-actions";

/** Add, change or remove the pro's picture or logo. Photos or logos, JPG/PNG/WebP, up to 3 MB. */
export function AvatarUpload({ url, name }: { url: string | null; name: string }) {
  const [state, action, pending] = useActionState<AvatarState, FormData>(
    uploadAvatar,
    {},
  );
  const [preview, setPreview] = useState<string | null>(null);
  const [removing, startRemove] = useTransition();
  const [removeMsg, setRemoveMsg] = useState<AvatarState>({});
  const shown = preview ?? url;
  const msg = removeMsg.error ?? removeMsg.done ? removeMsg : state;

  return (
    <form action={action} className="flex flex-col items-center gap-2.5">
      <Avatar url={shown} name={name} size={88} />
      <div className="flex flex-wrap items-center justify-center gap-2">
        <label className="flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-border px-3.5 text-sm font-bold">
          <Camera aria-hidden="true" size={16} />
          {url || preview ? "Change picture" : "Add picture or logo"}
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
          <button
            type="submit"
            disabled={pending}
            className="h-11 rounded-xl bg-accent px-4 text-sm font-extrabold text-black disabled:opacity-60"
          >
            {pending ? "Saving…" : "Save"}
          </button>
        )}
        {url && !preview && (
          <button
            type="button"
            disabled={removing}
            onClick={() =>
              startRemove(async () => setRemoveMsg(await removeAvatar()))
            }
            className="h-11 rounded-xl px-3 text-sm font-semibold text-text-2"
          >
            Remove
          </button>
        )}
      </div>
      <p className="text-center text-xs text-text-2">
        A clear photo of your face works best for tenants. A logo is fine for your business.
      </p>
      {msg.error && <p role="alert" className="text-[13px] font-semibold text-warn">{msg.error}</p>}
      {msg.done && <p role="status" className="text-[13px] font-semibold text-good-text">{msg.done}</p>}
    </form>
  );
}
