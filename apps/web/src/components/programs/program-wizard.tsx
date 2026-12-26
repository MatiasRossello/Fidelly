"use client";

import { PROXIMITY_TEXT_MAX, programDetailsSchema, type LogoStyle } from "@fidelly/domain";
import { Button } from "@fidelly/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@fidelly/ui/components/dialog";
import { cn } from "@fidelly/ui/lib/utils";
import { ArrowLeft, ArrowRight, Check, X } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type ReactNode, type SubmitEvent } from "react";
import { Field, FormMessage, useActionErrors } from "@/components/form";
import { Link, useRouter } from "@/i18n/navigation";
import { paths, programPath } from "@/lib/paths";
import { activateProgramAction, createProgramAction } from "@/server/actions/programs";
import { CardPreview } from "./card-preview";
import { toInput, type EditorValues } from "./editor-values";
import { suggestedStamp } from "./milestones";
import { StampIconPicker } from "./stamp-icon-picker";
import { StampStepper } from "./stamp-stepper";
import { StylePicker } from "./style-picker";
import { TermsField } from "./terms-field";
import { WaitPicker } from "./wait-picker";
import { WizardMilestones } from "./wizard-milestones";

export interface WizardBranch {
  readonly id: string;
  readonly name: string;
  /** The branch already has an active program: a new one can only be saved as a draft. */
  readonly hasActiveProgram: boolean;
  /** The pin is confirmed on the map: the proximity notice can be turned on. */
  readonly locationConfirmed: boolean;
}

type Step =
  "branch" | "reward" | "stamps" | "style" | "proximity" | "wait" | "terms" | "name" | "summary";

const QUICK_STAMPS = [5, 8, 10, 12] as const;
const NAME_MAX = 60;

/** "10 sellos, un café gratis": a name to start from, built from the answers. */
function suggestName(template: string): string {
  return template.length > NAME_MAX ? `${template.slice(0, NAME_MAX - 1).trimEnd()}…` : template;
}

/** "Sin espera", "10 min", "1 h", "1 día": the wait between stamps in short. */
function waitText(
  minutes: number,
  o: (key: "noWait" | "minutes" | "hours" | "oneDay", values?: { count: number }) => string,
): string {
  if (minutes === 0) return o("noWait");
  if (minutes === 1440) return o("oneDay");
  if (minutes % 60 === 0) return o("hours", { count: minutes / 60 });
  return o("minutes", { count: minutes });
}

/**
 * Creates a program one question at a time, full screen, with the card taking shape beside the
 * questions: the card, then its rules (proximity notice, wait between stamps, terms), the name
 * and a summary to check before creating it.
 */
