/**
 * Test-only module hooks (imported first by the auth tests). They let `node --test` load the REAL route handlers
 * and server helpers: "@/x" resolves to src/x, extensionless relative imports get .ts/.tsx, and "next/headers" is
 * replaced by ./test-next-headers.mjs. Nothing here runs in the app.
 */
import { registerHooks } from "node:module";
import { statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, "..", "..");
const HEADERS_STUB = pathToFileURL(join(here, "test-next-headers.mjs")).href;
const NEXT_SERVER = pathToFileURL(join(here, "..", "..", "..", "node_modules", "next", "server.js")).href;

const isFile = (path) => {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
};

function resolveSrc(base) {
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts")]) {
    if (isFile(candidate)) return candidate;
  }
  return undefined;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/headers") return { url: HEADERS_STUB, shortCircuit: true };
    if (specifier === "next/server") return nextResolve(NEXT_SERVER, context);
    if (specifier.startsWith("@/")) {
      const file = resolveSrc(join(SRC, specifier.slice(2)));
      if (file) return nextResolve(pathToFileURL(file).href, context);
    }
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      if (!specifier.startsWith(".") || !context.parentURL?.endsWith(".ts")) throw error;
      return nextResolve(`${specifier}.ts`, context);
    }
  },
});
