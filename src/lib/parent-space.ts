/** Paused by default: only the exact value "true" turns the parent space on. Read on the server; nothing is deleted when off. */
export function isParentSpaceEnabled(value: string | undefined = process.env.PARENT_SPACE_ENABLED): boolean {
  return value === "true";
}

/** Admin pages of the parent space: hidden from the menu and answered with 404 while it is paused. */
export const PARENT_SPACE_HREFS: readonly string[] = ["/admin/family", "/admin/parent-library"];
