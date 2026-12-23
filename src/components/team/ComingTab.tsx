import { SignOutButton } from "@/components/SideGuard";

/** A Control center tab that is guarded already but built in a later Phase 6 step. */
export function ComingTab({ title, line }: { title: string; line: string }) {
  return (
    <div className="flex flex-col gap-3.5 pt-2">
      <h2 className="text-[22px] font-extrabold">{title}</h2>
      <div className="flex flex-col gap-1 rounded-2xl border border-border bg-surface p-4">
        <span className="text-[15px] font-bold">Coming next</span>
        <span className="text-[13px] text-text-2">{line}</span>
      </div>
      <div className="mt-4">
        <SignOutButton />
      </div>
    </div>
  );
}
