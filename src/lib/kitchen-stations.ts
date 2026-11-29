export type KitchenItemStatus = "pending" | "preparing" | "ready";

export function canTransitionKitchenItem(current: string, next: string) {
  return (current === "pending" && next === "preparing") ||
    (current === "preparing" && next === "ready");
}

export function canMarkKitchenOrderReady(items: Array<{ kitchenStatus?: string }>) {\n  return items.length > 0 && items.every((item) => (item.kitchenStatus ?? "pending") === "ready");\n}\n\nexport function getKitchenStationNames(items: Array<{ kitchenStation?: string }>) {
  return [...new Set(items.map((item) => item.kitchenStation?.trim() || "General"))].sort((a, b) => a.localeCompare(b));
}
