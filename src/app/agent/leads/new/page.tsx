import Link from "next/link";
import { NewLeadForm } from "@/components/agent/LeadForms";

export default function Page() {
  return (
    <div className="flex flex-col gap-3 pt-2">
      <Link href="/agent/leads" className="text-[13px] font-bold text-accent">‹ My leads</Link>
      <h1 className="text-[26px] leading-tight font-extrabold">Add a lead</h1>
      <p className="text-xs text-text-3">Only add people who asked about a rental. Needs your license to be checked by HBI.</p>
      <NewLeadForm />
    </div>
  );
}
