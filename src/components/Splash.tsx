import { brand } from "@/config/brand";
import { Logo } from "./Logo";

/**
 * Opening splash. Shown only on a fresh launch (spec 3): the boot script in
 * the layout marks the page once the splash has been seen this session, and
 * the CSS then hides it on every later screen and reload.
 */
export function Splash() {
  const fadeStart = `${(brand.splashMs - 400) / 1000}s`;
  return (
    <div
      className="splash fixed inset-0 z-50 flex flex-col items-center justify-center gap-[18px] bg-bg text-center"
      style={{ "--splash-delay": fadeStart } as React.CSSProperties}
      aria-hidden="true"
      data-testid="splash"
    >
      <Logo size={128} />
      <span className="text-[32px] font-extrabold">{brand.appName}</span>
      <span className="text-xs font-bold tracking-[1.4px] text-text-2">
        {brand.splashTagline}
      </span>
    </div>
  );
}
