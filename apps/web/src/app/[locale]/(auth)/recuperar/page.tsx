import { getTranslations } from "next-intl/server";
import { ForgotPasswordForm } from "@/components/auth/auth-forms";
import { Link } from "@/i18n/navigation";
import { paths } from "@/lib/paths";

export async function generateMetadata() {
  const t = await getTranslations("auth.forgot");
  return { title: t("title") };
}

export default async function ForgotPasswordPage() {
  const t = await getTranslations("auth.forgot");
  return (
    <>
      <div className="grid gap-1">
        <h1 className="text-4xl">{t("title")}</h1>
        <p className="text-muted-foreground">{t("subtitle")}</p>
      </div>
      <ForgotPasswordForm />
      <Link
        href={paths.login}
        className="text-sm font-medium text-primary underline underline-offset-4"
      >
        {t("back")}
      </Link>
    </>
  );
}
