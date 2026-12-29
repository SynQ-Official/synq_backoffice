"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { setFormatLocale } from "@/lib/formatters";
import type { Locale } from "./config";
import { makeT, type T } from "./translate";

const I18nContext = createContext<T>(makeT("en"));

export function I18nProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  // Dates and numbers of the page's data: that data is only ever drawn in the browser, one language per page load.
  if (typeof window !== "undefined") setFormatLocale(locale);
  const t = useMemo(() => makeT(locale), [locale]);
  return <I18nContext.Provider value={t}>{children}</I18nContext.Provider>;
}

export const useT = () => useContext(I18nContext);

/** The spoken name of a dialog's close button, for the base components. */
export const CloseLabel = () => useT()("Close");
