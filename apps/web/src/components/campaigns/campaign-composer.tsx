"use client";

import { CAMPAIGN_MESSAGE_MAX } from "@fidelly/domain";
import { Button } from "@fidelly/ui/components/button";
import { Label } from "@fidelly/ui/components/label";
import { Textarea } from "@fidelly/ui/components/textarea";
import { BellRing, Megaphone, Users } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useTranslations } from "next-intl";
import { Choice } from "@/components/choice";
import { useEffect, useId, useState } from "react";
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
 * Write, count and send a campaign (CLAUDE.md §2.5, §7 Campañas). The count is asked on its
 * own whenever the audience changes, so the send button always says how many receive it.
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
  const [branch, setBranch] = useState(branches[0]?.id ?? "");
  const [tag, setTag] = useState("");
  const [message, setMessage] = useState("");
  const [answer, setAnswer] = useState<CampaignAnswer | null>(null);
  const [sent, setSent] = useState(false);
  const templates = ["twoForOne", "missYou", "newItem", "today"] as const;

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

  const { execute: countRecipients } = count;
  useEffect(() => {
    if (branch !== "") countRecipients({ branchId: branch, tagId: tag === "" ? null : tag });
  }, [branch, tag, countRecipients]);

  const changeAudience = (update: () => void) => {
    update();
    setAnswer(null);
    setSent(false);
  };

  return (
    <section
      aria-labelledby="campaign-compose"
      className="grid w-full gap-5 surface-card p-5 sm:p-6"
    >
      <h2 id="campaign-compose" className="text-xl">
        {t("composeTitle")}
      </h2>
      <p className="-mt-3 text-sm text-pretty text-muted-foreground">{t("composeHint")}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor={branchId}>{t("branch")}</Label>
          <Choice
            id={branchId}
            value={branch}
            onValueChange={(next) => {
              changeAudience(() => {
                setBranch(next);
              });
            }}
            options={branches.map((option) => ({ value: option.id, label: option.name }))}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor={tagId}>{t("tag")}</Label>
          <Choice
            id={tagId}
            value={tag}
            onValueChange={(next) => {
              changeAudience(() => {
                setTag(next);
              });
            }}
            options={[
              { value: "", label: t("allCustomers") },
              ...tags.map((option) => ({ value: option.id, label: option.name })),
            ]}
          />
        </div>
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor={messageId}>{t("message")}</Label>
        <ul className="flex flex-wrap gap-2" aria-label={t("templatesLabel")}>
          {templates.map((key) => (
            <li key={key}>
              <button
                type="button"
                className="min-h-9 rounded-full border border-border bg-surface px-3.5 text-sm font-medium transition-colors hover:bg-primary-soft focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                onClick={() => {
                  setMessage(t(`templates.${key}.text`));
                  setSent(false);
                }}
              >
                {t(`templates.${key}.label`)}
              </button>
            </li>
          ))}
        </ul>
        <Textarea
          id={messageId}
          maxLength={CAMPAIGN_MESSAGE_MAX}
          rows={3}
          value={message}
          onChange={(event) => {
            setMessage(event.target.value);
            setSent(false);
          }}
        />
        <p className="text-right text-sm text-muted-foreground">
          {t("counter", { count: message.length })}
        </p>
      </div>

      <figure className="grid gap-2">
        <figcaption className="text-sm font-medium text-muted-foreground">
          {t("previewLabel")}
        </figcaption>
        <div className="flex max-w-md items-start gap-3 rounded-2xl bg-surface-elevated p-3 shadow-raised ring-1 ring-border">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
            <BellRing aria-hidden="true" className="size-4" />
          </span>
          <p
            className={`min-w-0 text-sm text-pretty break-words ${trimmed === "" ? "text-muted-foreground" : ""}`}
          >
            {trimmed === "" ? t("previewEmpty") : trimmed}
          </p>
        </div>
      </figure>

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
        {!sent ? (
          <p className="flex items-center gap-2 font-semibold">
            <Users aria-hidden="true" className="size-5" />
            {recipients === null ? t("counting") : t("recipients", { count: recipients })}
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {recipients !== null && recipients > 0 && trimmed !== "" && !sent ? (
          <ConfirmDialog
            trigger={t("sendTo", { count: recipients })}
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
        ) : (
          <Button type="button" disabled>
            <Megaphone aria-hidden="true" />
            {t("send")}
          </Button>
        )}
        {trimmed === "" && !sent ? (
          <span className="text-sm text-muted-foreground">{t("sendNeedsMessage")}</span>
        ) : null}
      </div>
    </section>
  );
}
