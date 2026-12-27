"use client";

import { useState, useTransition } from "react";
import { HelpCircle } from "lucide-react";
import { askQuestion, type ActionState } from "@/app/owner/actions";
import { primaryButton, secondaryButton } from "./Section";

/** One question about finished work. The review time moves out after the pro or HBI replies. */
export function AskQuestion({ jobId }: { jobId: string }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [state, setState] = useState<ActionState>({});
  const [pending, start] = useTransition();

  if (state.done)
    return (
      <p role="status" className="text-sm leading-snug font-bold text-good-text">
        {state.done}
      </p>
    );
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className={`${secondaryButton} flex items-center justify-center gap-2`}>
        <HelpCircle aria-hidden size={16} /> Ask a question
      </button>
    );
  return (
    <div className="flex flex-col gap-2.5">
      <label htmlFor={`ask-${jobId}`} className="text-[13px] leading-snug text-text-2">
        Ask the pro or HBI one question about this work. You can ask once per job. Don&apos;t include phone numbers or entry codes.
      </label>
      <textarea
        id={`ask-${jobId}`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={2000}
        rows={3}
        className="resize-y rounded-xl border border-border bg-bg p-3 text-sm"
      />
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setOpen(false)} className={secondaryButton}>
          Cancel
        </button>
        <button
          type="button"
          disabled={pending || !text.trim()}
          onClick={() => start(async () => setState(await askQuestion(jobId, text)))}
          className={primaryButton}
        >
          {pending ? "Sending…" : "Send question"}
        </button>
      </div>
      {state.error && (
        <p role="alert" className="text-[13px] font-semibold text-warn">
          {state.error}
        </p>
      )}
    </div>
  );
}
