import { Suspense } from "react";
import Link from "next/link";
import { Loading, guardSide } from "@/components/SideGuard";
import { CardLabel, tenantCard } from "@/components/tenant/bits";
import {
  GotItButton,
  MarkSeen,
  NoticesEmailToggle,
} from "@/components/tenant/UpdateBits";
import { shortDate, updateTag } from "@/config/tenant";
import { getTenantHome, getTenantUpdates } from "@/lib/tenant-data";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Updates />
    </Suspense>
  );
}

/** Updates (spec 3.4): forms to sign, notices with Got it, announcements. */
async function Updates() {
  const { user, blocked } = await guardSide("tenant");
  if (!user) return blocked;
  const [home, updates] = await Promise.all([
    getTenantHome(),
    getTenantUpdates(),
  ]);
  const forms = updates.filter((u) => u.kind === "form");
  const toSign = forms.filter((f) => !f.signed_at);
  const signed = forms.filter((f) => f.signed_at);
  const notices = updates.filter((u) => u.kind === "notice");
  const news = updates.filter((u) => u.kind === "announcement");

  return (
    <div className="flex flex-col gap-3.5 pt-1">
      <MarkSeen ids={updates.map((u) => u.id)} />
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-extrabold">Updates</h2>
        <span className="text-[13px] text-text-2">
          Notices and forms from HBI Property Management.
        </span>
      </div>

      {toSign.length > 0 && (
        <>
          <span className="text-[13px] font-bold">Needs your signature</span>
          {toSign.map((f) => (
            <Link
              key={f.id}
              href={`/tenant/updates/${f.id}`}
              className={`${tenantCard} flex-row items-center justify-between gap-2.5`}
            >
              <span className="flex flex-col gap-[3px]">
                <span className="text-[15px] font-bold">{f.title}</span>
                <span className="text-xs text-text-2">
                  Sent {shortDate(f.created_at)}
                </span>
              </span>
              <span className="whitespace-nowrap text-xs font-bold text-accent">
                Sign now
              </span>
            </Link>
          ))}
        </>
      )}

      {notices.length > 0 && (
        <>
          <span className="text-[13px] font-bold">Notices</span>
          {notices.map((n) => (
            <div key={n.id} className={tenantCard}>
              <span className="text-[15px] font-bold">{n.title}</span>
              <span className="text-xs text-text-2">
                Posted {shortDate(n.created_at)}
              </span>
              <p className="text-[13px] leading-normal whitespace-pre-line">
                {n.body}
              </p>
              <GotItButton updateId={n.id} done={!!n.acknowledged_at} />
            </div>
          ))}
        </>
      )}

      {news.length > 0 && (
        <>
          <span className="text-[13px] font-bold">Announcements</span>
          {news.map((a) => (
            <div key={a.id} className={tenantCard}>
              <span className="text-[11px] font-bold tracking-[1px] text-accent">
                {updateTag.announcement}
              </span>
              <span className="text-[15px] font-bold">{a.title}</span>
              <p className="text-[13px] leading-normal whitespace-pre-line text-text-2">
                {a.body}
              </p>
              <span className="text-xs text-text-3">
                {shortDate(a.created_at)}
              </span>
            </div>
          ))}
        </>
      )}

      {updates.length === 0 && (
        <div className={tenantCard}>
          <span className="text-[15px] font-bold">Nothing yet</span>
          <span className="text-[13px] text-text-2">
            Notices, forms and announcements from HBI show here.
          </span>
        </div>
      )}

      {home && <NoticesEmailToggle on={home.notices_email} />}

      {signed.length > 0 && (
        <>
          <span className="text-[13px] font-bold">Signed forms</span>
          {signed.map((f) => (
            <Link
              key={f.id}
              href={`/tenant/updates/${f.id}`}
              className={`${tenantCard} flex-row items-center justify-between gap-2.5`}
            >
              <span className="flex flex-col gap-[3px]">
                <span className="text-[15px] font-bold">{f.title}</span>
                <span className="text-xs text-text-2">
                  Signed {shortDate(f.signed_at)} · your copy
                </span>
              </span>
              <CardLabel>VIEW</CardLabel>
            </Link>
          ))}
        </>
      )}
    </div>
  );
}
