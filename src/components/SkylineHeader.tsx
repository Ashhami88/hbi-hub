import type { ReactNode } from "react";

/** Screen header with the Baltimore skyline photo behind a dark fade. Shared by the Pro screens. */
export function SkylineHeader({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="rise relative -mx-5 overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-cover bg-[position:70%_55%]" style={{ backgroundImage: "url(/images/owner-skyline.jpg)" }} />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-r from-bg via-bg/60 to-bg/10" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-bg to-transparent" />
      <div className="relative flex flex-col gap-1 px-5 py-6">
        <h1 className="text-[28px] leading-none font-extrabold">{title}</h1>
        {sub && <span className="text-[13px] text-text-2">{sub}</span>}
        {children}
      </div>
    </div>
  );
}
