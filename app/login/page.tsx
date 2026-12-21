import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import LoginForm from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function Login() {
  if (await getSessionUser()) redirect("/home");
  const testOn = process.env.ENABLE_TEST_LOGIN !== "false";
  return (
    <main className="phone">
      <div className="col" style={{ alignItems: "center", gap: 12 }}>
        <svg className="logoglow" role="img" aria-label="HBI logo" width="84" height="84" viewBox="0 0 120 120"><rect x="12" y="12" width="96" height="96" rx="24" fill="#FFFFFF"/><path d="M34 90 V52 L60 30 L86 52 V90" fill="none" stroke="#000000" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/><circle cx="60" cy="62" r="9" fill="#7DD3FC"/><path d="M55 66 H65 L68 84 H52 Z" fill="#7DD3FC"/></svg>
        <div className="col" style={{ alignItems: "center", gap: 4 }}>
          <h1 style={{ margin: 0, fontSize: 30, lineHeight: 1, fontWeight: 800, letterSpacing: 4 }}>HBI</h1>
          <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: 3, color: "#A3A3A3" }}>PROPERTY MANAGEMENT</span>
        </div>
        <span style={{ fontSize: 13, color: "#D4D4D4" }}>One hub for pros, owners, tenants and agents</span>
      </div>
      <div className="glowline" />
      <LoginForm testOn={testOn} />
    </main>
  );
}
