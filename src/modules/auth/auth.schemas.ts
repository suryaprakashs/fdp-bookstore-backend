import { z } from 'zod';

export const RegisterSchema = z.object({
  firstName: z.string().min(1).max(100),
  lastName:  z.string().min(1).max(100),
  email:     z.string().email().transform((v) => v.toLowerCase()),
  password:  z.string().min(8).max(72),
});

export const LoginSchema = z.object({
  email:    z.string().email().transform((v) => v.toLowerCase()),
  password: z.string().min(1),
});

export type RegisterDto = z.infer<typeof RegisterSchema>;
export type LoginDto    = z.infer<typeof LoginSchema>;
