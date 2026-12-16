import { businessCategorySchema, businessNameSchema } from "@fidelly/domain";
import { z } from "zod";

/** Shared by forms (client) and server actions: the server always validates again. */
// Trim before validating: in Zod 4 a format check runs before a later .trim().
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));

/**
 * Minimum 12 characters with lower case, upper case and digits (CLAUDE.md §6.3), the same rule
 * Supabase Auth enforces. Max 72: bcrypt ignores anything longer.
 */
/** The same rules, one by one, for the live checklist under the password field. */
export const passwordRules = [
  { key: "length", test: (value: string) => value.length >= 12 && value.length <= 72 },
  { key: "lower", test: (value: string) => /[a-z]/.test(value) },
  { key: "upper", test: (value: string) => /[A-Z]/.test(value) },
  { key: "digit", test: (value: string) => /[0-9]/.test(value) },
] as const;
export type PasswordRuleKey = (typeof passwordRules)[number]["key"];

export const passwordSchema = z
  .string()
  .min(12)
  .max(72)
  .regex(/[a-z]/)
  .regex(/[A-Z]/)
  .regex(/[0-9]/);

export const signUpSchema = z.object({
  businessName: businessNameSchema,
  category: businessCategorySchema,
  email: emailSchema,
  password: passwordSchema,
});

export const signInSchema = z.object({
  email: emailSchema,
  // Not the full policy: old passwords must still be able to sign in.
  password: z.string().min(1).max(72),
  next: z.string().max(512).optional(),
});

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const newPasswordSchema = z.object({ password: passwordSchema });

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(72),
  password: passwordSchema,
});

export const totpCodeSchema = z.string().regex(/^\d{6}$/);

export const mfaVerifySchema = z.object({
  code: totpCodeSchema,
  next: z.string().max(512).optional(),
});

export const mfaEnrollConfirmSchema = z.object({ factorId: z.uuid(), code: totpCodeSchema });

export const mfaUnenrollSchema = z.object({ factorId: z.uuid() });

export const onboardingSchema = z.object({
  businessName: businessNameSchema,
  category: businessCategorySchema,
});
