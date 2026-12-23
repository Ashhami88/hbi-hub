"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** While there are no offers, look again every 20 seconds (until live push comes in a later phase). */
export function AutoRefresh({ seconds = 20 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => router.refresh(), seconds * 1000);
    return () => clearInterval(t);
  }, [router, seconds]);
  return null;
}
