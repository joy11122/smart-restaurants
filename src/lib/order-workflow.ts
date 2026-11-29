export type OrderStatus = "pending" | "accepted" | "preparing" | "ready" | "served" | "cancelled";
export type StaffOrderRole = "owner" | "manager" | "kitchen" | "waiter";

const transitions: Record<StaffOrderRole, Partial<Record<OrderStatus, OrderStatus[]>>> = {
  owner: { pending: ["accepted", "cancelled"], accepted: ["preparing", "cancelled"], preparing: ["ready"], ready: ["served"] },
  manager: { pending: ["accepted", "cancelled"], accepted: ["preparing", "cancelled"], preparing: ["ready"], ready: ["served"] },
  kitchen: { accepted: ["preparing"], preparing: ["ready"] },
  waiter: { pending: ["accepted"], ready: ["served"] },
};

export function canTransitionOrder(role: string, current: OrderStatus, next: OrderStatus) {
  if (!(role in transitions)) return false;
  return transitions[role as StaffOrderRole][current]?.includes(next) ?? false;
}
