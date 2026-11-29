import { z } from "zod";

export const updateOrderStatusSchema = z.object({
  status: z.enum(["accepted", "preparing", "ready", "served", "cancelled"]),
});
