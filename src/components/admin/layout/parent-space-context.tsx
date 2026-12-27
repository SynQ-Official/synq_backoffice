"use client";

import { createContext, useContext, type ReactNode } from "react";

// The server reads PARENT_SPACE_ENABLED (admin layout) and passes it down: browser code cannot read it.
const ParentSpaceContext = createContext(false);

export function ParentSpaceProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  return <ParentSpaceContext.Provider value={enabled}>{children}</ParentSpaceContext.Provider>;
}

export function useParentSpaceEnabled(): boolean {
  return useContext(ParentSpaceContext);
}
