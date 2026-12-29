import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** False in the server HTML and until React has hydrated: a form sent before that bypasses its handler. */
export const useHydrated = () => useSyncExternalStore(subscribe, () => true, () => false);
