"use client";

import { CAMPAIGN_MESSAGE_MAX } from "@fidelly/domain";
import { Button } from "@fidelly/ui/components/button";
import { Label } from "@fidelly/ui/components/label";
import { Textarea } from "@fidelly/ui/components/textarea";
import { Megaphone, Users } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useTranslations } from "next-intl";
import { Choice } from "@/components/choice";
import { useEffect, useId, useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { FormMessage, useActionErrors } from "@/components/form";
import { NotificationPreview } from "./notification-preview";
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
  businessName,
  logoUrl,
  branches,
  tags,
}: {
  readonly businessName: string;
  readonly logoUrl: string | null;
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
  // The preview's notification arrives again with each finished message.
  const [arrival, setArrival] = useState({ count: 0, message: "" });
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

  const arrive = (next: string) => {
    setArrival(({ count }) => ({ count: count + 1, message: next }));
  };

  const changeAudience = (update: () => void) => {
    update();
    setAnswer(null);
    setSent(false);
  };

  return (
    <section
      aria-labelledby="campaign-compose"
      className="grid w-full gap-5 surface-card p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:grid-rows-[1fr_auto] lg:gap-x-10"
    >
      <div className="flex min-w-0 flex-col gap-5">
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

        {/* From `lg` the message takes the height left beside the phone. */}
        <div className="flex flex-1 flex-col gap-2 lg:gap-3">
          <Label htmlFor={messageId}>{t("message")}</Label>
          <ul
            className="flex flex-wrap gap-2 lg:grid lg:grid-cols-2 lg:gap-3"
            aria-label={t("templatesLabel")}
          >
            {templates.map((key) => (
              <li key={key}>
                <button
                  type="button"
                  className="min-h-9 rounded-full border border-border bg-surface px-3.5 text-sm font-medium transition-colors hover:bg-primary-soft lg:grid lg:size-full lg:content-start lg:gap-0.5 lg:rounded-xl lg:py-2.5 lg:text-left focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                  onClick={() => {
                    const text = t(`templates.${key}.text`);
                    setMessage(text);
                    arrive(text);
                    setSent(false);
                  }}
                >
                  {t(`templates.${key}.label`)}
                  <span className="hidden font-normal text-pretty text-muted-foreground lg:block">
                    {t(`templates.${key}.text`)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Textarea
            id={messageId}
            maxLength={CAMPAIGN_MESSAGE_MAX}
            rows={3}
            className="flex-1 lg:resize-none"
            value={message}
            onBlur={() => {
              if (trimmed !== "" && message !== arrival.message) arrive(message);
            }}
            onChange={(event) => {
              setMessage(event.target.value);
              setSent(false);
            }}
          />
          <p className="text-right text-sm text-muted-foreground">
            {t("counter", { count: message.length })}
          </p>
        </div>
      </div>

      {/* Between the message and the send button on phones; at the right from `lg`. */}
      <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <NotificationPreview
          businessName={businessName}
          logoUrl={logoUrl}
          message={trimmed}
          arrivals={arrival.count}
        />
      </div>

      <div className="grid gap-4 border-t border-border/70 pt-5 sm:flex sm:flex-wrap sm:items-center sm:justify-between">
        <div aria-live="polite" aria-atomic="true" className="grid min-w-0 flex-1 gap-3">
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
          {trimmed === "" && !sent ? (
            <p className="-mt-2 text-sm text-muted-foreground">{t("sendNeedsMessage")}</p>
          ) : null}
        </div>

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
      </div>
    </section>
  );
}
