import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { Suspense } from "react";
import { SignInFlow } from "@/components/admin/auth/sign-in-flow";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: t("Sign in · SynQ Admin"),
    robots: { index: false, follow: false },
  };
}

export default function AdminSignInPage() {
  return (
    <Suspense>
      <SignInFlow />
    </Suspense>
  );
}
