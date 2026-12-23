import { Suspense } from "react";
import Link from "next/link";
import { Loading, guardSide } from "@/components/SideGuard";
import { SignForm } from "@/components/tenant/SignForm";
import { MarkSeen } from "@/components/tenant/UpdateBits";
import { clock, when } from "@/config/repairs";
import { shortDate } from "@/config/tenant";
import {
  getMySignature,
  getTenantHome,
  getTenantUpdates,
} from "@/lib/tenant-data";

export default function Page({ params }: PageProps<"/tenant/updates/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <FormScreen params={params} />
    </Suspense>
  );
}

/** One form: the full text, then sign it, or your signed copy. */
async function FormScreen({
  params,
}: Pick<PageProps<"/tenant/updates/[id]">, "params">) {
  const { user, blocked } = await guardSide("tenant");
  if (!user) return blocked;
  const { id } = await params;
  const [updates, home, signature] = await Promise.all([
    getTenantUpdates(),
    getTenantHome(),
    getMySignature(id),
  ]);
  const form = updates.find((u) => u.id === id && u.kind === "form");

  if (!form || !home) {
    return (
      <section className="flex flex-col gap-3 pt-4">
        <h2 className="text-xl font-extrabold">Form not found</h2>
        <Link href="/tenant/updates" className="text-sm font-bold text-accent">
          Back to updates
        </Link>
      </section>
    );
  }

  // A signed form shows the exact text that was signed, even if HBI sends a new version later.
  const title = signature?.form_title ?? form.title;
  const body = signature?.form_body ?? form.body;

  return (
    <div className="flex flex-col gap-3.5 pt-1">
      <MarkSeen ids={[form.id]} />
      <Link href="/tenant/updates" className="text-sm font-bold text-accent">
        ‹ Back to updates
      </Link>
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-extrabold">{title}</h2>
        <span className="text-xs text-text-2">
          Sent {shortDate(form.created_at)}
        </span>
      </div>
      <div className="rounded-2xl border border-border bg-surface p-4 text-[13px] leading-[1.55] whitespace-pre-line">
        {body}
      </div>

      {signature ? (
        <div className="flex flex-col gap-1 rounded-2xl border border-good bg-good/10 p-4">
          <span className="text-[15px] font-bold text-good-text">
            Signed {shortDate(signature.signed_at)}
          </span>
          <span className="text-[13px]">
            {signature.typed_name} · {clock(signature.signed_at)} · A copy stays
            here for you.
          </span>
          <span className="text-xs text-text-2">
            You checked: &ldquo;{signature.agreed_text}.&rdquo; Saved{" "}
            {when(signature.signed_at)}.
          </span>
        </div>
      ) : (
        <SignForm updateId={form.id} fullName={home.full_name} />
      )}
    </div>
  );
}
