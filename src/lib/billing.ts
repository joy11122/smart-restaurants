export type DiscountInput = { type: "none" | "fixed" | "percent"; value: number };
export type BillingTotals = {
  subtotalPoisha: number;
  serviceChargePoisha: number;
  vatPoisha: number;
  discountPoisha: number;
  totalPoisha: number;
};

function roundPoisha(value: number) {
  return Math.round(value);
}

export function calculateBillingTotals(input: {
  subtotalPoisha: number;
  serviceChargePercent: number;
  vatPercent: number;
  discount?: DiscountInput;
}): BillingTotals {
  const { subtotalPoisha, serviceChargePercent, vatPercent } = input;
  if (!Number.isSafeInteger(subtotalPoisha) || subtotalPoisha < 0) throw new Error("Invalid subtotal.");
  if (![serviceChargePercent, vatPercent].every((value) => Number.isFinite(value) && value >= 0 && value <= 30)) {
    throw new Error("Invalid tax or service charge rate.");
  }
  const serviceChargePoisha = roundPoisha(subtotalPoisha * serviceChargePercent / 100);
  const vatBase = subtotalPoisha + serviceChargePoisha;
  const vatPoisha = roundPoisha(vatBase * vatPercent / 100);
  const beforeDiscount = subtotalPoisha + serviceChargePoisha + vatPoisha;
  const discount = input.discount ?? { type: "none" as const, value: 0 };
  if (!Number.isFinite(discount.value) || discount.value < 0) throw new Error("Invalid discount.");
  if (discount.type === "percent" && discount.value > 100) throw new Error("Percentage discount cannot exceed 100.");
  if (discount.type === "fixed" && roundPoisha(discount.value * 100) > beforeDiscount) throw new Error("Discount cannot exceed the bill total.");
  const requestedDiscount = discount.type === "percent"
    ? roundPoisha(beforeDiscount * discount.value / 100)
    : discount.type === "fixed" ? roundPoisha(discount.value * 100) : 0;
  const discountPoisha = Math.min(beforeDiscount, requestedDiscount);
  return {
    subtotalPoisha,
    serviceChargePoisha,
    vatPoisha,
    discountPoisha,
    totalPoisha: Math.max(0, beforeDiscount - discountPoisha),
  };
}

export function calculateCashChange(receivedPoisha: number, amountPoisha: number) {
  if (!Number.isSafeInteger(receivedPoisha) || !Number.isSafeInteger(amountPoisha) || amountPoisha < 1 || receivedPoisha < amountPoisha) {
    throw new Error("Cash received must cover the payment amount.");
  }
  return receivedPoisha - amountPoisha;
}
