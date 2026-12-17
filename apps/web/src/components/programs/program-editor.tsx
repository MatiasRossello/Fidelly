"use client";

import {
  contrastRatio,
  meetsAA,
  programDetailsSchema,
  PROXIMITY_TEXT_MAX,
  STAMPS_MAX,
  STAMPS_MIN,
} from "@fidelly/domain";
import { Button } from "@fidelly/ui/components/button";
import { Label } from "@fidelly/ui/components/label";
import { NativeSelect, NativeSelectOption } from "@fidelly/ui/components/native-select";
import { Switch } from "@fidelly/ui/components/switch";
import { Gift, MapPin, Palette, ScrollText, Ticket, type LucideIcon } from "lucide-react";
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
import { MilestoneDialog, MilestoneList, type MilestoneTarget } from "./milestones";
import { StampIconPicker } from "./stamp-icon-picker";
import { TermsField } from "./terms-field";

/** One card of the editor: an icon, a title, a line on what it is for, then its fields. */
function Section({
  icon: Icon,
  title,
  description,
  children,
}: {
  readonly icon: LucideIcon;
  readonly title: string;
  readonly description: string;
  readonly children: ReactNode;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className="grid gap-5 rounded-2xl border border-border bg-surface p-5 shadow-xs sm:p-6"
    >
      <header className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary-soft-foreground">
          <Icon aria-hidden="true" className="size-5" />
        </span>
        <span className="grid gap-0.5">
          <h2 id={id} className="text-lg">
            {title}
          </h2>
          <span className="text-sm text-muted-foreground">{description}</span>
        </span>
      </header>
      {children}
    </section>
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

function useContrastIssues(design: EditorValues["design"]) {
  const { backgroundColor, foregroundColor, labelColor } = design;
  const valid = [backgroundColor, foregroundColor, labelColor].every((color) =>
    /^#[0-9A-F]{6}$/i.test(color),
  );
  if (!valid) return [];
  return [
    { key: "text", color: foregroundColor },
    { key: "labels", color: labelColor },
  ]
    .filter((check) => !meetsAA(check.color, backgroundColor))
    .map((check) => ({ key: check.key, ratio: contrastRatio(check.color, backgroundColor) }));
}

/**
 * Program editor (CLAUDE.md §2.2 and §7.4): details, rewards with partial rewards picked on the
 * live preview (ADR 0011), card design with an AA contrast check, proximity notice and rules.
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
  const [values, setValues] = useState(initial);
  const [branchId, setBranchId] = useState(initialBranchId);
  const [issues, setIssues] = useState(new Map<string, string>());
  const [milestoneTarget, setMilestoneTarget] = useState<MilestoneTarget | null>(null);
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
    setValues((current) => ({ ...current, ...patch }));
  };
  const setDesign = (patch: Partial<EditorValues["design"]>) => {
    setValues((current) => ({ ...current, design: { ...current.design, ...patch } }));
  };
  const contrastIssues = useContrastIssues(values.design);
  const stamps = Number(values.stampsRequired);
  const stampsRequired = Number.isInteger(stamps) ? stamps : 0;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
      <form
        ref={formRef}
        noValidate
        className="grid content-start gap-6"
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

        <fieldset disabled={readOnly} className="grid gap-6">
          <Section icon={Ticket} title={t("detailsTitle")} description={t("detailsDescription")}>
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
          </Section>

          <Section icon={Gift} title={t("rewardsTitle")} description={t("rewardsDescription")}>
            <div className="grid gap-4 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)]">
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
            </div>
            <MilestoneList
              milestones={values.milestones}
              stampsRequired={stampsRequired}
              readOnly={readOnly}
              error={error("milestones", "milestones")}
              onEdit={setMilestoneTarget}
              onChange={(milestones) => {
                set({ milestones });
              }}
            />
          </Section>

          <Section icon={Palette} title={t("designTitle")} description={t("designDescription")}>
            <StampIconPicker
              value={values.design.stampIcon}
              onChange={(stampIcon) => {
                setDesign({ stampIcon });
              }}
            />
            <div className="grid gap-4 sm:grid-cols-3">
              <ColorField
                name="backgroundColor"
                label={t("backgroundColor")}
                defaultValue={values.design.backgroundColor}
                onChange={(color) => {
                  setDesign({ backgroundColor: color });
                }}
                error={error("design.backgroundColor", "color")}
              />
              <ColorField
                name="foregroundColor"
                label={t("foregroundColor")}
                defaultValue={values.design.foregroundColor}
                onChange={(color) => {
                  setDesign({ foregroundColor: color });
                }}
                error={error("design.foregroundColor", "color")}
              />
              <ColorField
                name="labelColor"
                label={t("labelColor")}
                defaultValue={values.design.labelColor}
                onChange={(color) => {
                  setDesign({ labelColor: color });
                }}
                error={error("design.labelColor", "color")}
              />
            </div>
            <div aria-live="polite" className="grid gap-2 empty:hidden">
              {contrastIssues.map((check) => (
                <p
                  key={check.key}
                  className="rounded-lg border border-border bg-accent-soft px-3 py-2 text-sm text-accent-soft-foreground"
                >
                  {t(`contrast.${check.key}`, { ratio: check.ratio.toFixed(1) })}
                </p>
              ))}
            </div>
          </Section>

          <Section
            icon={MapPin}
            title={t("proximityTitle")}
            description={t("proximityDescription")}
          >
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

          <Section icon={ScrollText} title={t("rulesTitle")} description={t("rulesDescription")}>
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
              className="sm:max-w-60"
            />
            <TermsField
              value={values.terms}
              readOnly={readOnly}
              error={error("terms", "terms")}
              onChange={(terms) => {
                set({ terms });
              }}
            />
          </Section>
        </fieldset>

        {readOnly ? null : (
          <Button type="submit" size="lg" className="w-full sm:w-fit" disabled={active.isPending}>
            {programId ? t("save") : t("create")}
          </Button>
        )}
      </form>

      <aside
        aria-labelledby="preview-title"
        className="grid content-start gap-3 self-start rounded-3xl bg-primary-soft p-5 text-primary-soft-foreground lg:sticky lg:top-6"
      >
        <h2 id="preview-title" className="text-xl">
          {t("previewTitle")}
        </h2>
        <p className="text-sm">{readOnly ? t("previewHintReadOnly") : t("previewHint")}</p>
        <CardPreview
          data={{
            businessName,
            programName: values.name,
            stampsRequired,
            rewardDescription: values.rewardDescription,
            milestones: values.milestones,
            design: values.design,
            logoUrl,
            coverUrl,
          }}
          onPickStamp={
            readOnly
              ? undefined
              : (stamp) => {
                  setMilestoneTarget({ stamp, fixed: true });
                }
          }
        />
      </aside>

      <MilestoneDialog
        target={milestoneTarget}
        milestones={values.milestones}
        stampsRequired={stampsRequired}
        onClose={() => {
          setMilestoneTarget(null);
        }}
        onChange={(milestones) => {
          set({ milestones });
          setMilestoneTarget(null);
        }}
      />
    </div>
  );
}
