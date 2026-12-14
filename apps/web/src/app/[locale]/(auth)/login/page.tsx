import { getTranslations } from "next-intl/server";
import { GoogleButton, LoginForm } from "@/components/auth/auth-forms";
import { FormMessage } from "@/components/form";
import { Link } from "@/i18n/navigation";
import { paths } from "@/lib/paths";

export async function generateMetadata() {
  const t = await getTranslations("auth.login");
  return { title: t("title") };
}

export default async function LoginPage({ searchParams }: PageProps<"/[locale]/login">) {
  const query = await searchParams;
  const next = typeof query.next === "string" ? query.next : undefined;
  const error = typeof query.error === "string" ? query.error : undefined;
  const t = await getTranslations("auth");
  return (
    <>
      <h1 className="text-2xl">{t("login.title")}</h1>
      {error === "link" ? <FormMessage tone="error">{t("login.linkError")}</FormMessage> : null}
      {error === "oauth" ? <FormMessage tone="error">{t("login.oauthError")}</FormMessage> : null}
      <LoginForm next={next} />
      <Link
        href={paths.forgotPassword}
        className="text-sm font-medium text-primary underline underline-offset-4"
      >
        {t("login.forgot")}
      </Link>
      <p className="text-center text-sm text-muted-foreground">{t("orContinue")}</p>
      <GoogleButton next={next} />
      <p className="text-sm">
        {t("login.noAccount")}{" "}
        <Link href={paths.signUp} className="font-medium text-primary underline underline-offset-4">
          {t("login.signUp")}
        </Link>
      </p>
    </>
  );
}
