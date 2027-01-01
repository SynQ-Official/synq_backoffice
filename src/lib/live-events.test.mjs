// Run with: node --test src/lib/live-events.test.mjs   (Node 22.6+ strips the TypeScript types itself; no extra dependency)
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { reconnectDelay, resolveRealtimeOrigin, startSafetyPoll, subscribeLiveEvents } from "./live-events.ts";

class FakeEventSource {
  static CLOSED = 2;
  static instances = [];
  constructor(url) {
    this.url = url;
    this.readyState = 0;
    this.listeners = new Map();
    this.onerror = null;
    FakeEventSource.instances.push(this);
  }
  addEventListener(type, fn) {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]);
  }
  close() {
    this.readyState = FakeEventSource.CLOSED;
    this.closed = true;
  }
}

function fakeSocket() {
  const socket = new EventEmitter();
  socket.connects = 0;
  socket.disconnects = 0;
  socket.connect = () => {
    socket.connects += 1;
  };
  socket.disconnect = () => {
    socket.disconnects += 1;
  };
  return socket;
}

const flush = () => new Promise((resolve) => setImmediate(resolve));

describe("resolveRealtimeOrigin", () => {
  it("prefers the realtime URL, then the API origin, then local dev", () => {
    assert.equal(resolveRealtimeOrigin("https://rt.example.com/some/path", "https://api.example.com/x"), "https://rt.example.com");
    assert.equal(resolveRealtimeOrigin(undefined, "https://api.example.com:8443/api"), "https://api.example.com:8443");
    assert.equal(resolveRealtimeOrigin("not a url", undefined), "http://localhost:5000");
    assert.equal(resolveRealtimeOrigin(undefined, undefined), "http://localhost:5000");
  });
});

describe("reconnectDelay", () => {
  it("backs off from 1 s to a 30 s cap and never returns zero or NaN", () => {
    assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(reconnectDelay), [1000, 2000, 4000, 8000, 16000, 30000, 30000]);
    assert.equal(reconnectDelay(10_000), 30000);
  });
});

describe("subscribeLiveEvents", () => {
  let socket;
  let onChange;
  let unsubscribe;
  let auth;
  const realFetch = globalThis.fetch;
  const realEventSource = globalThis.EventSource;

  beforeEach(() => {
    mock.timers.enable({ apis: ["setTimeout"] });
    FakeEventSource.instances = [];
    globalThis.EventSource = FakeEventSource;
    globalThis.fetch = mock.fn(async () => new Response(JSON.stringify({ ticket: "t-1" }), { status: 200 }));
    socket = fakeSocket();
    onChange = mock.fn();
    unsubscribe = subscribeLiveEvents(onChange, {
      createSocket: (_origin, authFn) => {
        auth = authFn;
        return socket;
      },
    });
  });

  afterEach(() => {
    unsubscribe?.();
    mock.timers.reset();
    globalThis.fetch = realFetch;
    globalThis.EventSource = realEventSource;
  });

  it("stays on the socket when it is ready, and refreshes once per relevant event (debounced)", () => {
    socket.emit("ready", { kind: "admin" });
    mock.timers.tick(15_000);
    assert.equal(FakeEventSource.instances.length, 0, "no SSE while the socket is ready");

    socket.emit("event", { id: 1, type: "clinical.alert", ts: "x", data: {} });
    socket.emit("event", { id: 2, type: "crisis", ts: "x", data: {} });
    socket.emit("event", { id: 3, type: "job.progress", ts: "x", data: {} });
    mock.timers.tick(999);
    assert.equal(onChange.mock.callCount(), 0);
    mock.timers.tick(1);
    assert.equal(onChange.mock.callCount(), 1);
  });

  it("opens SSE when the socket is not ready after 10 s and closes it on ready", () => {
    mock.timers.tick(9_999);
    assert.equal(FakeEventSource.instances.length, 0);
    mock.timers.tick(1);
    assert.equal(FakeEventSource.instances.length, 1);
    assert.equal(FakeEventSource.instances[0].url, "/api/events");

    socket.emit("ready", { kind: "admin" });
    assert.equal(FakeEventSource.instances[0].closed, true);
  });

  it("reconnects after a server-initiated disconnect with backoff, asking for a new ticket each time", async () => {
    socket.emit("ready", { kind: "admin" });
    socket.emit("event", { id: 7, type: "crisis", ts: "x", data: {} });
    socket.emit("session.expired", {});
    socket.emit("disconnect", "io server disconnect");

    mock.timers.tick(999);
    assert.equal(socket.connects, 0);
    mock.timers.tick(1);
    assert.equal(socket.connects, 1);

    let sent;
    auth((data) => {
      sent = data;
    });
    await flush();
    assert.deepEqual(sent, { ticket: "t-1", lastEventId: 7 });
    assert.equal(globalThis.fetch.mock.calls[0].arguments[0], "/api/realtime-ticket");
    assert.equal(globalThis.fetch.mock.calls[0].arguments[1].method, "POST");

    // Refused again: the next attempts wait 2 s, then 4 s, never less.
    socket.emit("connect_error", new Error("unauthorized"));
    mock.timers.tick(1_999);
    assert.equal(socket.connects, 1);
    mock.timers.tick(1);
    assert.equal(socket.connects, 2);
    socket.emit("connect_error", new Error("unauthorized"));
    mock.timers.tick(3_999);
    assert.equal(socket.connects, 2);
    mock.timers.tick(1);
    assert.equal(socket.connects, 3);
  });

  it("sends no ticket when minting fails, so the server refuses instead of looping", async () => {
    globalThis.fetch = mock.fn(async () => new Response("{}", { status: 401 }));
    let sent;
    auth((data) => {
      sent = data;
    });
    await flush();
    assert.deepEqual(sent, {});
  });

  it("reports a change after a reconnection, since events may have been missed", () => {
    socket.emit("ready", { kind: "admin" });
    mock.timers.tick(5_000);
    assert.equal(onChange.mock.callCount(), 0);
    socket.emit("connect_error", new Error("transport close"));
    socket.emit("ready", { kind: "admin" });
    mock.timers.tick(1_000);
    assert.equal(onChange.mock.callCount(), 1);
  });

  it("closes everything on unsubscribe and never reopens", () => {
    mock.timers.tick(10_000);
    const source = FakeEventSource.instances[0];
    socket.emit("connect_error", new Error("x"));
    unsubscribe();
    unsubscribe = () => {};
    assert.equal(source.closed, true);
    assert.equal(socket.disconnects, 1);
    mock.timers.tick(120_000);
    assert.equal(socket.connects, 0);
    assert.equal(FakeEventSource.instances.length, 1);
    assert.equal(onChange.mock.callCount(), 0);
  });
});

describe("startSafetyPoll", () => {
  it("refreshes a visible page on a timer without any live event, not a hidden one, until stopped", () => {
    mock.timers.enable({ apis: ["setInterval"] });
    const before = globalThis.document;
    globalThis.document = { visibilityState: "visible" };
    let runs = 0;
    const stop = startSafetyPoll(() => runs++);
    mock.timers.tick(30_000);
    assert.equal(runs, 1);
    globalThis.document.visibilityState = "hidden";
    mock.timers.tick(30_000);
    assert.equal(runs, 1);
    globalThis.document.visibilityState = "visible";
    stop();
    mock.timers.tick(60_000);
    assert.equal(runs, 1);
    globalThis.document = before;
    mock.timers.reset();
  });
});
