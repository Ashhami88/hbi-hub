// FAKE test accounts only. Real accounts come in a later phase.
export type Role = "pro" | "owner" | "tenant" | "agent" | "team";

export const ROLES: { id: Role; label: string; note: string; join: string }[] = [
  { id: "pro", label: "Pro", note: "Maintenance and inspections", join: "New pro? Apply to join the HBI network" },
  { id: "owner", label: "Owner", note: "My properties", join: "New owner? Get a management quote" },
  { id: "tenant", label: "Tenant", note: "My home and rent", join: "New tenant? Your invite comes from HBI" },
  { id: "agent", label: "Agent", note: "Showing blocks", join: "New agent? Apply to show homes for HBI" },
  { id: "team", label: "HBI team", note: "Control center", join: "HBI team accounts are set up by HBI" },
];

export type TestUser = { id: string; name: string; email: string; role: Role; blurb: string };

export const TEST_USERS: TestUser[] = [
  { id: "u-pro", name: "Jordan R. (sample)", email: "pro@test.hbi", role: "pro", blurb: "Plumbing · Handyman · Walkthroughs" },
  { id: "u-owner", name: "Dana (sample)", email: "owner@test.hbi", role: "owner", blurb: "Oak Ave duplex · Elm St rowhome" },
  { id: "u-tenant", name: "Alex Morgan (sample)", email: "tenant@test.hbi", role: "tenant", blurb: "Oak Ave · Unit B" },
  { id: "u-agent", name: "Sam (sample)", email: "agent@test.hbi", role: "agent", blurb: "Licensed showing agent" },
  { id: "u-team", name: "Ash", email: "team@test.hbi", role: "team", blurb: "Admin" },
];

export const TEST_PASSWORD = "hbi-test"; // fake accounts only

export function findUserById(id: string) {
  return TEST_USERS.find((u) => u.id === id);
}
export function findUserByRole(role: Role) {
  return TEST_USERS.find((u) => u.role === role);
}
export function findUserByLogin(email: string, role: Role) {
  const e = email.trim().toLowerCase();
  return TEST_USERS.find((u) => u.role === role && u.email === e);
}
