"use client";

import {
  meetsAA,
  programDetailsSchema,
  stampIcons,
  STAMPS_MAX,
  STAMPS_MIN,
  PROXIMITY_TEXT_MAX,
  contrastRatio,
} from "@fidelly/domain";
import { Button } from "@fidelly/ui/components/button";
import { Label } from "@fidelly/ui/components/label";
import { NativeSelect, NativeSelectOption } from "@fidelly/ui/components/native-select";
import { Switch } from "@fidelly/ui/components/switch";
import { Textarea } from "@fidelly/ui/components/textarea";
import { useAction } from "next-safe-action/hooks";
import { useTranslations } from "next-intl";
import { useId, useState, type ReactNode, type SubmitEvent } from "react";
import { Field, FormMessage, useActionErrors, useFocusFirstInvalid } from "@/components/form";
import { ColorField } from "@/components/settings/color-field";
import { useRouter } from "@/i18n/navigation";
import { hasIssueUnder, issuesByPath } from "@/lib/issues";
import { programPath } from "@/lib/paths";
import { createProgramAction, updateProgramAction } from "@/server/actions/programs";
import { CardPreview } from "./card-preview";
import { toInput, type BranchOption, type EditorValues } from "./editor-values";
import { stampIconComponents } from "./stamp-icon";

