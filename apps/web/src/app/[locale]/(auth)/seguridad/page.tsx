import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { MfaSettings } from "@/components/auth/account-forms";
import { Link } from "@/i18n/navigation";
import { paths, safeNextPath, withLocale } from "@/lib/paths";
import { requireFullySignedInUser } from "@/server/auth/guards";
import { listVerifiedFactors } from "@/server/auth/session";

export async function generateMetadata() {
  const t = await getTranslations("auth.mfaSetup");
  return { title: t("title") };
}

/**
 * 2FA setup outside the owners' panel: the superadmin area requires 2FA and a superadmin may
 * have no business, so the panel's account page (which requires one) is not an option.
 */
export default async function MfaSetupPage({ searchParams }: PageProps<"/[locale]/seguridad">) {
  const { supabase, claims, locale } = await requireFullySignedInUser();
  const factors = await listVerifiedFactors(supabase);
  if (!factors) redirect(withLocale(locale, paths.login));
  const query = await searchParams;
  const next = safeNextPath(
    typeof query.next === "string" ? query.next : null,
    withLocale(locale, paths.panel),
  );
  const t = await getTranslations("auth.mfaSetup");
  return (
    <>
      <div className="grid gap-1">
        <h1 className="text-2xl">{t("title")}</h1>
        <p className="text-muted-foreground">{t("subtitle")}</p>
      </div>
      <MfaSettings factorId={factors[0]?.id ?? null} sessionIsAal2={claims.aal === "aal2"} />
      {claims.aal === "aal2" ? (
        <Link href={next} className="font-medium text-primary underline-offset-4 hover:underline">
          {t("continue")}
        </Link>
      ) : null}
    </>
  );
}
