"use server";

import { localeSchema } from "@fidelly/domain";
import { redirect } from "next/navigation";
import { z } from "zod";
import { env } from "@/env";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  mfaEnrollConfirmSchema,
  mfaUnenrollSchema,
  mfaVerifySchema,
  newPasswordSchema,
  onboardingSchema,
  signInSchema,
  signUpSchema,
} from "@/lib/auth-schemas";
import { paths, safeNextPath, withLocale } from "@/lib/paths";
import { resolvePostSignInPath } from "@/server/auth/post-sign-in";
import { isEmailVerified } from "@/server/auth/session";
import { registerBusinessFor } from "@/server/business";
import { logger } from "@/server/logger";
import { requestOrigin } from "@/server/request-context";
import { emailKey, rateLimits } from "@/server/rate-limit";
import { ActionError, publicAction, userAction } from "@/server/safe-action";

const withLocaleInput = <T extends z.ZodRawShape>(shape: T) =>
  z.object({ ...shape, locale: localeSchema });

/**
 * A link back to this app on the domain the visitor is using, so the session cookies set before
 * leaving (PKCE for Google) are there when they return. Falls back to the configured app URL.
 */
async function absoluteUrl(path: string): Promise<string> {
  return new URL(path, (await requestOrigin()) ?? env.NEXT_PUBLIC_APP_URL).toString();
}

/**
 * Sign-up: the business name travels in user_metadata and the business is created after the
 * email is verified (/auth/confirm). The answer is the same whether the email exists or not.
 */
export const signUp = publicAction
  .metadata({ action: "auth.sign-up" })
  .inputSchema(signUpSchema.extend({ locale: localeSchema }))
  .action(async ({ parsedInput, ctx }) => {
    const { error } = await ctx.supabase.auth.signUp({
      email: parsedInput.email,
      password: parsedInput.password,
      options: {
        emailRedirectTo: await absoluteUrl(withLocale(parsedInput.locale, paths.panel)),
        data: {
          business_name: parsedInput.businessName,
          business_category: parsedInput.category,
          locale: parsedInput.locale,
        },
      },
    });
    if (error?.code === "weak_password") throw new ActionError("weak_password");
    if (error) logger.warn("auth.sign_up_failed", { code: error.code ?? "unknown" });
    return { status: "check_email" as const };
  });

export const signIn = publicAction
  .metadata({ action: "auth.sign-in" })
  .inputSchema(signInSchema.extend({ locale: localeSchema }))
  .action(async ({ parsedInput, ctx }) => {
    const decision = await rateLimits.loginEmail.limit(emailKey(parsedInput.email));
    if (!decision.allowed) throw new ActionError("rate_limited");

    const { error } = await ctx.supabase.auth.signInWithPassword({
      email: parsedInput.email,
      password: parsedInput.password,
    });
    // One message for wrong password, unknown email and unverified email (CLAUDE.md §6.3).
    if (error) throw new ActionError("invalid_credentials");

    const next = safeNextPath(parsedInput.next, withLocale(parsedInput.locale, paths.panel));
    const target = await resolvePostSignInPath(ctx.supabase, parsedInput.locale, next);
    // A suspended business cannot sign in (Fase 6). The password was right, so saying why
    // reveals nothing to anyone else; the session is closed again.
    if (target === withLocale(parsedInput.locale, paths.suspended)) {
      await ctx.supabase.auth.signOut();
      throw new ActionError("account_suspended");
    }
    redirect(target);
  });

export const signInWithGoogle = publicAction
  .metadata({ action: "auth.sign-in-google" })
  .inputSchema(withLocaleInput({ next: z.string().max(512).optional() }))
  .action(async ({ parsedInput, ctx }) => {
    const next = safeNextPath(parsedInput.next, withLocale(parsedInput.locale, paths.panel));
    const { data, error } = await ctx.supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: await absoluteUrl(`/auth/callback?next=${encodeURIComponent(next)}`) },
    });
    if (error) throw error;
    redirect(data.url);
  });

export const signOut = publicAction
  .metadata({ action: "auth.sign-out" })
  .inputSchema(withLocaleInput({}))
  .action(async ({ parsedInput, ctx }) => {
    await ctx.supabase.auth.signOut();
    redirect(withLocale(parsedInput.locale, paths.login));
  });

/** Always the same answer, whether the email exists or not. */
export const requestPasswordReset = publicAction
  .metadata({ action: "auth.password-reset-request" })
  .inputSchema(forgotPasswordSchema.extend({ locale: localeSchema }))
  .action(async ({ parsedInput, ctx }) => {
    const decision = await rateLimits.recoveryEmail.limit(emailKey(parsedInput.email));
    if (decision.allowed) {
      const { error } = await ctx.supabase.auth.resetPasswordForEmail(parsedInput.email, {
        redirectTo: await absoluteUrl(withLocale(parsedInput.locale, paths.resetPassword)),
      });
      if (error) logger.warn("auth.password_reset_failed", { code: error.code ?? "unknown" });
    }
    return { status: "check_email" as const };
  });

