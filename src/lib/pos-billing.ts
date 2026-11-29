import { calculateOrderTotals } from "@/lib/order-pricing";

export type DiscountType = "none" | "fixed" | "percent";

export function calculateCheckTotals(
  subtotal: number,
  discountType: DiscountType,
  discountValue: number,
  serviceChargePercent: number,
  vatPercent: number,
) {
  const money = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
  const safeSubtotal = money(subtotal);
  const discountAmount = money(discountType === "percent"
    ? safeSubtotal * discountValue / 100
    : discountType === "fixed" ? Math.min(safeSubtotal, discountValue) : 0);
  const totals = calculateOrderTotals(money(safeSubtotal - discountAmount), serviceChargePercent, vatPercent);
  return { subtotal: safeSubtotal, discountAmount, serviceCharge: totals.serviceCharge, vat: totals.vat, total: totals.total };
}

export function getPaymentStatus(total: number, settled: number): "open" | "partial" | "paid" {
  if (settled >= total - 0.009) return "paid";
  return settled > 0 ? "partial" : "open";
}

export function calculateCashChange(amount: number, cashReceived: number) {
  return Math.round((cashReceived - amount + Number.EPSILON) * 100) / 100;
}
