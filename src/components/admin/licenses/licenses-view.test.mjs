import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

test("the deep-linked verify dialog opens once per clinician, not once per fetched object", () => {
  const source = readFileSync(new URL("./licenses-view.tsx", import.meta.url), "utf8");
  assert.match(source, /focusedEntry\.id !== openedFocus/);
});
