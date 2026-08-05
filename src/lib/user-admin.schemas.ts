import { z } from "zod";

export const setPasswordSchema = z.object({
  userId: z.string().uuid(),
  password: z.string().min(8, "Password must be at least 8 characters").max(72),
});

export const suspendSchema = z.object({
  userId: z.string().uuid(),
  suspended: z.boolean(),
});

export const deleteUserSchema = z.object({
  userId: z.string().uuid(),
});
