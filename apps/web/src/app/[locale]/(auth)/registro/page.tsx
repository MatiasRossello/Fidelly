import { getTranslations } from "next-intl/server";
import { AuthDivider } from "@/components/auth/auth-divider";
import { GoogleButton, SignUpForm } from "@/components/auth/auth-forms";
import { Link } from "@/i18n/navigation";
import { paths } from "@/lib/paths";

export async function generateMetadata() {
  const t = await getTranslations("auth.signUp");
  return { title: t("title") };
}

export default async function SignUpPage() {
  const t = await getTranslations("auth");
  return (
    <>
      <div className="grid gap-2">
        <h1 className="text-4xl">{t("signUp.title")}</h1>
        <p className="text-muted-foreground">{t("signUp.subtitle")}</p>
      </div>
      <GoogleButton />
      <AuthDivider>{t("orEmail")}</AuthDivider>
      <SignUpForm />
      <p className="border-t border-border/70 pt-5 text-center text-sm text-muted-foreground">
        {t("signUp.haveAccount")}{" "}
        <Link
          href={paths.login}
          className="font-semibold text-primary underline underline-offset-4"
        >
          {t("signUp.login")}
        </Link>
      </p>
    </>
  );
}
