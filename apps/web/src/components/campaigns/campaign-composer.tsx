"use client";

import { CAMPAIGN_MESSAGE_MAX } from "@fidelly/domain";
import { Button } from "@fidelly/ui/components/button";
import { Label } from "@fidelly/ui/components/label";
import { NativeSelect, NativeSelectOption } from "@fidelly/ui/components/native-select";
import { Textarea } from "@fidelly/ui/components/textarea";
import { Megaphone, Users } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { FormMessage, useActionErrors } from "@/components/form";
import { useRouter } from "@/i18n/navigation";
import {
  countRecipientsAction,
  sendCampaignAction,
  type CampaignAnswer,
} from "@/server/actions/campaigns";

interface Option {
  readonly id: string;
  readonly name: string;
}

/**
 * Write, preview, count and send a campaign (CLAUDE.md §2.5, §7 Campañas). The count is asked
 * again whenever the audience changes, so the confirmation always says how many receive it.
 */
export function CampaignComposer({
  branches,
  tags,
}: {
  readonly branches: readonly Option[];
  readonly tags: readonly Option[];
}) {
  const t = useTranslations("campaigns");
  const router = useRouter();
  const branchId = useId();
  const tagId = useId();
  const messageId = useId();
  const hintId = `${messageId}-hint`;
  const [branch, setBranch] = useState(branches[0]?.id ?? "");
  const [tag, setTag] = useState("");
  const [message, setMessage] = useState("");
  const [answer, setAnswer] = useState<CampaignAnswer | null>(null);
  const [sent, setSent] = useState(false);

  const count = useAction(countRecipientsAction, {
    onSuccess: ({ data }) => {
      setAnswer(data);
    },
  });
  const send = useAction(sendCampaignAction, {
    onSuccess: ({ data }) => {
      setAnswer(data);
      if (data.ok) {
        setSent(true);
        setMessage("");
        router.refresh();
      }
    },
  });
  const errors = [
    useActionErrors(count.result).formError,
    useActionErrors(send.result).formError,
  ].filter((text): text is string => text !== null);
  const pending = count.isPending || send.isPending;
  const audience = { branchId: branch, tagId: tag === "" ? null : tag };
  const trimmed = message.trim();
  const recipients = answer?.ok === true ? answer.recipients : null;

  const changeAudience = (update: () => void) => {
    update();
    setAnswer(null);
    setSent(false);
  };

  return (
    <section
      aria-labelledby="campaign-compose"
      className="grid gap-5 rounded-2xl border border-border bg-surface p-5"
    >
      <h2 id="campaign-compose" className="text-xl">
        {t("composeTitle")}
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor={branchId}>{t("branch")}</Label>
          <NativeSelect
            id={branchId}
            className="w-full"
            value={branch}
            onChange={(event) => {
              changeAudience(() => {
                setBranch(event.target.value);
              });
            }}
          >
            {branches.map((option) => (
              <NativeSelectOption key={option.id} value={option.id}>
                {option.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor={tagId}>{t("tag")}</Label>
          <NativeSelect
            id={tagId}
            className="w-full"
            value={tag}
            onChange={(event) => {
              changeAudience(() => {
                setTag(event.target.value);
              });
            }}
          >
            <NativeSelectOption value="">{t("allCustomers")}</NativeSelectOption>
            {tags.map((option) => (
              <NativeSelectOption key={option.id} value={option.id}>
                {option.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor={messageId}>{t("message")}</Label>
        <Textarea
          id={messageId}
          aria-describedby={hintId}
          maxLength={CAMPAIGN_MESSAGE_MAX}
          rows={3}
          value={message}
          onChange={(event) => {
            setMessage(event.target.value);
            setSent(false);
          }}
        />
        <p id={hintId} className="flex justify-between text-sm text-muted-foreground">
          <span>{t("messageHint")}</span>
          <span>{t("counter", { count: message.length })}</span>
        </p>
      </div>

      {trimmed === "" ? null : (
        <figure className="grid gap-2">
          <figcaption className="text-sm font-semibold text-muted-foreground">
            {t("preview")}
          </figcaption>
          <div className="grid max-w-sm gap-1 rounded-2xl bg-primary p-4 text-primary-foreground">
            <p className="text-xs font-semibold tracking-wide uppercase">{t("previewHeader")}</p>
            <p className="text-sm">{trimmed}</p>
          </div>
        </figure>
      )}

      <p className="text-sm text-muted-foreground">{t("limitHint")}</p>

      <div aria-live="polite" aria-atomic="true" className="grid gap-3">
        {errors.map((text) => (
          <FormMessage key={text} tone="error">
            {text}
          </FormMessage>
        ))}
        {answer?.ok === false ? (
          <FormMessage tone="error">{t(`errors.${answer.code}`)}</FormMessage>
        ) : null}
        {sent ? <FormMessage tone="success">{t("sent")}</FormMessage> : null}
        {recipients !== null && !sent ? (
          <p className="flex items-center gap-2 font-semibold">
            <Users aria-hidden="true" className="size-5" />
            {t("recipients", { count: recipients })}
          </p>
        ) : null}
      </div>
      <p className="text-sm text-muted-foreground">{t("recipientsHint")}</p>

      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          variant="outline"
          disabled={pending || branch === ""}
          onClick={() => {
            count.execute(audience);
          }}
        >
          <Users aria-hidden="true" />
          {t("count")}
        </Button>
        {recipients !== null && recipients > 0 && trimmed !== "" && !sent ? (
          <ConfirmDialog
            trigger={t("send")}
            triggerVariant="default"
            title={t("sendTitle")}
            description={t("sendBody", { count: recipients })}
            confirmLabel={t("sendConfirm")}
            pending={pending}
            onConfirm={() => {
              send.execute({ ...audience, message: trimmed });
            }}
          >
            <p className="flex items-start gap-2 text-sm">
              <Megaphone aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              {trimmed}
            </p>
          </ConfirmDialog>
        ) : null}
      </div>
    </section>
  );
}
