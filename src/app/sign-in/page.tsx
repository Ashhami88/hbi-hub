import { Suspense } from "react";
import { AuthScreen } from "@/components/AuthScreen";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { DevSignIn } from "./DevSignIn";
import { SignInForm } from "./SignInForm";

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <AuthScreen>
      {process.env.NODE_ENV === "development" && <DevSignIn />}
      <Suspense fallback={<SignInForm />}>
        <SignInWithNotice searchParams={searchParams} />
      </Suspense>
    </AuthScreen>
  );
}

async function SignInWithNotice({
  searchParams,
}: Pick<PageProps<"/sign-in">, "searchParams">) {
  const { link } = await searchParams;
  const notice = !isSupabaseConfigured
    ? "Sign-in isn't connected yet. HBI is finishing setup."
    : link === "expired"
      ? "That link has expired or was already used. Ask HBI for a new one."
      : undefined;
  return <SignInForm notice={notice} />;
}
