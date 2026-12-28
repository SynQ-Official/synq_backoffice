import { account } from "./account.ts";
import { care } from "./care.ts";
import { common } from "./common.ts";
import { ops } from "./ops.ts";

/** French of every text, keyed by its English. One file per area; a text used everywhere goes in `common`. */
export const FR: Record<string, string> = { ...account, ...care, ...ops, ...common };
