import Link from "next/link";
import { BadgeCheck, ChevronRight, MapPin } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import type { ProIdentity } from "@/lib/pro-data";

/**
 * Compact professional identity under the greeting. A business name leads when
 * there is one; otherwise the pro's own name does. "Verified" shows only when
 * license, insurance and background checks have all been reviewed.
 */
export function IdentityCard({
  identity,
  avatarUrl,
}: {
  identity: ProIdentity;
  avatarUrl: string | null;
}) {
  const business = identity.business_name.trim();
  const headline = business || identity.full_name;
  const trades = identity.trades.slice(0, 2).join(" · ");
  const prompt = "text-accent";
  return (
    <Link
      href="/pro/profile"
      aria-label="View your professional profile"
      className="glass flex items-start gap-3 rounded-2xl border border-accent/40 p-3"
    >
      <Avatar url={avatarUrl} name={headline} size={48} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex items-center gap-2">
          <span className="truncate text-[16px] leading-tight font-extrabold">
            {headline}
          </span>
          {identity.verified ? (
            <span className="flex shrink-0 items-center gap-1 rounded-full bg-good/15 px-2 py-0.5 text-[11px] font-bold text-good-text">
              <BadgeCheck aria-hidden="true" size={12} /> Verified
            </span>
          ) : identity.partly_verified ? (
            <span className="shrink-0 rounded-full bg-warn/15 px-2 py-0.5 text-[11px] font-bold text-warn">
              In review
            </span>
          ) : null}
        </div>
        <span className="truncate text-[13px] font-semibold text-text-2">
          {trades || <span className={prompt}>Add your trade</span>}
        </span>
        {identity.bio && (
          <span className="truncate text-xs text-text-3">{identity.bio}</span>
        )}
        <div className="mt-0.5 flex items-center justify-between gap-2 text-xs">
          <span className="flex min-w-0 items-center gap-1 text-text-2">
            <MapPin aria-hidden="true" size={12} className="shrink-0 text-accent" />
            <span className="truncate">
              {identity.area || <span className={prompt}>Add your service area</span>}
            </span>
          </span>
          <span className="flex shrink-0 items-center font-bold text-accent">
            View profile <ChevronRight aria-hidden="true" size={14} />
          </span>
        </div>
      </div>
    </Link>
  );
}
