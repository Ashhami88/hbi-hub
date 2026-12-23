import { brand } from "@/config/brand";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";

/** Shared frame for sign-in, forgot password and set password: logo, name, glow line. */
export function AuthScreen({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-[390px] flex-1 flex-col gap-[18px] px-6 pt-8 pb-7">
      <div className="-mt-4 -mr-2 flex justify-end">
        <ThemeToggle />
      </div>
      <div className="flex flex-col items-center gap-3">
        <span className="logoglow">
          <Logo size={84} />
        </span>
        <div className="flex flex-col items-center gap-1">
          <h1 className="text-[30px] leading-none font-extrabold">
            {brand.appName}
          </h1>
          <span className="text-[11px] font-bold tracking-[3px] text-text-2">
            {brand.splashTagline}
          </span>
        </div>
        <span className="text-[13px] text-text-2">{brand.description}</span>
      </div>
      <div className="glowline" />
      {children}
    </div>
  );
}
