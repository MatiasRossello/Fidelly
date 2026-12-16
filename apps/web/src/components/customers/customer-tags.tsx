"use client";

import { useAction } from "next-safe-action/hooks";
import { useTranslations } from "next-intl";
import { useId, useOptimistic, useTransition } from "react";
import { FormMessage, useActionErrors } from "@/components/form";
import { useRouter } from "@/i18n/navigation";
import { setCustomerTagAction } from "@/server/actions/customers";

interface Tag {
  readonly id: string;
  readonly name: string;
}

/** Tags of one customer as checkboxes; each change is saved (and audited) right away. */
export function CustomerTags({
  customerId,
  tags,
  selected,
}: {
  readonly customerId: string;
  readonly tags: readonly Tag[];
  readonly selected: readonly string[];
}) {
  const t = useTranslations("customers.profile");
  const router = useRouter();
  const hintId = useId();
  const [, startTransition] = useTransition();
  const [checked, setChecked] = useOptimistic(
    new Set(selected),
    (current, change: { readonly tagId: string; readonly tagged: boolean }) => {
      const next = new Set(current);
      if (change.tagged) next.add(change.tagId);
      else next.delete(change.tagId);
      return next;
    },
  );
  const tagger = useAction(setCustomerTagAction, {
    onSettled: () => {
      router.refresh();
    },
  });
  const { formError } = useActionErrors(tagger.result);

  return (
    <fieldset className="grid gap-3" aria-describedby={hintId}>
      <legend className="sr-only">{t("tags")}</legend>
      <p id={hintId} className="text-sm text-muted-foreground">
        {t("tagsHint")}
      </p>
      <ul className="flex flex-wrap gap-2">
        {tags.map((tag) => (
          <li key={tag.id}>
            <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-border px-4 has-checked:border-primary has-checked:bg-primary-soft has-focus-visible:ring-2 has-focus-visible:ring-ring">
              <input
                type="checkbox"
                className="size-4 accent-primary"
                checked={checked.has(tag.id)}
                onChange={(event) => {
                  const tagged = event.currentTarget.checked;
                  startTransition(async () => {
                    setChecked({ tagId: tag.id, tagged });
                    await tagger.executeAsync({ customerId, tagId: tag.id, tagged });
                  });
                }}
              />
              {tag.name}
            </label>
          </li>
        ))}
      </ul>
      <div aria-live="polite">
        {formError ? <FormMessage tone="error">{formError}</FormMessage> : null}
        {tagger.hasSucceeded ? <FormMessage tone="success">{t("tagSaved")}</FormMessage> : null}
      </div>
    </fieldset>
  );
}
