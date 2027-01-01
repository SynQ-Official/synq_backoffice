// Run with: node --test src/i18n/coverage.test.mjs
// Fails when a text of the back office has no French, or is written in a screen without going through t().
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import ts from "typescript";
import { makeT } from "./translate.ts";
import { FR } from "./fr/index.ts";

const SRC = fileURLToPath(new URL("..", import.meta.url));
const TEXT_NAMES = new Set([
  "title", "label", "description", "placeholder", "aria-label", "alt", "hint", "header", "confirmLabel", "submitLabel", "cancelLabel", "emptyTitle",
  "emptyDescription", "trueLabel", "falseLabel", "successMessage", "errorTitle", "deadlineLabel", "subtitle", "help", "text", "message", "helper", "caption", "unit",
  "allLabel", "searchPlaceholder", "footer", "note", "name",
]);
/** Same in both languages, or not words: brands, codes, examples. */
const SAME = /^(SynQ|SynQ\.?|Mira|Lumina|Spark|Smart Journal|IANA|CSV|SLA|2FA|IP|ID|Redis|PostgreSQL|WebSocket|English|Français|[A-Z0-9_]+|[^\p{L}]*|[a-z0-9.+_-]+@[a-z0-9.-]+|https?:\S+)$/u;
const isText = (value) => /\p{L}{2}/u.test(value) && !SAME.test(value.trim());

function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return /[\\/](i18n|types|api|ui)$/.test(path) ? [] : files(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}
const clean = (text) => text.replace(/\s+/g, " ").trim();
const literal = (node) => (node && ts.isStringLiteralLike(node) ? node.text : null);

/** The literals a value can be: itself, or the branches of a condition. */
function literalsOf(node) {
  if (!node) return [];
  if (ts.isParenthesizedExpression(node)) return literalsOf(node.expression);
  if (ts.isConditionalExpression(node)) return [...literalsOf(node.whenTrue), ...literalsOf(node.whenFalse)];
  if (ts.isBinaryExpression(node)) return [ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.AmpersandAmpersandToken].includes(node.operatorToken.kind) ? [...literalsOf(node.left), ...literalsOf(node.right)] : [];
  if (ts.isTemplateExpression(node)) return [[node.head.text, ...node.templateSpans.map((span) => span.literal.text)].join(" ")];
  return literal(node) === null ? [] : [literal(node)];
}

export function scan(source, name = "x.tsx") {
  const file = ts.createSourceFile(name, source, ts.ScriptTarget.Latest, true, name.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const keys = [];
  const bare = [];
  const at = (node) => file.getLineAndCharacterOfPosition(node.getStart()).line + 1;
  const visit = (node) => {
    if (ts.isCallExpression(node)) {
      const callee = node.expression.getText();
      const args = callee === "t" || callee === "msg" ? [node.arguments[0]] : callee === "t.n" ? [node.arguments[1], node.arguments[2]] : [];
      for (const arg of args) for (const text of literalsOf(arg)) keys.push({ text, line: at(node) });
      if (/^toast(\.\w+)?$/.test(callee)) for (const text of literalsOf(node.arguments[0])) if (isText(text)) bare.push({ text, line: at(node) });
    }
    if (ts.isJsxText(node) && isText(clean(node.text))) bare.push({ text: clean(node.text), line: at(node) });
    if (ts.isJsxExpression(node) && !ts.isJsxAttribute(node.parent)) for (const text of literalsOf(node.expression)) if (isText(text)) bare.push({ text, line: at(node) });
    if (ts.isJsxAttribute(node) && TEXT_NAMES.has(node.name.getText()) && node.initializer) {
      const value = ts.isJsxExpression(node.initializer) ? node.initializer.expression : node.initializer;
      for (const text of literalsOf(value)) if (isText(text)) bare.push({ text, line: at(node) });
    }
    if (ts.isPropertyAssignment(node) && TEXT_NAMES.has(node.name.getText().replace(/['"]/g, ""))) for (const text of literalsOf(node.initializer)) if (isText(text)) bare.push({ text, line: at(node) });
    ts.forEachChild(node, visit);
  };
  visit(file);
  return { keys, bare };
}

const scanned = files(SRC).map((path) => ({ path: relative(SRC, path).replaceAll("\\", "/"), ...scan(readFileSync(path, "utf8"), path) }));
const placeholders = (text) => [...new Set(text.match(/\{\w+\}/g) ?? [])].sort();

describe("French of the back office", () => {
  it("has a French text for every t(), t.n() and msg()", () => {
    assert.deepEqual(scanned.flatMap(({ path, keys }) => keys.filter(({ text }) => !Object.hasOwn(FR, text)).map(({ text, line }) => `${path}:${line} ${text}`)), []);
  });
  it("writes no text in a screen without t()", () => {
    assert.deepEqual(scanned.flatMap(({ path, bare }) => bare.map(({ text, line }) => `${path}:${line} ${text}`)), []);
  });
  it("keeps the placeholders and never an empty text", () => {
    for (const [en, fr] of Object.entries(FR)) {
      assert.ok(fr.trim(), en);
      assert.deepEqual(placeholders(fr), placeholders(en), en);
    }
  });
});

describe("the check itself", () => {
  it("sees keys and bare texts", () => {
    const found = scan('const a = <Row label="Bare label" title={t("Kept")}>Bare words{x ? t.n(n, "one", "many") : "Bare branch"}</Row>; const m = msg("Constant");');
    assert.deepEqual(found.keys.map((k) => k.text), ["Kept", "one", "many", "Constant"]);
    assert.deepEqual(found.bare.map((b) => b.text), ["Bare label", "Bare words", "Bare branch"]);
  });
  it("translates, fills and pluralises", () => {
    const [key] = Object.keys(FR);
    assert.equal(makeT("fr")(key), FR[key]);
    assert.equal(makeT("en")("{a} of {b}", { a: 1, b: 2 }), "1 of 2");
    assert.equal(makeT("fr").n(0, "{count} x", "{count} y"), "0 x");
    assert.equal(makeT("en").n(0, "{count} x", "{count} y"), "0 y");
  });
});
