import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkPhone } from "./phone.ts";

describe("checkPhone", () => {
  const ok = [
    ["+971 50 123 4567", "contact", "+971501234567"],
    ["+216 71 123 456", "emergency", "+21671123456"],
    ["00216 20 123 456", "contact", "+21620123456"],
    ["190", "emergency", "190"],
    ["١٩٠", "emergency", "190"],
    ["+971\u00A050\u00A0123\u00A04567", "contact", "+971501234567"],
    ["\u200E+971 50 123 4567\u200F", "contact", "+971501234567"],
    ["٠٠٢١٦ ٢٠ ١٢٣ ٤٥٦", "contact", "+21620123456"],
    ["190\u200F", "emergency", "190"],
  ];
  for (const [raw, kind, phone] of ok) it(`accepts ${raw} (${kind})`, () => assert.deepEqual(checkPhone(raw, kind), { ok: true, phone }));

  const bad = [
    ["50 123 4567", "contact", "phoneCountryRequired"],
    ["190", "contact", "phoneCountryRequired"],
    ["+216 12 345", "contact", "phoneNotPossible"],
    ["+216 10 123 456", "emergency", "phoneNotValid"],
    ["+971 50 123 456", "contact", "phoneNotValid"],
    ["call me", "emergency", "isPhone"],
    ["", "contact", "isPhone"],
    ["1".repeat(33), "contact", "isPhone"],
  ];
  for (const [raw, kind, code] of bad) it(`refuses ${JSON.stringify(raw)} (${kind}) as ${code}`, () => assert.deepEqual(checkPhone(raw, kind), { ok: false, code }));
});
