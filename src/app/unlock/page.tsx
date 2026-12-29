import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { UnlockFlow } from "@/components/admin/auth/password-reset-flow";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: t("Unblock this device · SynQ Admin"),
    robots: { index: false, follow: false },
    // The link carries a one-time secret: it must never leave in a Referer header.
    referrer: "no-referrer",
  };
}

/** Signed out on purpose. The link is not checked here: opening it must not consume it. */
export default async function UnlockPage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const raw = (await searchParams).token;
  return <UnlockFlow token={typeof raw === "string" && /^[A-Za-z0-9_-]{43}$/.test(raw) ? raw : null} />;
}
