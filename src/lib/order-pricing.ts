export function calculateOrderTotals(subtotal: number, serviceChargePercent: number, vatPercent: number) {
  const money = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
  const serviceCharge = money(subtotal * serviceChargePercent / 100);
  const vat = money((subtotal + serviceCharge) * vatPercent / 100);
  return { subtotal: money(subtotal), serviceCharge, vat, total: money(subtotal + serviceCharge + vat) };
}
