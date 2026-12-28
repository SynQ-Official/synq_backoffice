import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

test("a suspended clinician can still be deactivated", () => {
  const source = readFileSync(new URL("./psychologists-view.tsx", import.meta.url), "utf8");
  assert.match(source, /\(p\.status === "ACTIVE" \|\| p\.status === "SUSPENDED"\) && <Button[^\n]*setAction\("DEACTIVATED"\)/);
});
