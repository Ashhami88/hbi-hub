"use client";
import { useActionState, useState } from "react";
import { signIn } from "../actions";
import { ROLES, type Role } from "@/lib/users";

export default function LoginForm({ testOn }: { testOn: boolean }) {
  const [role, setRole] = useState<Role>("pro");
  const [state, action, pending] = useActionState(signIn, null);
  const cur = ROLES.find((r) => r.id === role)!;
  return (
    <form action={action} style={{ display: "contents" }}>
      <input type="hidden" name="role" value={role} />
      <div className="col" style={{ gap: 8 }}>
        <span className="lbl">I&apos;m signing in as</span>
        <div className="roles">
          {ROLES.map((r) => (
            <button type="button" key={r.id} aria-pressed={role === r.id} onClick={() => setRole(r.id)}
              className={"role" + (r.id === "team" ? " full" : "")}>
              <span>{r.label}</span><em>{r.note}</em>
            </button>
          ))}
        </div>
      </div>
      <div className="col" style={{ gap: 12 }}>
        <div className="col" style={{ gap: 6 }}>
          <label className="lbl" htmlFor="email">Email or phone</label>
          <input id="email" name="email" type="text" autoComplete="off" placeholder="you@example.com" />
        </div>
        <div className="col" style={{ gap: 6 }}>
          <div className="between"><label className="lbl" htmlFor="password">Password</label>
            <button type="button" className="link">Forgot password?</button></div>
          <input id="password" name="password" type="password" autoComplete="off" placeholder="Password" />
        </div>
      </div>
      {state?.error && <p className="err" role="alert">{state.error}</p>}
      <div className="col" style={{ gap: 10 }}>
        <button className="signin glow" disabled={pending}>{pending ? "Signing in…" : "Sign in as " + cur.label}</button>
        <button type="button" className="faceid">
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 8V6a2 2 0 0 1 2-2h2"/><path d="M16 4h2a2 2 0 0 1 2 2v2"/><path d="M20 16v2a2 2 0 0 1-2 2h-2"/><path d="M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M9 10v1"/><path d="M15 10v1"/><path d="M9.5 15a3.5 3.5 0 0 0 5 0"/></svg>Use Face ID
        </button>
      </div>
      <div className="foot">
        <span style={{ fontSize: 13, color: "#A3A3A3" }}>{cur.join}</span>
        {testOn && <span style={{ fontSize: 11, color: "#737373" }}>Test mode · leave email and password blank to sign in as the sample {cur.label}</span>}
      </div>
    </form>
  );
}
