// Run with: node --test src/lib/form-submit.test.mjs
import "./auth/test-loader.mjs";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import ts from "typescript";

const { NextRequest } = await import("next/server");
const { config, proxy } = await import("@/proxy");

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const ORIGIN = "http://localhost:3000";
const get = (path) => proxy(new NextRequest(`${ORIGIN}${path}`));
const CREDENTIAL_FILES = [
  "components/admin/auth/password-reset-flow.tsx",
  "components/admin/auth/sign-in-flow.tsx",
];


function forms(dir, found = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
    if (entry.isDirectory()) forms(path, found);
    else if (/\.(tsx|jsx)$/.test(entry.name)) {
      const source = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
      const visit = (node, form) => {
        const open = ts.isJsxElement(node) ? node.openingElement : ts.isJsxSelfClosingElement(node) ? node : undefined;
        if (open) {
          const attr = (name) => open.attributes.properties.find((a) => ts.isJsxAttribute(a) && a.name.getText() === name);
          if (/^(motion\.|m\.)?form$/.test(open.tagName.getText())) {
            form = { file: relative(ROOT, path).replace(/\\/g, "/"), method: attr("method")?.initializer?.getText() === '"post"', submits: [] };
            found.push(form);
          } else if (form && attr("type")?.initializer?.getText() === '"submit"') form.submits.push(attr("disabled")?.initializer?.getText() ?? "");
        }
        ts.forEachChild(node, (child) => visit(child, form));
      };
      visit(source);
    }
  }
  return found;
}

describe("forms never put their data in the address", () => {
  const found = forms(ROOT);

  it('gives every form method="post"', () => {
    assert.ok(found.length > 0);
    assert.deepEqual(found.filter((form) => !form.method).map((form) => form.file), []);
  });

  it("blocks the submit of credential forms until hydration", () => {
    for (const file of CREDENTIAL_FILES) {
      const submits = found.filter((form) => form.file === file).flatMap((form) => form.submits);
      assert.ok(submits.length > 0, file);
      assert.deepEqual(submits.filter((disabled) => !disabled.includes("!hydrated")), [], file);
    }
  });
});

describe("credentials in a query", () => {
  const location = (path) => get(path).headers.get("location");

  it("drops them from the sign-in address, keeping what the page reads", () => {
    const res = get("/auth/admin/signin?email=a%40b.test&password=x&next=%2Fadmin");
    assert.equal(res.status, 303);
    assert.equal(res.headers.get("location"), `${ORIGIN}/auth/admin/signin?next=%2Fadmin`);
    assert.equal(res.headers.get("referrer-policy"), "no-referrer");
    assert.equal(res.headers.get("cache-control"), "no-store");
    assert.equal(location("/auth/admin/signin?code=123456"), `${ORIGIN}/auth/admin/signin`);
  });

  it("keeps the one-time token of an e-mailed link", () => {
    assert.equal(location("/reset-password?token=abc&newPassword=x"), `${ORIGIN}/reset-password?token=abc`);
  });

  it("keeps a normal query, and is matched on any page that carries a password", () => {
    assert.equal(location("/admin/users?search=a&pwd=x"), `${ORIGIN}/admin/users?search=a`);
    assert.ok(config.matcher.some((m) => m.has?.[0].key === "password"));
  });
});
