import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { quickSignIn } from "../actions";
import { TEST_USERS } from "@/lib/users";
import LoginForm from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function Login() {
  if (await getSessionUser()) redirect("/home");
  const testOn = process.env.ENABLE_TEST_LOGIN !== "false";
  return (
    <main className="wrap">
      <div className="brand">
        <h1>HBI Hub</h1><small>BY HBI PROPERTY MANAGEMENT</small>
        <p>One hub for pros, owners, tenants and agents</p>
      </div>
      <div className="glowline" />
      <LoginForm />
      {testOn && (
        <section className="test" aria-label="Test users">
          <h2>TEST USERS · FAKE ACCOUNTS ONLY</h2>
          {TEST_USERS.map((u) => (
            <form action={quickSignIn} key={u.id}>
              <input type="hidden" name="userId" value={u.id} />
              <button className="testbtn"><b>{u.name}</b><span>{u.role} · {u.blurb}</span></button>
            </form>
          ))}
          <p className="muted" style={{ margin: 0 }}>Test password: hbi-test</p>
        </section>
      )}
    </main>
  );
}
