"use client";

import { TAG_NAME_MAX } from "@fidelly/domain";
import { Button } from "@fidelly/ui/components/button";
import { Input } from "@fidelly/ui/components/input";
import { Label } from "@fidelly/ui/components/label";
import { Plus, Tag as TagIcon, X } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useTranslations } from "next-intl";
import { useId, useRef, type SubmitEvent } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { FormMessage, formValue, useActionErrors } from "@/components/form";
import { useRouter } from "@/i18n/navigation";
import { createTagAction, deleteTagAction } from "@/server/actions/customers";

interface Tag {
  readonly id: string;
  readonly name: string;
}

/** Create and delete the business's tags (CLAUDE.md §2.7): one row to add, chips to remove. */
export function TagsManager({ tags }: { readonly tags: readonly Tag[] }) {
  const t = useTranslations("tags");
  const errors = useTranslations("auth.errors");
  const router = useRouter();
  const nameId = useId();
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
    <div className="grid gap-5 surface-card p-5">
      <form ref={form} onSubmit={onSubmit} className="flex items-center gap-2">
        <Label htmlFor={nameId} className="sr-only">
          {t("name")}
        </Label>
        <Input
          id={nameId}
          name="name"
          required
          maxLength={TAG_NAME_MAX}
          autoComplete="off"
          placeholder={t("name")}
          aria-invalid={nameError ? true : undefined}
          className="h-11 min-w-0 flex-1 rounded-full px-4 text-base"
        />
        <Button type="submit" className="h-11 rounded-full px-5" disabled={creator.isPending}>
          <Plus aria-hidden="true" />
          {t("create")}
        </Button>
      </form>
      <div aria-live="polite">
        {nameError ? <FormMessage tone="error">{nameError}</FormMessage> : null}
        {createErrors.formError ? (
          <FormMessage tone="error">{createErrors.formError}</FormMessage>
        ) : null}
        {deleteErrors.formError ? (
          <FormMessage tone="error">{deleteErrors.formError}</FormMessage>
        ) : null}
      </div>

      {tags.length === 0 ? (
        <p className="flex items-center gap-2 text-muted-foreground">
          <TagIcon aria-hidden="true" className="size-4" />
          {t("emptyTitle")}
        </p>
      ) : (
        <ul className="flex flex-wrap gap-2" aria-label={t("listLabel")}>
          {tags.map((tag) => (
            <li
              key={tag.id}
              className="flex h-10 items-center gap-1 rounded-full bg-primary-soft pr-1 pl-4 font-semibold text-primary-soft-foreground"
            >
              {tag.name}
              <ConfirmDialog
                trigger={<X aria-hidden="true" className="size-4" />}
                triggerLabel={t("delete", { name: tag.name })}
                title={t("deleteTitle", { name: tag.name })}
                description={t("deleteBody")}
                confirmLabel={t("deleteConfirm")}
                destructive
                triggerVariant="ghost"
                triggerClassName="size-8 rounded-full p-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                pending={deleter.isPending}
                onConfirm={() => {
                  deleter.execute({ tagId: tag.id });
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
