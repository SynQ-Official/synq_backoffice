// Run with: node --test src/lib/ai-quality.test.mjs   (Node 22.6+ strips the TypeScript types itself; no extra dependency)
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { canToggle, pct, surfaceRows } from "./ai-quality.ts";

describe("pct", () => {
  it("formats rates and never prints NaN", () => {
    assert.equal(pct(0.125), "12.5%");
    assert.equal(pct(1), "100%");
    assert.equal(pct(null), "—");
    assert.equal(pct(Number.NaN), "—");
  });
});

describe("surfaceRows", () => {
  it("lists every surface, flags high fallback rates, and fills missing surfaces with zeros", () => {
    const rows = surfaceRows({ decisions: { total: 12, surfaces: { CHECKIN: { total: 10, fallback: 3, safetyYield: 0, fallbackRate: 0.3, safetyYieldRate: 0 } } } });
    assert.deepEqual(rows.map((r) => r.surface), ["CHECKIN", "ACTIVITY", "JOURNAL_SYNTHESIS", "INSIGHT"]);
    assert.equal(rows[0].warn, true);
    assert.deepEqual(rows[1], { surface: "ACTIVITY", label: "Lumina activities", total: 0, fallbackRate: null, safetyYieldRate: null, warn: false });
  });
});

describe("canToggle", () => {
  it("never allows switching a safety rule, even if the API marked it unlocked", () => {
    assert.equal(canToggle({ id: "safety.risk_high", locked: false }), false);
    assert.equal(canToggle({ id: "activity.sleep_dip", locked: true }), false);
    assert.equal(canToggle({ id: "activity.sleep_dip", locked: false }), true);
  });
});