function Section({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  return (
    <fieldset className="grid gap-4">
      <legend className="mb-1 text-lg font-semibold">{title}</legend>
      {children}
    </fieldset>
  );
}

function TextArea({
  label,
  hint,
  value,
  onChange,
  maxLength,
  error,
  disabled,
}: {
  readonly label: string;
  readonly hint?: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly maxLength: number;
  readonly error: string | null;
  readonly disabled?: boolean;
}) {
  const id = useId();
  const describedBy = [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].join(" ").trim();
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Textarea
        id={id}
        value={value}
        maxLength={maxLength}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        className="text-base"
      />
      {hint ? (
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function Toggle({
  label,
  checked,
  disabled,
  onChange,
  description,
}: {
  readonly label: string;
  readonly checked: boolean;
  readonly disabled?: boolean;
  readonly onChange: (checked: boolean) => void;
  readonly description?: string;
}) {
  const id = useId();
  return (
    <div className="grid gap-1">
      <div className="flex items-center gap-3">
        <Switch
          id={id}
          checked={checked}
          disabled={disabled}
          onCheckedChange={onChange}
          aria-describedby={description ? `${id}-description` : undefined}
        />
        <Label htmlFor={id}>{label}</Label>
      </div>
      {description ? (
        <p id={`${id}-description`} className="text-sm text-muted-foreground">
          {description}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Program editor (CLAUDE.md §2.2 and §7.4): details, card design with a live iPhone/Android
 * preview and an AA contrast check, proximity notice, birthday benefit and rules.
 */
export function ProgramEditor({
  programId,
  branches,
  initialBranchId,
  initial,
  businessName,
  logoUrl,
  coverUrl,
  readOnly,
}: {
  readonly programId: string | null;
  readonly branches: readonly BranchOption[];
  readonly initialBranchId: string;
  readonly initial: EditorValues;
  readonly businessName: string;
  readonly logoUrl: string | null;
  readonly coverUrl: string | null;
  readonly readOnly: boolean;
}) {
  const t = useTranslations("programs.editor");
  const router = useRouter();
  const branchSelectId = useId();
  const iconGroupId = useId();
  const [values, setValues] = useState(initial);
  const [branchId, setBranchId] = useState(initialBranchId);
  const [issues, setIssues] = useState(new Map<string, string>());
  const formRef = useFocusFirstInvalid(issues);
  const create = useAction(createProgramAction, {
    onSuccess: ({ data }) => {
      router.push(`${programPath(data.id)}?creado=1`);
    },
  });
  const update = useAction(updateProgramAction, {
    onSuccess: () => {
      router.refresh();
    },
  });
  const active = programId ? update : create;
  const { formError } = useActionErrors(active.result);
  const branch = branches.find((option) => option.id === branchId);
  const locationConfirmed = branch?.locationConfirmed ?? false;
  const error = (path: string, key: string) =>
    hasIssueUnder(issues, path) ? t(`errors.${key}`) : null;
  const set = (patch: Partial<EditorValues>) => {
    setValues({ ...values, ...patch });
  };
  const setDesign = (patch: Partial<EditorValues["design"]>) => {
    set({ design: { ...values.design, ...patch } });
  };

  const { backgroundColor, foregroundColor, labelColor } = values.design;
  const colorsValid = [backgroundColor, foregroundColor, labelColor].every((color) =>
    /^#[0-9A-F]{6}$/i.test(color),
  );
  const contrastIssues = colorsValid
    ? [
        {
          key: "text",
          ok: meetsAA(foregroundColor, backgroundColor),
          ratio: contrastRatio(foregroundColor, backgroundColor),
        },
        {
          key: "labels",
          ok: meetsAA(labelColor, backgroundColor),
          ratio: contrastRatio(labelColor, backgroundColor),
        },
      ].filter((check) => !check.ok)
    : [];
  const stamps = Number(values.stampsRequired);

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
      <form
        ref={formRef}
        noValidate
        className="grid gap-8"
        onSubmit={(event: SubmitEvent<HTMLFormElement>) => {
          event.preventDefault();
          const input = toInput(values);
          const parsed = programDetailsSchema.safeParse(input);
          setIssues(parsed.success ? new Map() : issuesByPath(parsed.error));
          if (!parsed.success) return;
          if (programId) update.execute({ programId, details: input });
          else create.execute({ branchId, details: input });
        }}
      >
        {update.hasSucceeded ? <FormMessage tone="success">{t("saved")}</FormMessage> : null}
        {formError ? <FormMessage tone="error">{formError}</FormMessage> : null}

        <fieldset disabled={readOnly} className="grid gap-8">
          <Section title={t("detailsTitle")}>
            {programId ? null : (
              <div className="grid gap-1.5">
                <Label htmlFor={branchSelectId}>{t("branch")}</Label>
                <NativeSelect
                  id={branchSelectId}
                  value={branchId}
                  onChange={(event) => {
                    setBranchId(event.target.value);
                  }}
                  className="w-full [&_select]:h-11 [&_select]:text-base"
                >
                  {branches.map((option) => (
                    <NativeSelectOption key={option.id} value={option.id}>
                      {option.name}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>
            )}
            <Field
              name="name"
              label={t("name")}
              value={values.name}
              maxLength={60}
              required
              onChange={(event) => {
                set({ name: event.target.value });
              }}
              error={error("name", "name")}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                name="stampsRequired"
                type="number"
                inputMode="numeric"
                min={STAMPS_MIN}
                max={STAMPS_MAX}
                label={t("stampsRequired")}
                hint={t("stampsHint", { min: STAMPS_MIN, max: STAMPS_MAX })}
                value={values.stampsRequired}
                onChange={(event) => {
                  set({ stampsRequired: event.target.value });
                }}
                error={error("stampsRequired", "stamps")}
              />
              <Field
                name="minMinutesBetweenStamps"
                type="number"
                inputMode="numeric"
                min={0}
                max={1440}
                label={t("minMinutes")}
                hint={t("minMinutesHint")}
                value={values.minMinutesBetweenStamps}
                onChange={(event) => {
                  set({ minMinutesBetweenStamps: event.target.value });
                }}
                error={error("minMinutesBetweenStamps", "minMinutes")}
              />
            </div>
            <Field
              name="rewardDescription"
              label={t("reward")}
              hint={t("rewardHint")}
              value={values.rewardDescription}
              maxLength={120}
              required
              onChange={(event) => {
                set({ rewardDescription: event.target.value });
              }}
              error={error("rewardDescription", "reward")}
            />
          </Section>

          <Section title={t("designTitle")}>
            <div className="grid gap-4 sm:grid-cols-3">
              <ColorField
                name="backgroundColor"
                label={t("backgroundColor")}
                defaultValue={backgroundColor}
                onChange={(color) => {
                  setDesign({ backgroundColor: color });
                }}
                error={error("design.backgroundColor", "color")}
              />
              <ColorField
                name="foregroundColor"
                label={t("foregroundColor")}
                defaultValue={foregroundColor}
                onChange={(color) => {
                  setDesign({ foregroundColor: color });
                }}
                error={error("design.foregroundColor", "color")}
              />
              <ColorField
                name="labelColor"
                label={t("labelColor")}
                defaultValue={labelColor}
                onChange={(color) => {
                  setDesign({ labelColor: color });
                }}
                error={error("design.labelColor", "color")}
              />
            </div>
            <div aria-live="polite" className="grid gap-2">
              {contrastIssues.map((check) => (
                <p
                  key={check.key}
                  className="rounded-lg border border-border bg-accent-soft px-3 py-2 text-sm text-accent-soft-foreground"
                >
                  {t(`contrast.${check.key}`, { ratio: check.ratio.toFixed(1) })}
                </p>
              ))}
            </div>
            <div role="radiogroup" aria-labelledby={iconGroupId} className="grid gap-2">
              <span id={iconGroupId} className="text-sm font-medium">
                {t("stampIcon")}
              </span>
              <div className="flex flex-wrap gap-2">
                {stampIcons.map((icon) => {
                  const Icon = stampIconComponents[icon];
                  const selected = values.design.stampIcon === icon;
                  return (
                    <label
                      key={icon}
                      className={`flex size-11 cursor-pointer items-center justify-center rounded-lg border has-focus-visible:ring-3 has-focus-visible:ring-ring/50 ${selected ? "border-primary bg-primary-soft text-primary-soft-foreground" : "border-border bg-surface"}`}
                    >
                      <input
                        type="radio"
                        name="stampIcon"
                        value={icon}
                        checked={selected}
                        onChange={() => {
                          setDesign({ stampIcon: icon });
                        }}
                        className="sr-only"
                      />
                      <Icon aria-hidden="true" className="size-5" />
                      <span className="sr-only">{t(`icons.${icon}`)}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </Section>

          <Section title={t("proximityTitle")}>
            <Toggle
              label={t("proximityEnabled")}
              checked={values.proximity.enabled && locationConfirmed}
              disabled={!locationConfirmed}
              description={locationConfirmed ? t("proximityHint") : t("proximityNeedsLocation")}
              onChange={(enabled) => {
                set({ proximity: { ...values.proximity, enabled } });
              }}
            />
            {values.proximity.enabled && locationConfirmed ? (
              <Field
                name="proximityText"
                label={t("proximityText")}
                hint={t("proximityTextHint", {
                  count: PROXIMITY_TEXT_MAX - values.proximity.text.length,
                })}
                value={values.proximity.text}
                maxLength={PROXIMITY_TEXT_MAX}
                onChange={(event) => {
                  set({ proximity: { ...values.proximity, text: event.target.value } });
                }}
                error={error("proximity", "proximityText")}
              />
            ) : null}
          </Section>

          <Section title={t("birthdayTitle")}>
            <Toggle
              label={t("birthdayEnabled")}
              checked={values.birthday.enabled}
              description={t("birthdayHint")}
              onChange={(enabled) => {
                set({ birthday: { ...values.birthday, enabled } });
              }}
            />
            {values.birthday.enabled ? (
              <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
                <Field
                  name="birthdayText"
                  label={t("birthdayText")}
                  value={values.birthday.text}
                  maxLength={120}
                  onChange={(event) => {
                    set({ birthday: { ...values.birthday, text: event.target.value } });
                  }}
                  error={error("birthday.text", "birthdayText")}
                />
                <Field
                  name="birthdayDays"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={60}
                  label={t("birthdayDays")}
                  value={values.birthday.validDays}
                  onChange={(event) => {
                    set({ birthday: { ...values.birthday, validDays: event.target.value } });
                  }}
                  error={error("birthday.validDays", "birthdayDays")}
                />
              </div>
            ) : null}
          </Section>

          <Section title={t("termsTitle")}>
            <TextArea
              label={t("terms")}
              hint={t("termsHint")}
              value={values.terms}
              maxLength={2000}
              onChange={(terms) => {
                set({ terms });
              }}
              error={error("terms", "terms")}
            />
          </Section>
        </fieldset>

        {readOnly ? null : (
          <Button type="submit" className="w-fit" disabled={active.isPending}>
            {programId ? t("save") : t("create")}
          </Button>
        )}
      </form>

      <aside
        aria-labelledby="preview-title"
        className="grid content-start gap-3 lg:sticky lg:top-6"
      >
        <h2 id="preview-title" className="text-xl">
          {t("previewTitle")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("previewHint")}</p>
        <CardPreview
          data={{
            businessName,
            programName: values.name,
            stampsRequired: Number.isInteger(stamps) ? stamps : 0,
            rewardDescription: values.rewardDescription,
            design: values.design,
            logoUrl,
            coverUrl,
          }}
        />
      </aside>
    </div>
  );
}
