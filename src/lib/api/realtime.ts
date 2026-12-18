import { api } from "./client";
import type { RealtimeStats } from "@/types/admin";

export const realtimeApi = {
  stats: () => api.get<RealtimeStats>("/realtime/stats"),
};
