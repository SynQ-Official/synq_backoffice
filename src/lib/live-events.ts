import { io, type Socket } from "socket.io-client";

/**
 * Calls `onChange` (at most once a second) when the live channel reports something new, and after every reconnection,
 * since events may have been missed. The screens keep their own polling: this only makes them quicker.
 *
 * Transport: a socket.io connection to the API, authenticated by a single-use ticket from POST /api/realtime-ticket
 * (the admin token stays in its httpOnly cookie). The same-origin SSE stream (/api/events) is the fallback: it opens when
 * the socket has not been ready for 10 s and closes as soon as the socket reports `ready`. Returns the unsubscribe function.
 */

const EVENTS: readonly string[] = ["clinical.alert", "crisis", "notification", "report.ready"];
const DEBOUNCE_MS = 1_000;
const FALLBACK_AFTER_MS = 10_000;
const SSE_REOPEN_MS = 30_000;
const RECONNECT_MIN_MS = 1_000;
const RECONNECT_MAX_MS = 30_000;
const DEFAULT_ORIGIN = "http://localhost:5000";

/** Socket origin: NEXT_PUBLIC_REALTIME_URL, else the origin of NEXT_PUBLIC_API_URL, else local dev. */
export const REALTIME_ORIGIN = resolveRealtimeOrigin(process.env.NEXT_PUBLIC_REALTIME_URL, process.env.NEXT_PUBLIC_API_URL);

export function resolveRealtimeOrigin(realtimeUrl: string | undefined, apiUrl: string | undefined): string {
  for (const candidate of [realtimeUrl, apiUrl]) {
    if (!candidate) continue;
    try {
      return new URL(candidate).origin;
    } catch {
      // Not a URL: try the next candidate.
    }
  }
  return DEFAULT_ORIGIN;
}

/** Delay before reconnect attempt `attempt` (0-based): 1 s, 2 s, 4 s … capped at 30 s. Never zero, so a refused ticket cannot spin. */
export function reconnectDelay(attempt: number): number {
  return Math.min(RECONNECT_MAX_MS, RECONNECT_MIN_MS * 2 ** Math.min(attempt, 20));
}

export interface LiveEventsOptions {
  /** Same-origin SSE fallback. */
  sseUrl?: string;
  /** Same-origin route that mints a socket ticket. */
  ticketUrl?: string;
  origin?: string;
  /** Injected in tests; defaults to socket.io-client. */
  createSocket?: (origin: string, auth: (cb: (data: object) => void) => void) => Socket;
}

function defaultSocket(origin: string, auth: (cb: (data: object) => void) => void): Socket {
  // Reconnection is driven below, so every attempt goes through the same backoff and asks for a new ticket.
  // forceNew: each subscription owns its socket; a shared cached one would keep an earlier subscription's auth closure.
  return io(origin, { auth, reconnection: false, forceNew: true });
}

async function fetchTicket(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { method: "POST", cache: "no-store", credentials: "same-origin" });
    if (!res.ok) return null;
    const body = (await res.json()) as { ticket?: unknown };
    return typeof body.ticket === "string" ? body.ticket : null;
  } catch {
    return null;
  }
}

export function subscribeLiveEvents(onChange: () => void, options: LiveEventsOptions = {}): () => void {
  const sseUrl = options.sseUrl ?? "/api/events";
  const ticketUrl = options.ticketUrl ?? "/api/realtime-ticket";
  const origin = options.origin ?? REALTIME_ORIGIN;
  const createSocket = options.createSocket ?? defaultSocket;

  let disposed = false;
  let ready = false;
  let everReady = false;
  let attempts = 0;
  let lastId = 0;
  let source: EventSource | undefined;
  let debounce: ReturnType<typeof setTimeout> | undefined;
  let fallback: ReturnType<typeof setTimeout> | undefined;
  let reconnect: ReturnType<typeof setTimeout> | undefined;
  let reopen: ReturnType<typeof setTimeout> | undefined;

  const changed = () => {
    debounce ??= setTimeout(() => {
      debounce = undefined;
      onChange();
    }, DEBOUNCE_MS);
  };

  const onReady = () => {
    if (everReady) changed();
    everReady = true;
  };

  const closeSse = () => {
    source?.close();
    source = undefined;
    clearTimeout(reopen);
    reopen = undefined;
  };

  const openSse = () => {
    if (disposed || source) return;
    clearTimeout(reopen);
    source = new EventSource(sseUrl);
    source.addEventListener("ready", onReady);
    for (const type of EVENTS) source.addEventListener(type, changed);
    source.onerror = () => {
      if (source?.readyState !== EventSource.CLOSED) return;
      source = undefined;
      clearTimeout(reopen);
      reopen = setTimeout(openSse, SSE_REOPEN_MS);
    };
  };

  const armFallback = () => {
    if (disposed || ready || fallback || source) return;
    fallback = setTimeout(() => {
      fallback = undefined;
      openSse();
    }, FALLBACK_AFTER_MS);
  };

  const scheduleReconnect = () => {
    if (disposed || reconnect) return;
    reconnect = setTimeout(() => {
      reconnect = undefined;
      socket.connect();
    }, reconnectDelay(attempts++));
  };

  const lost = () => {
    ready = false;
    scheduleReconnect();
    armFallback();
  };

  const socket = createSocket(origin, (cb) => {
    // A fresh ticket on every (re)connection; without one the server refuses with `unauthorized` and we back off.
    void fetchTicket(ticketUrl).then((ticket) => cb(ticket ? { ticket, lastEventId: lastId || undefined } : {}));
  });
  socket.on("ready", () => {
    attempts = 0;
    ready = true;
    clearTimeout(fallback);
    clearTimeout(reconnect);
    fallback = reconnect = undefined;
    closeSse();
    onReady();
  });
  socket.on("event", (event: { id?: unknown; type?: unknown }) => {
    if (typeof event?.id === "number") lastId = Math.max(lastId, event.id);
    if (EVENTS.includes(event?.type as string)) changed();
  });
  // The server disconnects right after this; the next attempt uses a new ticket.
  socket.on("session.expired", () => {
    ready = false;
    scheduleReconnect();
  });
  socket.on("disconnect", (reason: string) => {
    if (reason !== "io client disconnect") lost();
  });
  socket.on("connect_error", lost);
  armFallback();

  return () => {
    disposed = true;
    for (const timer of [debounce, fallback, reconnect]) clearTimeout(timer);
    closeSse();
    socket.disconnect();
  };
}

/**
 * Runs on a fixed beat while the page is visible, whatever the live connection says: with Redis down the connection stays
 * open and nothing arrives, so a new crisis would otherwise wait for a reload. Returns the stop function.
 */
export function startSafetyPoll(run: () => void, ms = 30_000): () => void {
  const timer = setInterval(() => {
    if (document.visibilityState === "visible") run();
  }, ms);
  return () => clearInterval(timer);
}