export function ProgramWizard({
  branches,
  initialBranchId,
  initial,
  businessName,
  logoUrl,
  logoStyle,
}: {
  readonly branches: readonly WizardBranch[];
  readonly initialBranchId: string;
  readonly initial: EditorValues;
  readonly businessName: string;
  readonly logoUrl: string | null;
  readonly logoStyle: LogoStyle | null;
}) {
  const t = useTranslations("programs.wizard");
  const o = useTranslations("programs.editor.options");
  const router = useRouter();
  const steps: Step[] = [
    ...(branches.length > 1 ? (["branch"] as const) : []),
    "reward",
    "stamps",
    "style",
    "proximity",
    "wait",
    "terms",
    "name",
    "summary",
  ];
  const [index, setIndex] = useState(0);
  const [values, setValues] = useState(initial);
  const [branchId, setBranchId] = useState(initialBranchId);
  const [nameTouched, setNameTouched] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [milestoneStamp, setMilestoneStamp] = useState<number | null>(null);
  const milestoneRewardRef = useRef<HTMLInputElement>(null);
  const [colorsVersion, setColorsVersion] = useState(0);
  const create = useAction(createProgramAction);
  const activate = useAction(activateProgramAction);
  const createErrors = useActionErrors(create.result);
  const activateErrors = useActionErrors(activate.result);
  const formError = createErrors.formError ?? activateErrors.formError;
  const pending = create.isPending || activate.isPending;
  const stepRef = useRef<HTMLDivElement>(null);
  const headingId = useId();

  const step = steps[index] ?? "summary";
  const stamps = Number(values.stampsRequired);
  const stampsRequired = Number.isInteger(stamps) ? stamps : 0;
  const branch = branches.find((option) => option.id === branchId);
  const locationConfirmed = branch?.locationConfirmed ?? false;
  const proximityOn = values.proximity.enabled && locationConfirmed;
  const dirty = JSON.stringify(values) !== JSON.stringify(initial);
  // The add row stays on the stamp picked, while it still fits the card; else the suggested one.
  const addStamp =
    milestoneStamp !== null && milestoneStamp < stampsRequired
      ? milestoneStamp
      : suggestedStamp(values.milestones, stampsRequired);
  const set = (patch: Partial<EditorValues>) => {
    setValues((current) => ({ ...current, ...patch }));
  };

  // The wizard covers the panel: the page behind it does not scroll.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("overflow-hidden");
    return () => {
      root.classList.remove("overflow-hidden");
    };
  }, []);

  // Each new question takes the focus: its first field, or else its title.
  useEffect(() => {
    const container = stepRef.current;
    if (!container) return;
    const field = container.querySelector<HTMLElement>(
      "input:not([type=hidden]):not([type=radio]), input[type=radio]:checked, textarea",
    );
    (field ?? container.querySelector<HTMLElement>("h1"))?.focus();
  }, [index]);

  /** The answer of the current step, checked before moving on; null when it is fine. */
  const stepIsValid = (): boolean => {
    if (step === "reward") {
      const text = values.rewardDescription.trim();
      return text.length >= 2 && text.length <= 120;
    }
    if (step === "stamps")
      return programDetailsSchema.shape.stampsRequired.safeParse(stamps).success;
    if (step === "proximity") {
      return !proximityOn || values.proximity.text.trim().length > 0;
    }
    if (step === "wait") {
      return programDetailsSchema.shape.minMinutesBetweenStamps.safeParse(
        Number(values.minMinutesBetweenStamps),
      ).success;
    }
    if (step === "terms") return values.terms.trim().length <= 2000;
    if (step === "name") {
      const text = values.name.trim();
      return text.length >= 2 && text.length <= NAME_MAX;
    }
    return true;
  };

  const goTo = (next: number) => {
    setInvalid(false);
    // The name starts from the answers, until the owner writes one.
    if (steps[next] === "name" && !nameTouched) {
      set({
        name: suggestName(
          t("suggestedName", { count: stampsRequired, reward: values.rewardDescription.trim() }),
        ),
      });
    }
    setIndex(next);
  };

  const next = () => {
    if (!stepIsValid()) {
      setInvalid(true);
      return;
    }
    goTo(Math.min(index + 1, steps.length - 1));
  };

  const finish = async (andActivate: boolean) => {
    const input = toInput({
      ...values,
      proximity: proximityOn ? values.proximity : { enabled: false, text: values.proximity.text },
    });
    if (!programDetailsSchema.safeParse(input).success) {
      // Something was left wrong: back to the first step that fails.
      setInvalid(true);
      return;
    }
    const created = await create.executeAsync({ branchId, details: input });
    const id = created.data?.id;
    if (!id) return;
    if (andActivate) await activate.executeAsync({ programId: id });
    router.push(`${programPath(id)}?creado=1&vista=compartir`);
  };

  const exit = () => {
    if (dirty) setConfirmExit(true);
    else router.push(paths.programs);
  };

  const canActivate = !(branch?.hasActiveProgram ?? false);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={headingId}
      className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-background"
    >
      <header className="sticky top-0 z-10 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 sm:px-6">
          <Button type="button" variant="ghost" size="icon" aria-label={t("exit")} onClick={exit}>
            <X aria-hidden="true" />
          </Button>
          <div className="grid flex-1 gap-1.5">
            <p className="text-xs font-medium text-muted-foreground">
              {t("step", { current: index + 1, total: steps.length })}
            </p>
            <Progress current={index + 1} total={steps.length} label={t("progress")} />
          </div>
        </div>
      </header>

      <form
        noValidate
        className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-[minmax(0,1fr)] items-start gap-10 px-4 pt-8 pb-36 sm:px-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-16 lg:pt-14"
        onSubmit={(event: SubmitEvent<HTMLFormElement>) => {
          event.preventDefault();
          if (step !== "summary") next();
        }}
      >
        <div
          ref={stepRef}
          key={step}
          className="grid max-w-xl content-start gap-6 animate-in fade-in slide-in-from-bottom-2 duration-300 motion-reduce:animate-none"
        >
          <div className="grid gap-2">
            <h1
              id={headingId}
              tabIndex={-1}
              className="text-2xl font-extrabold text-balance outline-none sm:text-3xl"
            >
              {t(`steps.${step}.question`)}
            </h1>
            <p className="text-pretty text-muted-foreground">{t(`steps.${step}.hint`)}</p>
          </div>

          {step === "branch" ? (
            <ChoiceTiles
              label={t("steps.branch.question")}
              value={branchId}
              options={branches.map((option) => ({ value: option.id, label: option.name }))}
              onChange={setBranchId}
            />
          ) : null}

          {step === "reward" ? (
            <Field
              name="rewardDescription"
              label={t("steps.reward.label")}
              placeholder={t("steps.reward.placeholder")}
              value={values.rewardDescription}
              maxLength={120}
              required
              onChange={(event) => {
                set({ rewardDescription: event.target.value });
              }}
              error={invalid ? t("steps.reward.error") : null}
            />
          ) : null}

          {step === "stamps" ? (
            <div className="grid gap-5">
              <ChoiceTiles
                label={t("steps.stamps.quick")}
                value={values.stampsRequired}
                options={QUICK_STAMPS.map((count) => ({
                  value: String(count),
                  label: t("steps.stamps.option", { count }),
                }))}
                onChange={(stampsRequired) => {
                  set({
                    stampsRequired,
                    milestones: values.milestones.filter(
                      (milestone) => milestone.stamp < Number(stampsRequired),
                    ),
                  });
                }}
                columns
              />
              <StampStepper
                value={values.stampsRequired}
                disabled={false}
                error={invalid ? t("steps.stamps.error") : null}
                onChange={(stampsRequired) => {
                  set({
                    stampsRequired,
                    // A partial reward on or after the last stamp no longer fits.
                    milestones: values.milestones.filter(
                      (milestone) => milestone.stamp < Number(stampsRequired),
                    ),
                  });
                }}
              />
              <WizardMilestones
                milestones={values.milestones}
                stampsRequired={stampsRequired}
                stamp={addStamp}
                onStampChange={setMilestoneStamp}
                rewardRef={milestoneRewardRef}
                onChange={(milestones) => {
                  set({ milestones });
                }}
              />
            </div>
          ) : null}

          {step === "style" ? (
            <div className="grid gap-6">
              <StylePicker
                design={values.design}
                logoStyle={logoStyle}
                version={colorsVersion}
                errors={{
                  backgroundColor: null,
                  foregroundColor: null,
                  labelColor: null,
                  gradient: null,
                }}
                onChange={(patch, fromSet) => {
                  setValues((current) => ({
                    ...current,
                    design: { ...current.design, ...patch },
                  }));
                  if (fromSet) setColorsVersion((version) => version + 1);
                }}
              />
              <StampIconPicker
                value={values.design.stampIcon}
                onChange={(stampIcon) => {
                  setValues((current) => ({
                    ...current,
                    design: { ...current.design, stampIcon },
                  }));
                }}
              />
            </div>
          ) : null}

          {step === "proximity" ? (
            locationConfirmed ? (
              <div className="grid gap-5">
                <ChoiceTiles
                  label={t("steps.proximity.question")}
                  value={values.proximity.enabled ? "on" : "off"}
                  options={[
                    { value: "on", label: t("steps.proximity.on") },
                    { value: "off", label: t("steps.proximity.off") },
                  ]}
                  onChange={(choice) => {
                    const enabled = choice === "on";
                    set({
                      proximity: {
                        enabled,
                        text:
                          enabled && values.proximity.text === ""
                            ? t("steps.proximity.suggested", { business: businessName }).slice(
                                0,
                                PROXIMITY_TEXT_MAX,
                              )
                            : values.proximity.text,
                      },
                    });
                  }}
                />
                {values.proximity.enabled ? (
                  <Field
                    name="proximityText"
                    label={t("steps.proximity.label")}
                    hint={t("steps.proximity.textHint", {
                      count: PROXIMITY_TEXT_MAX - values.proximity.text.length,
                    })}
                    value={values.proximity.text}
                    maxLength={PROXIMITY_TEXT_MAX}
                    onChange={(event) => {
                      set({ proximity: { ...values.proximity, text: event.target.value } });
                    }}
                    error={invalid ? t("steps.proximity.error") : null}
                  />
                ) : null}
              </div>
            ) : (
              <FormMessage tone="info">{t("steps.proximity.needsLocation")}</FormMessage>
            )
          ) : null}

          {step === "wait" ? (
            <WaitPicker
              value={values.minMinutesBetweenStamps}
              error={invalid ? t("steps.wait.error") : null}
              onChange={(minMinutesBetweenStamps) => {
                set({ minMinutesBetweenStamps });
              }}
            />
          ) : null}

          {step === "terms" ? (
            <TermsField
              value={values.terms}
              readOnly={false}
              error={invalid ? t("steps.terms.error") : null}
              onChange={(terms) => {
                set({ terms });
              }}
            />
          ) : null}

          {step === "name" ? (
            <Field
              name="name"
              label={t("steps.name.label")}
              value={values.name}
              maxLength={NAME_MAX}
              required
              onChange={(event) => {
                setNameTouched(true);
                set({ name: event.target.value });
              }}
              error={invalid ? t("steps.name.error") : null}
            />
          ) : null}

          {step === "summary" ? (
            <Summary
              rows={[
                ...(branches.length > 1
                  ? [{ step: "branch" as const, value: branch?.name ?? "" }]
                  : []),
                { step: "reward", value: values.rewardDescription.trim() },
                { step: "stamps", value: t("steps.stamps.option", { count: stampsRequired }) },
                {
                  step: "milestones",
                  target: "stamps",
                  value:
                    values.milestones.length === 0
                      ? t("summary.none")
                      : values.milestones
                          .map((milestone) =>
                            t("summary.milestone", {
                              stamp: milestone.stamp,
                              reward: milestone.reward,
                            }),
                          )
                          .join(" · "),
                },
                { step: "style", value: t("summary.style") },
                {
                  step: "proximity",
                  value: proximityOn
                    ? t("summary.proximityOn", { text: values.proximity.text.trim() })
                    : o("off"),
                },
                {
                  step: "wait",
                  value: waitText(Number(values.minMinutesBetweenStamps) || 0, o),
                },
                {
                  step: "terms",
                  value: values.terms.trim().split("\n")[0] || t("summary.noTerms"),
                },
                { step: "name", value: values.name.trim() },
              ]}
              onChange={(target) => {
                goTo(steps.indexOf(target));
              }}
            />
          ) : null}

          {step === "summary" && !canActivate ? (
            <FormMessage tone="info">{t("summary.activeTaken")}</FormMessage>
          ) : null}
          {invalid && step === "summary" ? (
            <FormMessage tone="error">{t("summary.invalid")}</FormMessage>
          ) : null}
          {formError ? <FormMessage tone="error">{formError}</FormMessage> : null}

          {index === 0 ? (
            <Link
              href={`${paths.newProgram}?editor=completo${branchId ? `&sucursal=${branchId}` : ""}`}
              className="justify-self-start text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              {t("fullEditor")}
            </Link>
          ) : null}
        </div>

        <aside
          aria-label={t("previewLabel")}
          className="origin-top max-lg:-mb-40 max-lg:scale-75 max-lg:justify-self-center lg:sticky lg:top-24"
        >
          <CardPreview
            data={{
              businessName,
              stampsRequired,
              rewardDescription: values.rewardDescription,
              milestones: values.milestones,
              design: values.design,
              logoUrl,
            }}
            onPickStamp={
              step === "stamps"
                ? (stamp) => {
                    setMilestoneStamp(stamp);
                    milestoneRewardRef.current?.focus();
                  }
                : undefined
            }
          />
        </aside>

        <footer className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-3 sm:px-6">
            {index > 0 ? (
              <Button
                type="button"
                variant="ghost"
                size="lg"
                disabled={pending}
                onClick={() => {
                  goTo(index - 1);
                }}
              >
                <ArrowLeft aria-hidden="true" />
                {t("back")}
              </Button>
            ) : null}
            <div className="ml-auto flex flex-1 flex-wrap justify-end gap-2 sm:flex-none">
              {step === "summary" ? (
                <>
                  <Button
                    type="button"
                    variant={canActivate ? "outline" : "default"}
                    size="lg"
                    disabled={pending}
                    onClick={() => void finish(false)}
                  >
                    {t("createDraft")}
                  </Button>
                  {canActivate ? (
                    <Button
                      type="button"
                      size="lg"
                      disabled={pending}
                      onClick={() => void finish(true)}
                    >
                      <Check aria-hidden="true" />
                      {pending ? t("creating") : t("createActive")}
                    </Button>
                  ) : null}
                </>
              ) : (
                <Button type="submit" size="lg" className="min-w-40">
                  {t("next")}
                  <ArrowRight aria-hidden="true" />
                </Button>
              )}
            </div>
          </div>
        </footer>
      </form>

      <Dialog open={confirmExit} onOpenChange={setConfirmExit}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("exitTitle")}</DialogTitle>
            <DialogDescription>{t("exitBody")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setConfirmExit(false);
              }}
            >
              {t("exitCancel")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                router.push(paths.programs);
              }}
            >
              {t("exitConfirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** The bar on top: one segment per step, the ones done in violet. */
function Progress({
  current,
  total,
  label,
}: {
  readonly current: number;
  readonly total: number;
  readonly label: string;
}) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={current}
      className="flex gap-1"
    >
      {Array.from({ length: total }, (_, position) => (
        <span
          key={position}
          className={cn(
            "h-1.5 flex-1 rounded-full transition-colors duration-300",
            position < current ? "bg-primary" : "bg-primary-soft",
          )}
        />
      ))}
    </div>
  );
}

