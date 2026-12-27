import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

test("the sign-in screen claims no compliance label", () => {
  const source = readFileSync(new URL("./auth-layout.tsx", import.meta.url), "utf8");
  // No certification or legal assessment backs such a badge.
  assert.doesNotMatch(source, /RGPD|GDPR|HIPAA|HDS/);
});
