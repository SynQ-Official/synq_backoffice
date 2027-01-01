/**
 * Test-only stand-in for `next/headers`: an in-memory cookie jar and request headers that a test controls.
 * Loaded through ./test-loader.mjs in place of the real module.
 */
const state = { cookies: new Map(), headers: new Headers(), deleted: [] };

export async function cookies() {
  return {
    get: (name) => (state.cookies.has(name) ? { name, value: state.cookies.get(name) } : undefined),
    has: (name) => state.cookies.has(name),
    set: (name, value) => {
      state.cookies.set(name, String(value));
    },
    delete: (name) => {
      state.deleted.push(name);
      state.cookies.delete(name);
    },
  };
}

export async function headers() {
  return state.headers;
}

/** Test control: starts a request with these cookies and request headers, and forgets earlier deletions. */
export function resetRequest({ cookies: jar = {}, headers: requestHeaders = {} } = {}) {
  state.cookies = new Map(Object.entries(jar));
  state.headers = new Headers(requestHeaders);
  state.deleted = [];
}

/** Test control: what the jar holds and which cookies were deleted since the last reset. */
export function jarState() {
  return { cookies: Object.fromEntries(state.cookies), deleted: [...state.deleted] };
}
