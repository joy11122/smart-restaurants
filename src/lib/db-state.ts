export type ConnectionAction = "reuse" | "wait" | "connect";

export function getConnectionAction(readyState: number, hasPendingConnection: boolean): ConnectionAction {
  if (readyState === 1) return "reuse";
  if (readyState === 2 && hasPendingConnection) return "wait";
  return "connect";
}
