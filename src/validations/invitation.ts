import { z } from "zod";
export const inviteStaffSchema = z.object({
  email: z.string().trim().email().max(254),
  role: z.enum(["manager", "kitchen", "cashier", "waiter"]),
  branchIds: z.array(z.string().regex(/^[a-f\d]{24}$/i)).min(1).max(50),
});
export const acceptInvitationSchema = z.object({ token: z.string().regex(/^[a-f0-9]{64}$/i) });
