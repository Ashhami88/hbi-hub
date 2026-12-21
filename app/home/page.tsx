import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { signOut } from "../actions";

export const dynamic = "force-dynamic";

const HOMES: Record<string, { title: string; next: string[] }> = {
  pro: { title: "Offers", next: ["Job offers", "Job board", "Profile and standing"] },
  owner: { title: "Properties", next: ["Needs you", "Request repair", "Reports and statements"] },
  tenant: { title: "Home", next: ["Pay rent", "Repairs", "Updates and forms"] },
  agent: { title: "Showing blocks", next: ["Open blocks", "My blocks"] },
  team: { title: "Control", next: ["Jobs", "Announcements", "Team and residents"] },
};

export default async function Home() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const h = HOMES[user.role];
  return (
    <main className="phone">
      <div className="top">
        <div><div className="muted">HBI Hub · {user.role}</div><h1 style={{ margin: 0, fontSize: 24 }}>Hi, {user.name}</h1></div>
        <form action={signOut}><button className="ghost">Sign out</button></form>
      </div>
      <div className="glowline" />
      <section className="card">
        <h2 style={{ margin: "0 0 8px" }}>{h.title}</h2>
        <p className="muted">This screen is built in a later phase. Coming here:</p>
        <ul>{h.next.map((n) => <li key={n}>{n}</li>)}</ul>
      </section>
    </main>
  );
}
