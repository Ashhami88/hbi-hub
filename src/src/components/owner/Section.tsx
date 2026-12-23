"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

export type ChipTone = "blue" | "green" | "amber" | "neutral";

const chipTone: Record<ChipTone, string> = {
  blue: "bg-accent text-bg",
  green: "bg-good text-bg",
  amber: "bg-warn text-bg",
  neutral: "bg-surface-2 text-text",
};

/** A NEEDS YOU section on the owner home: title, count chip, one-line summary when closed. */
export function Section({
  title,
  chip,
  tone = "neutral",
  summary,
  defaultOpen,
  children,
}: {
  title: string;
  chip: string;
  tone?: ChipTone;
  summary: string;
  defaultOpen: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="flex flex-col gap-2.5">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex min-h-[52px] w-full items-center justify-between gap-2.5 rounded-[14px] border border-border bg-surface px-3.5 text-left"
      >
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="text-[15px] font-extrabold">{title}</span>
          {!open && (
            <span className="text-xs font-semibold text-text-2">{summary}</span>
          )}
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <span
            className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-extrabold ${chipTone[tone]}`}
          >
            {chip}
          </span>
          <ChevronDown
            aria-hidden
            size={18}
            className={`text-text-2 transition-transform ${open ? "" : "-rotate-90"}`}
          />
        </span>
      </button>
      {open && children}
    </div>
  );
}

export { cardClass, primaryButton, secondaryButton } from "./styles";
