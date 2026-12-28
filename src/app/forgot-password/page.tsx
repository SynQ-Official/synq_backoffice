import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { ForgotPasswordFlow } from "@/components/admin/auth/password-reset-flow";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: t("Forgot password · SynQ Admin"),
    robots: { index: false, follow: false },
  };
}

export default function ForgotPasswordPage() {
  return <ForgotPasswordFlow />;
}
