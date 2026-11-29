export const SUPPORTED_LOCALES = ["bn", "en", "bi"] as const;
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

export const ORDER_STATUSES = ["pending", "preparing", "ready", "served", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const STAFF_ROLES = ["owner", "manager", "kitchen", "cashier", "waiter"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export const DEFAULT_CURRENCY = "BDT";
export const DEFAULT_TIMEZONE = "Asia/Dhaka";
