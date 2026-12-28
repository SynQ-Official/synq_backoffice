import { cookies, headers } from "next/headers";
import { LOCALE_COOKIE, resolveLocale } from "./config";
import { makeT } from "./translate";

/** Server components and metadata only. */
export async function getLocale() {
  return resolveLocale((await cookies()).get(LOCALE_COOKIE)?.value, (await headers()).get("accept-language"));
}

export const getT = async () => makeT(await getLocale());
