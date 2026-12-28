"use client";

import { Check, Languages } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { LOCALES, LOCALE_COOKIE, LOCALE_LABELS } from "@/i18n/config";
import { useT } from "@/i18n/I18nProvider";

const YEAR = 60 * 60 * 24 * 365;

/** Saves the language in a cookie, so it outlives the sign-in, and reloads the page in it. */
export function LanguageSwitcher() {
  const t = useT();
  const pick = (locale: string) => {
    if (locale === t.locale) return;
    // eslint-disable-next-line react-hooks/immutability -- writing the cookie is the point of this click handler
    document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=${YEAR}; samesite=lax`;
    window.location.reload();
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" aria-label={t("Change language")}>
          <Languages /> {t.locale.toUpperCase()}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {LOCALES.map((locale) => (
          <DropdownMenuItem key={locale} lang={locale} aria-current={locale === t.locale || undefined} onSelect={() => pick(locale)}>
            {LOCALE_LABELS[locale]} {locale === t.locale && <Check />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
