import { Suspense } from "react";
import { Loading } from "@/components/SideGuard";
import { SendUpdateForm } from "@/components/team/SendUpdateForm";
import { guardTeamTab } from "@/components/team/StaffOnly";
import { shortDate } from "@/config/tenant";
import { createClient } from "@/lib/supabase/server";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Updates />
    </Suspense>
  );
}

type Sent = {
  id: string;
  kind: "announcement" | "notice" | "form";
  audience: string;
  title: string;
  place: string | null;
  created_at: string;
  sent_by: string | null;
  recipients: number;
  seen: number;
  acknowledged: number;
  signed: number;
};

const TEST_PLACE = "Automated test property";
const kindLabel = {
  announcement: "Announcement",
  notice: "Notice",
  form: "Form",
} as const;

/** Updates (spec 3.6): send, then the Sent list with "seen by 3 of 4". Admin and Leasing. */
async function Updates() {
  const { user, blocked } = await guardTeamTab("updates");
  if (!user) return blocked;
  const db = await createClient();
  const [props, units, sent] = await Promise.all([
    db.from("properties").select("id, name").order("name"),
    db.from("units").select("id, label, property:properties(name)"),
    db.rpc("sent_updates"),
  ]);
  const properties = (props.data ?? [])
    .filter((p) => p.name !== TEST_PLACE)
    .map((p) => ({ id: p.id as string, label: p.name as string }));
  const unitChoices = (
    (units.data ?? []) as unknown as {
      id: string;
      label: string;
      property: { name: string } | null;
    }[]
  )
    .filter((u) => u.property?.name !== TEST_PLACE)
    .map((u) => ({
      id: u.id,
      label: `${u.property?.name ?? "Property"} · ${u.label}`,
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
  const list = ((sent.data ?? []) as Sent[]).filter(
    (s) => !s.place?.startsWith(TEST_PLACE),
  );

  return (
    <div className="flex flex-col gap-3 pt-2">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-extrabold">Updates</h2>
        <span className="text-[13px] text-text-2">
          Send announcements, notices and forms to residents.
        </span>
      </div>
      <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
        <div className="lg:sticky lg:top-6">
          <SendUpdateForm properties={properties} units={unitChoices} />
        </div>
        <div className="flex flex-col gap-3">
          <span className="pt-2 text-[13px] font-bold lg:pt-0">Sent</span>
          {list.length === 0 && (
            <span className="text-[13px] text-text-2">Nothing sent yet.</span>
          )}
          {list.map((s) => {
            const progress =
              s.recipients === 0
                ? "no residents with an account yet"
                : s.kind === "form"
                  ? s.signed === s.recipients
                    ? `signed by all ${s.recipients}`
                    : `signed by ${s.signed} of ${s.recipients}`
                  : s.kind === "notice"
                    ? `seen by ${s.seen} of ${s.recipients} · ${s.acknowledged} tapped Got it`
                    : `seen by ${s.seen} of ${s.recipients}`;
            const done =
              s.recipients > 0 &&
              (s.kind === "form"
                ? s.signed
                : s.kind === "notice"
                  ? s.acknowledged
                  : s.seen) === s.recipients;
            return (
              <div
                key={s.id}
                className="flex flex-col gap-1 rounded-2xl border border-border bg-surface p-4"
              >
                <span className="text-[15px] font-bold">{s.title}</span>
                <span className="text-xs text-text-2">
                  {kindLabel[s.kind]} · {s.place ?? "Everyone"} ·{" "}
                  {shortDate(s.created_at)}
                  {s.sent_by ? ` · by ${s.sent_by}` : ""}
                </span>
                <span
                  className={`text-xs font-bold ${done ? "text-good-text" : "text-accent"}`}
                >
                  {progress}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
