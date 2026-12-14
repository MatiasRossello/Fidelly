import { getTranslations } from "next-intl/server";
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
      <div className="grid gap-1">
        <h1 className="text-2xl">{t("signUp.title")}</h1>
        <p className="text-muted-foreground">{t("signUp.subtitle")}</p>
      </div>
      <SignUpForm />
      <p className="text-center text-sm text-muted-foreground">{t("orContinue")}</p>
      <GoogleButton />
      <p className="text-sm">
        {t("signUp.haveAccount")}{" "}
        <Link href={paths.login} className="font-medium text-primary underline underline-offset-4">
          {t("signUp.login")}
        </Link>
      </p>
    </>
  );
}
