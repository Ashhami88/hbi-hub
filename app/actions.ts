"use server";
import { redirect } from "next/navigation";
import { createSession, destroySession } from "@/lib/session";
import { findUserById, findUserByLogin, findUserByRole, ROLES, TEST_PASSWORD, type Role } from "@/lib/users";

const testLoginOn = () => process.env.ENABLE_TEST_LOGIN !== "false";

export async function signIn(_: unknown, form: FormData) {
  const role = String(form.get("role")) as Role;
  const email = String(form.get("email") ?? "");
  const password = String(form.get("password") ?? "");
  if (!ROLES.some((r) => r.id === role)) return { error: "Pick who you're signing in as." };
  // Test mode (like the prototype): blank fields sign in as the sample user for that role.
  if (testLoginOn() && !email.trim() && !password) {
    const t = findUserByRole(role);
    if (t) { await createSession(t.id); redirect("/home"); }
  }
  const user = findUserByLogin(email, role);
  if (!user || password !== TEST_PASSWORD) return { error: "That email or password doesn't match." };
  await createSession(user.id);
  redirect("/home");
}

export async function quickSignIn(form: FormData) {
  if (!testLoginOn()) return;
  const user = findUserById(String(form.get("userId")));
  if (!user) return;
  await createSession(user.id);
  redirect("/home");
}

export async function signOut() {
  await destroySession();
  redirect("/login");
}
