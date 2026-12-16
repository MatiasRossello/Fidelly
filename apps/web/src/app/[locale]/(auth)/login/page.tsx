import { getTranslations } from "next-intl/server";
import { AuthDivider } from "@/components/auth/auth-divider";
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
      <div className="grid gap-2">
        <h1 className="text-4xl">{t("login.title")}</h1>
        <p className="text-muted-foreground">{t("login.subtitle")}</p>
      </div>
      {error === "link" ? <FormMessage tone="error">{t("login.linkError")}</FormMessage> : null}
      {error === "oauth" ? <FormMessage tone="error">{t("login.oauthError")}</FormMessage> : null}
      <GoogleButton next={next} />
      <AuthDivider>{t("orEmail")}</AuthDivider>
      <LoginForm next={next} />
      <Link
        href={paths.forgotPassword}
        className="-mt-2 justify-self-center text-sm font-semibold text-primary underline-offset-4 hover:underline"
      >
        {t("login.forgot")}
      </Link>
      <p className="border-t border-border/70 pt-5 text-center text-sm text-muted-foreground">
        {t("login.noAccount")}{" "}
        <Link
          href={paths.signUp}
          className="font-semibold text-primary underline underline-offset-4"
        >
          {t("login.signUp")}
        </Link>
      </p>
    </>
  );
}
