import { getSide, sides, type AppRole } from "@/config/sides";

/** Can this person open this side? Used by the sign-in check and every screen. */
export function canOpenSide(roles: readonly AppRole[], side: AppRole): boolean {
  return roles.includes(side);
}

/** Where to send someone after sign-in when no side was picked: their first side. */
export function homePathFor(roles: readonly AppRole[]): string | null {
  const first = sides.find((s) => roles.includes(s.role));
  return first ? first.path : null;
}

/** Only allow redirects to our own pages, never to another website. */
export function safeNextPath(
  next: string | null | undefined,
  fallback = "/",
): string {
  if (
    !next ||
    !next.startsWith("/") ||
    next.startsWith("//") ||
    next.includes("\\")
  ) {
    return fallback;
  }
  return next;
}

export function isAppRole(value: unknown): value is AppRole {
  return typeof value === "string" && getSide(value) !== undefined;
}