/** New password after following a recovery link (the link signs the user in). */
export const resetPassword = userAction
  .metadata({ action: "auth.password-reset" })
  .inputSchema(newPasswordSchema.extend({ locale: localeSchema }))
  .action(async ({ parsedInput, ctx }) => {
    const { error } = await ctx.supabase.auth.updateUser({ password: parsedInput.password });
    if (error?.code === "weak_password" || error?.code === "same_password") {
      throw new ActionError("weak_password");
    }
    if (error) throw error;
    redirect(
      await resolvePostSignInPath(
        ctx.supabase,
        parsedInput.locale,
        withLocale(parsedInput.locale, paths.panel),
      ),
    );
  });

export const changePassword = userAction
  .metadata({ action: "auth.password-change" })
  .inputSchema(changePasswordSchema)
  .action(async ({ parsedInput, ctx }) => {
    const { error } = await ctx.supabase.auth.updateUser({
      password: parsedInput.password,
      current_password: parsedInput.currentPassword,
    });
    if (error?.code === "weak_password" || error?.code === "same_password") {
      throw new ActionError("weak_password");
    }
    if (error) throw new ActionError("invalid_credentials");
    return { status: "changed" as const };
  });

/** Second step of the login for users with 2FA. */
export const verifyMfa = userAction
  .metadata({ action: "auth.mfa-verify", allowPendingMfa: true })
  .inputSchema(mfaVerifySchema.extend({ locale: localeSchema }))
  .action(async ({ parsedInput, ctx }) => {
    const decision = await rateLimits.mfaUser.limit(ctx.claims.sub);
    if (!decision.allowed) throw new ActionError("rate_limited");

    const factors = await ctx.supabase.auth.mfa.listFactors();
    const factor = factors.data?.totp[0];
    if (!factor) throw new ActionError("invalid_code");
    const { error } = await ctx.supabase.auth.mfa.challengeAndVerify({
      factorId: factor.id,
      code: parsedInput.code,
    });
    if (error) throw new ActionError("invalid_code");

    const next = safeNextPath(parsedInput.next, withLocale(parsedInput.locale, paths.panel));
    redirect(await resolvePostSignInPath(ctx.supabase, parsedInput.locale, next));
  });

/** Starts TOTP enrollment: returns the QR code and the secret for manual entry. */
export const startMfaEnrollment = userAction
  .metadata({ action: "auth.mfa-enroll-start" })
  .action(async ({ ctx }) => {
    const existing = await ctx.supabase.auth.mfa.listFactors();
    if (existing.error) throw existing.error;
    if (existing.data.totp.length > 0) throw new ActionError("generic");
    // Abandoned attempts leave unverified factors behind; remove them before a new one.
    for (const factor of existing.data.all) {
      if (factor.status === "unverified") {
        await ctx.supabase.auth.mfa.unenroll({ factorId: factor.id });
      }
    }
    const { data, error } = await ctx.supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: "Fidelly",
    });
    if (error) throw error;
    return { factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret };
  });

export const confirmMfaEnrollment = userAction
  .metadata({ action: "auth.mfa-enroll-confirm" })
  .inputSchema(mfaEnrollConfirmSchema)
  .action(async ({ parsedInput, ctx }) => {
    const decision = await rateLimits.mfaUser.limit(ctx.claims.sub);
    if (!decision.allowed) throw new ActionError("rate_limited");
    const { error } = await ctx.supabase.auth.mfa.challengeAndVerify({
      factorId: parsedInput.factorId,
      code: parsedInput.code,
    });
    if (error) throw new ActionError("invalid_code");
    return { status: "enabled" as const };
  });

/** Disabling 2FA requires a session that already passed it (aal2). */
export const disableMfa = userAction
  .metadata({ action: "auth.mfa-disable" })
  .inputSchema(mfaUnenrollSchema)
  .action(async ({ parsedInput, ctx }) => {
    if (ctx.claims.aal !== "aal2") throw new ActionError("unauthenticated");
    const { error } = await ctx.supabase.auth.mfa.unenroll({ factorId: parsedInput.factorId });
    if (error) throw error;
    // Downgrade the session right away so the cookie no longer claims aal2.
    await ctx.supabase.auth.refreshSession();
    return { status: "disabled" as const };
  });

/** First sign-in without a business name (Google): the owner names the business. */
export const completeOnboarding = userAction
  .metadata({ action: "business.register" })
  .inputSchema(onboardingSchema.extend({ locale: localeSchema }))
  .action(async ({ parsedInput, ctx }) => {
    const result = await registerBusinessFor(
      ctx.claims,
      {
        businessName: parsedInput.businessName,
        category: parsedInput.category,
        locale: parsedInput.locale,
        emailVerified: await isEmailVerified(ctx.supabase),
      },
      ctx.request,
    );
    if (!result.ok && result.error.code === "invalid_business_name") {
      throw new ActionError("invalid_business_name");
    }
    if (!result.ok && result.error.code === "email_not_verified") {
      throw new ActionError("unauthenticated");
    }
    redirect(withLocale(parsedInput.locale, paths.panel));
  });
