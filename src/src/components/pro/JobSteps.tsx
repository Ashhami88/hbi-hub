"use client";

import { useRef, useState, useTransition } from "react";
import { Camera } from "lucide-react";
import {
  addPhoto,
  checkIn,
  closeJob,
  type ActionState,
} from "@/app/pro/actions";
import { clock } from "@/config/repairs";

const bigButton =
  "h-[54px] rounded-[14px] bg-text text-base font-extrabold text-bg disabled:opacity-60";

function ErrorLine({ state }: { state: ActionState }) {
  return state.error ? (
    <p role="alert" className="text-[13px] font-semibold text-warn">
      {state.error}
    </p>
  ) : null;
}

export function CheckInButton({ jobId }: { jobId: string }) {
  const [state, setState] = useState<ActionState>({});
  const [pending, start] = useTransition();
  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() => start(async () => setState(await checkIn(jobId)))}
        className={bigButton}
      >
        {pending ? "Checking in…" : "I'm here · Check in"}
      </button>
      <ErrorLine state={state} />
    </>
  );
}

/** Checked-in note with the lockbox code, then "Start the job · Add photos" (prototype). */
export function CheckedIn({
  jobId,
  checkedInAt,
  lockbox,
  photos,
}: {
  jobId: string;
  checkedInAt: string | null;
  lockbox: string;
  photos: { before?: string | null; after?: string | null };
}) {
  const hasAny = photos.before !== undefined || photos.after !== undefined;
  const [showPhotos, setShowPhotos] = useState(hasAny);
  return (
    <>
      <div className="flex flex-col gap-1 rounded-[14px] border border-good bg-surface p-3.5">
        <span className="text-sm font-bold text-good-text">
          Checked in at {clock(checkedInAt)}
        </span>
        <span className="text-[13px] text-text-2">
          Lockbox code:{" "}
          {lockbox
            ? lockbox.replace(/(\d)(?=\d)/g, "$1 ")
            : "none on file. Call HBI."}
        </span>
      </div>
      {showPhotos ? (
        <PhotoStep jobId={jobId} photos={photos} />
      ) : (
        <button
          type="button"
          onClick={() => {
            setShowPhotos(true);
            window.scrollTo({ top: 0 });
          }}
          className={bigButton}
        >
          Start the job · Add photos
        </button>
      )}
    </>
  );
}

function PhotoStep({
  jobId,
  photos,
}: {
  jobId: string;
  photos: { before?: string | null; after?: string | null };
}) {
  const [state, setState] = useState<ActionState>({});
  const [pending, start] = useTransition();
  const ready = photos.before !== undefined && photos.after !== undefined;
  return (
    <section
      className="flex flex-col gap-3.5"
      aria-label="Before and after photos"
    >
      <div className="flex flex-col gap-1">
        <span className="text-xs font-bold text-good-text">
          STEP 2 OF 3 · PHOTOS
        </span>
        <span className="text-xl font-extrabold">Before and after</span>
        <span className="text-[13px] text-text-2">
          The job can&apos;t close until both photos are in.
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <PhotoSlot jobId={jobId} kind="before" url={photos.before} />
        <PhotoSlot jobId={jobId} kind="after" url={photos.after} />
      </div>
      {ready ? (
        <button
          type="button"
          disabled={pending}
          onClick={() => start(async () => setState(await closeJob(jobId)))}
          className={bigButton}
        >
          {pending ? "Closing…" : "Close the job"}
        </button>
      ) : (
        <button type="button" disabled className={`${bigButton} opacity-60`}>
          Add both photos to close
        </button>
      )}
      <ErrorLine state={state} />
    </section>
  );
}

/** A big tap target that opens the camera (or photo picker) and uploads right away. */
function PhotoSlot({
  jobId,
  kind,
  url,
}: {
  jobId: string;
  kind: "before" | "after";
  url: string | null | undefined;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<ActionState>({});
  const [pending, start] = useTransition();
  const added = url !== undefined;
  const title = kind === "before" ? "Before" : "After";

  const upload = (file: File | undefined) => {
    if (!file) return;
    const form = new FormData();
    form.set("jobId", jobId);
    form.set("kind", kind);
    form.set("photo", file);
    start(async () => setState(await addPhoto(form)));
    if (input.current) input.current.value = "";
  };

  return (
    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        disabled={pending}
        onClick={() => input.current?.click()}
        aria-label={
          added
            ? `${title} photo added. Tap to retake`
            : `Add the ${kind} photo`
        }
        className={`relative flex h-[190px] flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border border-dashed p-2.5 ${
          added ? "border-good bg-surface" : "border-text-3 bg-surface"
        }`}
      >
        {url ? (
          // Signed link to private storage; next/image would need the storage host whitelisted.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={url}
            alt=""
            className="absolute inset-0 h-full w-full object-cover opacity-50"
          />
        ) : null}
        <Camera aria-hidden="true" size={28} className="relative" />
        <span className="relative text-sm font-bold">{title}</span>
        <span className="relative text-xs text-text-2">
          {pending
            ? "Uploading…"
            : added
              ? "Added · tap to retake"
              : "Tap to add"}
        </span>
      </button>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
        capture="environment"
        className="hidden"
        aria-label={`${title} photo file`}
        onChange={(e) => upload(e.target.files?.[0])}
      />
      <ErrorLine state={state} />
    </div>
  );
}
