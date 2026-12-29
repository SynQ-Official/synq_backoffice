"use client";

import { useEffect } from "react";
import { invalidateQueries } from "@/hooks/admin/use-api-query";
import { startSafetyPoll, subscribeLiveEvents } from "@/lib/live-events";

/** Refreshes the work queues on screen as soon as the API reports a change, and every 30 s in case it reports nothing. */
export function LiveEvents() {
  useEffect(() => {
    const refresh = () => invalidateQueries("crisis-events", "clinical-alerts", "notifications", "dashboard", "emergency", "analytics");
    const unsubscribe = subscribeLiveEvents(refresh);
    const stopPoll = startSafetyPoll(refresh);
    return () => {
      unsubscribe();
      stopPoll();
    };
  }, []);
  return null;
}
