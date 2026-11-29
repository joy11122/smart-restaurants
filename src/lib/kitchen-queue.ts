export function canAccessKitchenDisplay(role: string) {
  return role === "owner" || role === "manager" || role === "kitchen";
}

export function isKitchenQueueStatus(status: string) {
  return status === "pending" || status === "accepted" || status === "preparing";
}

export function getKitchenOrderAgeMinutes(createdAt: string, statusUpdatedAt: string | undefined, now: number) {
  const startedAt = new Date(statusUpdatedAt || createdAt).getTime();
  if (!Number.isFinite(startedAt)) return 0;
  return Math.max(0, Math.floor((now - startedAt) / 60_000));
}

export function formatKitchenAge(minutes: number) {
  const safeMinutes = Math.max(0, Math.floor(minutes));
  if (safeMinutes < 60) return safeMinutes + "m";
  const hours = Math.floor(safeMinutes / 60);
  const remainder = safeMinutes % 60;
  return hours + "h " + remainder + "m";
}
