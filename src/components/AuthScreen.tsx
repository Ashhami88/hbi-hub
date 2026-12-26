import { brand } from "@/config/brand";
import { GoldMark } from "./GoldMark";
import { Skyline } from "./Skyline";

/** Shared frame for sign-in, forgot password and set password: gold logo, skyline, glass card. */
export function AuthScreen({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="relative flex w-full flex-1 flex-col overflow-hidden"
      style={{
        background:
          "radial-gradient(120% 60% at 50% 0%, #14213d 0%, #070b14 55%, #000 100%)",
      }}
    >
      <div className="mx-auto flex w-full max-w-[390px] flex-1 flex-col px-5 pt-6 pb-5">
        <div className="flex flex-col items-center gap-2 text-center">
          <span className="logoglow">
            <GoldMark width={104} />
          </span>
          <h1 className="text-[34px] leading-none font-extrabold text-white">
            HBI <span className="font-extrabold italic text-accent">Hub</span>
          </h1>
          <span className="mt-1 text-[11px] font-semibold tracking-[5px] text-white/80">
            PROPERTY MANAGEMENT
          </span>
          <span className="flex items-center gap-3 text-[11px] tracking-[6px] text-white/70">
            <span className="h-px w-8 bg-accent" />
            REIMAGINED
            <span className="h-px w-8 bg-accent" />
          </span>
        </div>
        <div className="-mx-8 mt-3 overflow-hidden">
          <Skyline />
        </div>
        <div className="glass -mt-2 flex flex-1 flex-col gap-3.5 rounded-[28px] border border-accent/60 p-4 text-white">
          {children}
        </div>
        <p className="mt-4 flex items-center justify-center gap-2 text-xs text-white/70">
          <span className="h-px w-8 bg-accent/60" />
          {brand.companyName} · Enterprise-grade security
          <span className="h-px w-8 bg-accent/60" />
        </p>
      </div>
    </div>
  );
}
