import { AuthScreen } from "@/components/AuthScreen";
import { SignUpForm } from "./SignUpForm";

export default function SignUpPage({ searchParams }: PageProps<"/sign-up">) {
  return (
    <AuthScreen>
      <Form searchParams={searchParams} />
    </AuthScreen>
  );
}

async function Form({
  searchParams,
}: Pick<PageProps<"/sign-up">, "searchParams">) {
  const { role } = await searchParams;
  const start = role === "owner" || role === "agent" ? role : "pro";
  return <SignUpForm startRole={start} />;
}
