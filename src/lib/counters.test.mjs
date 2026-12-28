// Run with: node --test src/lib/counters.test.mjs   (Node 22.6+ strips the TypeScript types itself; no extra dependency)
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { attentionItems as attentionItemsIn, attentionState, openCrisisTotal, readCounter } from "./counters.ts";
import { makeT } from "../i18n/translate.ts";

const en = makeT("en");
const fr = makeT("fr");
const attentionItems = (value) => attentionItemsIn(value, en);

const failure = new Error("network down");

describe("readCounter (H6: a counter that failed is never 0 nor green)", () => {
  it("a loaded total is ok", () => {
    assert.deepEqual(readCounter({ data: { total: 0 }, error: undefined, isLoading: false }), { state: "ok", value: 0 });
    assert.deepEqual(readCounter({ data: { total: 7 } }), { state: "ok", value: 7 });
  });

  it("no data and no error yet is loading", () => {
    assert.deepEqual(readCounter({ isLoading: true }), { state: "loading", value: null });
    assert.deepEqual(readCounter({}), { state: "loading", value: null });
  });

  it("a failed load is an error with no number, even when it has never been 0", () => {
    assert.deepEqual(readCounter({ error: failure, isLoading: false }), { state: "error", value: null });
  });

  it("a refresh that fails while an older number is displayed is an error, not that number", () => {
    assert.deepEqual(readCounter({ data: { total: 5 }, error: failure }), { state: "error", value: null });
  });
});

describe("attentionState (the banner never says all clear over a failed counter)", () => {
  const ok = (value) => ({ state: "ok", value });
  const error = { state: "error", value: null };
  const loading = { state: "loading", value: null };

  it("every counter ok and nothing waiting is clear", () => {
    assert.equal(attentionState([ok(0), ok(0)], 0), "clear");
  });

  it("one failed counter among zeros is an error, never clear", () => {
    assert.equal(attentionState([ok(0), error, ok(0)], 0), "error");
  });

  it("a failed counter beside known items is an error (the items are still shown by the view)", () => {
    assert.equal(attentionState([ok(3), error], 3), "error");
  });

  it("stale data with a failed refresh is an error", () => {
    assert.equal(attentionState([readCounter({ data: { total: 4 }, error: failure })], 0), "error");
  });

  it("loading with no failure is loading", () => {
    assert.equal(attentionState([ok(2), loading], 2), "loading");
  });

  it("known items and every counter ok is items", () => {
    assert.equal(attentionState([ok(2), ok(0)], 2), "items");
  });
});

describe("attentionItems (the banner items from the counters)", () => {
  const ok = (value) => ({ state: "ok", value });
  const failed = { state: "error", value: null };
  const counters = (over = {}) => ({ critical: ok(0), pending: ok(0), crisisBreached: ok(0), unrouted: ok(0), alertBreached: ok(0), ...over });
  const keys = (items) => items.map((i) => i.key);

  it("nothing waiting gives no items", () => {
    assert.deepEqual(attentionItems(counters()), []);
  });

  it("critical and other pending are split when both are known", () => {
    const items = attentionItems(counters({ critical: ok(2), pending: ok(5) }));
    assert.deepEqual(
      items.map((i) => [i.key, i.count, i.label, i.href]),
      [
        ["critical", 2, "critical crises pending", "/admin/crisis-events?severity=CRITICAL"],
        ["pending", 3, "other crises pending", "/admin/crisis-events"],
      ],
    );
  });

  it("a failed critical counter with a known pending total shows the pending total (not nothing)", () => {
    const items = attentionItems(counters({ critical: failed, pending: ok(5) }));
    assert.deepEqual(items.map((i) => [i.key, i.count, i.label, i.href]), [["pending", 5, "crises pending", "/admin/crisis-events"]]);
  });

  it("a failed critical counter and no pending waiting shows no pending item", () => {
    assert.deepEqual(attentionItems(counters({ critical: failed, pending: ok(0) })), []);
  });

  it("a failed pending counter keeps the known critical item and adds no other-pending item", () => {
    assert.deepEqual(keys(attentionItems(counters({ critical: ok(2), pending: failed }))), ["critical"]);
  });

  it("both pending counters failed give no pending item", () => {
    assert.deepEqual(attentionItems(counters({ critical: failed, pending: failed })), []);
  });

  it("the SLA and unrouted items link to the open lists", () => {
    const items = attentionItems(counters({ crisisBreached: ok(1), unrouted: ok(2), alertBreached: ok(3) }));
    assert.deepEqual(
      items.map((i) => [i.key, i.href]),
      [
        ["c-sla", "/admin/crisis-events?status=&sla_breached=true&open=true"],
        ["unrouted", "/admin/clinical-alerts?status=&unrouted=true&open=true"],
        ["a-sla", "/admin/clinical-alerts?status=&sla_breached=true&open=true"],
      ],
    );
  });
});

describe("openCrisisTotal (\"Nothing open\" only when every status loaded)", () => {
  const ok = (value) => ({ state: "ok", value });
  const failed = { state: "error", value: null };
  const loading = { state: "loading", value: null };

  it("sums pending, in progress and escalated when all loaded", () => {
    assert.equal(openCrisisTotal(ok(2), ok(3), ok(4)), 9);
  });

  it("zero when all loaded and all zero", () => {
    assert.equal(openCrisisTotal(ok(0), ok(0), ok(0)), 0);
  });

  it("null when any of the three failed (never Nothing open)", () => {
    assert.equal(openCrisisTotal(ok(0), ok(0), failed), null);
    assert.equal(openCrisisTotal(failed, ok(0), ok(0)), null);
    assert.equal(openCrisisTotal(ok(0), failed, ok(0)), null);
  });

  it("null while one is still loading", () => {
    assert.equal(openCrisisTotal(ok(0), loading, ok(0)), null);
  });
});

describe("in French", () => {
  it("builds the sentence in French", () => {
    const none = { state: "ok", value: 0 };
    const [item] = attentionItemsIn({ critical: none, pending: none, unrouted: none, alertBreached: none, crisisBreached: { state: "ok", value: 1 } }, fr);
    assert.equal(item.label, "crise(s) hors délai");
  });
});
