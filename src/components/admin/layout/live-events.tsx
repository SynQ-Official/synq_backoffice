"use client";

import { useEffect } from "react";
import { invalidateQueries } from "@/hooks/admin/use-api-query";
import { subscribeLiveEvents } from "@/lib/live-events";

/** Refreshes the work queues on screen as soon as the API reports a change. */
export function LiveEvents() {
  useEffect(
    () => subscribeLiveEvents(() => invalidateQueries("crisis-events", "clinical-alerts", "notifications", "dashboard", "emergency", "analytics")),
    [],
  );
  return null;
}
