import { Suspense } from "react";
import Link from "next/link";
import { Loading, guardSide } from "@/components/SideGuard";
import { CardLabel, tenantCard } from "@/components/tenant/bits";
import { shortDate } from "@/config/tenant";
import { getTenantUpdates } from "@/lib/tenant-data";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Documents />
    </Suspense>
  );
}

/** Documents (web portal menu): the tenant's signed forms, and forms still to sign. */
async function Documents() {
  const { user, blocked } = await guardSide("tenant");
  if (!user) return blocked;
  const forms = (await getTenantUpdates()).filter((u) => u.kind === "form");
  const signed = forms.filter((f) => f.signed_at);
  const toSign = forms.filter((f) => !f.signed_at);
  return (
    <div className="flex flex-col gap-3.5 pt-1">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-extrabold">Documents</h2>
        <span className="text-[13px] text-text-2">
          Your signed forms. Each one keeps the exact text you signed.
        </span>
      </div>
      {signed.length === 0 && (
        <div className={tenantCard}>
          <span className="text-[15px] font-bold">No signed forms yet</span>
          <span className="text-[13px] text-text-2">
            Forms you sign in Updates are kept here.
          </span>
        </div>
      )}
      {signed.map((f) => (
        <Link
          key={f.id}
          href={`/tenant/updates/${f.id}`}
          className={`${tenantCard} flex-row items-center justify-between gap-2.5`}
        >
          <span className="flex flex-col gap-[3px]">
            <span className="text-[15px] font-bold">{f.title}</span>
            <span className="text-xs text-text-2">
              Signed {shortDate(f.signed_at)}
            </span>
          </span>
          <CardLabel>VIEW</CardLabel>
        </Link>
      ))}
      {toSign.length > 0 && (
        <Link href="/tenant/updates" className="text-sm font-bold text-accent">
          {toSign.length} form{toSign.length > 1 ? "s" : ""} still to sign in
          Updates
        </Link>
      )}
    </div>
  );
}
