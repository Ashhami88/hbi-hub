import Link from "next/link";
import { AuthScreen } from "@/components/AuthScreen";

export default function Thanks() {
  return (
    <AuthScreen>
      <div className="flex flex-1 flex-col gap-3 text-center">
        <h2 className="text-xl font-extrabold">Application received</h2>
        <p className="text-[14px] text-text-2">
          Thank you. HBI will review it and let you know by email once you are
          approved. Until then, you can&apos;t sign in to your side.
        </p>
        <Link
          href="/sign-in"
          className="glow mt-2 flex h-[54px] items-center justify-center rounded-[14px] bg-text text-base font-extrabold text-bg"
        >
          Back to sign in
        </Link>
      </div>
    </AuthScreen>
  );
}
