import { Suspense } from "react";
import { RootRedirect } from "@/components/RootRedirect";
import { homePathFor } from "@/lib/access";
import { getCurrentUser } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/** The front door: signed-in people go to their side, everyone else to sign-in. */
export default function Home() {
  return (
    <Suspense fallback={null}>
      <SendOnward />
    </Suspense>
  );
}

async function SendOnward() {
  const user = isSupabaseConfigured ? await getCurrentUser() : null;
  return <RootRedirect to={(user && homePathFor(user.roles)) ?? "/sign-in"} />;
}