/** Big tiles to pick one answer (a radio group): arrows move, Enter goes on. */
function ChoiceTiles({
  label,
  value,
  options,
  onChange,
  columns = false,
}: {
  readonly label: string;
  readonly value: string;
  readonly options: readonly { readonly value: string; readonly label: string }[];
  readonly onChange: (value: string) => void;
  readonly columns?: boolean;
}) {
  const name = useId();
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn("grid gap-2", columns && "grid-cols-2 sm:grid-cols-4")}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <label
            key={option.value}
            className={cn(
              "flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3 font-semibold transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
              selected
                ? "border-primary bg-primary-soft text-primary-soft-foreground"
                : "border-border bg-surface hover:bg-primary-soft/50",
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={selected}
              onChange={() => {
                onChange(option.value);
              }}
              className="sr-only"
            />
            {option.label}
            {selected ? (
              <Check aria-hidden="true" className="size-4 shrink-0 text-primary" />
            ) : null}
          </label>
        );
      })}
    </div>
  );
}

/** What was chosen, one row per question, each with a way back to it. */
function Summary({
  rows,
  onChange,
}: {
  readonly rows: readonly {
    readonly step: Exclude<Step, "summary"> | "milestones";
    /** The question to go back to; the row's own step when left out. */
    readonly target?: Step;
    readonly value: string;
  }[];
  readonly onChange: (step: Step) => void;
}) {
  const t = useTranslations("programs.wizard");
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
      {rows.map((row) => (
        <SummaryRow
          key={row.step}
          label={t(`summary.labels.${row.step}`)}
          action={
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={t("summary.changeLabel", { item: t(`summary.labels.${row.step}`) })}
              onClick={() => {
                onChange(row.target ?? (row.step === "milestones" ? "stamps" : row.step));
              }}
            >
              {t("summary.change")}
            </Button>
          }
        >
          {row.value}
        </SummaryRow>
      ))}
    </ul>
  );
}

function SummaryRow({
  label,
  action,
  children,
}: {
  readonly label: string;
  readonly action: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <div className="grid min-w-0 flex-1 gap-0.5">
        <span className="text-xs font-semibold text-muted-foreground uppercase">{label}</span>
        <span className="line-clamp-2 text-sm font-medium break-words">{children}</span>
      </div>
      {action}
    </li>
  );
}
