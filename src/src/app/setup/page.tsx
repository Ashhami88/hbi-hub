import { notFound } from "next/navigation";
import { SetupForm } from "./SetupForm";

/** Development-only: on the live site this page doesn't exist (Phase 8 security review). */
export default function SetupPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <SetupForm />;
}
