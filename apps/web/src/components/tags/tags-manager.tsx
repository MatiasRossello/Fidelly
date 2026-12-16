"use client";

import { TAG_NAME_MAX } from "@fidelly/domain";
import { Button } from "@fidelly/ui/components/button";
import { Tag as TagIcon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useTranslations } from "next-intl";
import { useRef, type SubmitEvent } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Field, FormMessage, formValue, useActionErrors } from "@/components/form";
import { EmptyState } from "@/components/panel/empty-state";
import { useRouter } from "@/i18n/navigation";
import { createTagAction, deleteTagAction } from "@/server/actions/customers";

interface Tag {
  readonly id: string;
  readonly name: string;
}

/** Create and delete the business's tags (CLAUDE.md §2.7). */
export function TagsManager({ tags }: { readonly tags: readonly Tag[] }) {
  const t = useTranslations("tags");
  const errors = useTranslations("auth.errors");
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const creator = useAction(createTagAction, {
    onSuccess: () => {
      form.current?.reset();
      router.refresh();
    },
  });
  const deleter = useAction(deleteTagAction, {
    onSuccess: () => {
      router.refresh();
    },
  });
  const createErrors = useActionErrors(creator.result);
  const deleteErrors = useActionErrors(deleter.result);
  const nameError = creator.result.validationErrors ? errors("invalid_tag") : null;

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    creator.execute({ name: formValue(new FormData(event.currentTarget), "name") });
  };

  return (
    <div className="grid gap-6">
      <form
        ref={form}
        onSubmit={onSubmit}
        className="grid gap-4 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-[1fr_auto] sm:items-end"
      >
        <Field
          name="name"
          required
          maxLength={TAG_NAME_MAX}
          autoComplete="off"
          label={t("name")}
          hint={t("nameHint")}
          error={nameError}
        />
        <Button type="submit" className="h-11" disabled={creator.isPending}>
          {t("create")}
        </Button>
        <div aria-live="polite" className="sm:col-span-2">
          {createErrors.formError ? (
            <FormMessage tone="error">{createErrors.formError}</FormMessage>
          ) : null}
          {creator.hasSucceeded ? <FormMessage tone="success">{t("created")}</FormMessage> : null}
        </div>
      </form>

      {tags.length === 0 ? (
        <EmptyState icon={TagIcon} title={t("emptyTitle")}>
          {t("emptyBody")}
        </EmptyState>
      ) : (
        <ul className="grid gap-2" aria-label={t("listLabel")}>
          {tags.map((tag) => (
            <li
              key={tag.id}
              className="flex min-h-14 items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-2"
            >
              <span className="font-semibold">{tag.name}</span>
              <ConfirmDialog
                trigger={t("delete", { name: tag.name })}
                title={t("deleteTitle", { name: tag.name })}
                description={t("deleteBody")}
                confirmLabel={t("deleteConfirm")}
                destructive
                triggerVariant="outline"
                pending={deleter.isPending}
                onConfirm={() => {
                  deleter.execute({ tagId: tag.id });
                }}
              />
            </li>
          ))}
        </ul>
      )}
      <div aria-live="polite">
        {deleteErrors.formError ? (
          <FormMessage tone="error">{deleteErrors.formError}</FormMessage>
        ) : null}
        {deleter.hasSucceeded ? <FormMessage tone="success">{t("deleted")}</FormMessage> : null}
      </div>
    </div>
  );
}
