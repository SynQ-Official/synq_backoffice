import type { Locale } from "./config.ts";
import { FR } from "./fr/index.ts";

export type Vars = Record<string, string | number>;

export interface T {
  /** The English text is the key; French comes from src/i18n/fr. `{name}` placeholders are filled from `vars`. */
  (text: string, vars?: Vars): string;
  /** Singular or plural by the reader's language rule; `{count}` is filled in. */
  n: (count: number, one: string, other: string, vars?: Vars) => string;
  locale: Locale;
}

const fill = (text: string, vars?: Vars) => (vars ? text.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match)) : text);

/** Marks a text kept in a constant, translated later with `t(constant)`: the coverage test reads it here. */
export const msg = (text: string): string => text;

export function makeT(locale: Locale): T {
  // A text the API sends and nobody translated stays as sent. src/i18n/coverage.test.mjs refuses a missing text of our own.
  const lookup = (text: string) => (locale === "fr" && Object.hasOwn(FR, text) ? FR[text] : text);
  const t = ((text, vars) => fill(lookup(text), vars)) as T;
  t.n = (count, one, other, vars) => t(new Intl.PluralRules(locale).select(count) === "one" ? one : other, { count, ...vars });
  t.locale = locale;
  return t;
}
