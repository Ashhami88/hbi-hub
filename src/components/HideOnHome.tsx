"use client";

import { usePathname } from "next/navigation";

/** Hides its children on one exact page (used to keep the phone tab row off the Control Center home). */
export function HideOnHome({
  home,
  children,
}: {
  home: string;
  children: React.ReactNode;
}) {
  return usePathname() === home ? null : <>{children}</>;
}
