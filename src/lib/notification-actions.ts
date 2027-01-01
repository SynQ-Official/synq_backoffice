/**
 * Mirrors the backend rule of PATCH /admin/notifications/:id/read and DELETE /admin/notifications/:id: an administrator
 * only changes a notification of their own inbox. Anything else is refused (403 NOT_YOUR_NOTIFICATION), so the actions are
 * hidden for it instead of offered and failed.
 */
export function isMyNotification(notification: { admin?: { id: string } | null }, adminId: string): boolean {
  return !!notification.admin && notification.admin.id === adminId;
}
