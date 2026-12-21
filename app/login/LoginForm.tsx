"use client";
import { useActionState, useState } from "react";
import { signIn } from "../actions";
import { ROLES, type Role } from "@/lib/users";

export default function LoginForm() {
  const [role, setRole] = useState<Role>("owner");
  const [state, action, pending] = useActionState(signIn, null);
  return (
    <form action={action} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <input type="hidden" name="role" value={role} />
      <label>I&apos;m signing in as</label>
      <div className="roles">
        {ROLES.map((r) => (
          <button type="button" key={r.id} aria-pressed={role === r.id} onClick={() => setRole(r.id)}
            className={"role" + (r.id === "team" ? " full" : "")}>
            <span>{r.label}</span><em>{r.note}</em>
          </button>
        ))}
      </div>
      <div className="field"><label htmlFor="email">Email or phone</label>
        <input id="email" name="email" type="text" autoComplete="username" placeholder="you@example.com" /></div>
      <div className="field"><label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" /></div>
      {state?.error && <p className="err" role="alert">{state.error}</p>}
      <button className="primary" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}
