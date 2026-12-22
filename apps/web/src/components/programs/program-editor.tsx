"use client";

import { programDetailsSchema, PROXIMITY_TEXT_MAX, type LogoStyle } from "@fidelly/domain";
import { Button } from "@fidelly/ui/components/button";
import { Label } from "@fidelly/ui/components/label";
import { Switch } from "@fidelly/ui/components/switch";
import {
  FileText,
  IdCard,
  Image as ImageIcon,
  MapPin,
  QrCode,
  SlidersHorizontal,
  Timer,
} from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Choice } from "@/components/choice";
import { useEffect, useId, useRef, useState, type ReactNode, type SubmitEvent } from "react";
import { Field, FormMessage, useActionErrors, useFocusFirstInvalid } from "@/components/form";
import { useRouter } from "@/i18n/navigation";
import { hasIssueUnder, issuesByPath } from "@/lib/issues";
import { programPath } from "@/lib/paths";
import { createProgramAction, updateProgramAction } from "@/server/actions/programs";
import { CardPreview } from "./card-preview";
import { toInput, type BranchOption, type EditorValues } from "./editor-values";
import { MilestoneDialog, MilestoneList, type MilestoneTarget } from "./milestones";
import { OptionsList } from "./options-list";
import { CoverEditor, PassLogoEditor, type ProgramImagesInput } from "./program-images";
import { programViewOf, showProgramView, type ProgramView } from "./program-views";
import { StampIconPicker } from "./stamp-icon-picker";
import { StampStepper } from "./stamp-stepper";
import { WaitPicker } from "./wait-picker";
import { FixedActionBar } from "@/components/panel/fixed-action-bar";
import { StylePicker } from "./style-picker";
import { TermsField } from "./terms-field";
import { panelId, tabId, ViewTabs, type ViewTab } from "./view-tabs";

const FORM_ID = "program-form";
/** Fields that live in the "Opciones" tab; any other error belongs to "Tarjeta". */
const OPTION_FIELDS = ["proximity", "minMinutesBetweenStamps", "terms"];
/** The "Opciones" row each of those fields lives in. */
const OPTION_ROWS: Record<string, string> = {
  proximity: "proximity",
  minMinutesBetweenStamps: "rules",
  terms: "terms",
};

/** "Sin espera", "10 min", "1 h", "1 día": the wait between stamps in short. */
function waitSummary(
  minutes: number,
  o: (key: "noWait" | "minutes" | "hours" | "oneDay", values?: { count: number }) => string,
): string {
  if (minutes === 0) return o("noWait");
  if (minutes === 1440) return o("oneDay");
  if (minutes % 60 === 0) return o("hours", { count: minutes / 60 });
  return o("minutes", { count: minutes });
}

function optionWithIssue(issues: ReadonlyMap<string, string>): string | null {
  const key = [...issues.keys()].find((path) => OPTION_FIELDS.some((f) => path.startsWith(f)));
  const field = OPTION_FIELDS.find((f) => key?.startsWith(f));
  return field ? (OPTION_ROWS[field] ?? null) : null;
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
  readonly description: string;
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
          aria-describedby={`${id}-description`}
        />
        <Label htmlFor={id}>{label}</Label>
      </div>
      <p id={`${id}-description`} className="text-sm text-muted-foreground">
        {description}
      </p>
    </div>
  );
}

/**
 * A tab's panel. Hidden panels stay mounted, so what was typed in one is kept in the others.
 */
function Panel({
  view,
  current,
  className,
  children,
}: {
  readonly view: ProgramView;
  readonly current: ProgramView;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <div
      role="tabpanel"
      id={panelId(view)}
      aria-labelledby={tabId(view)}
      hidden={view !== current}
      className={className}
    >
      {children}
    </div>
  );
}

/**
 * Program editor (CLAUDE.md §2.2 and §7.4), in tabs: "Tarjeta" (the pass in an iPhone, edited by
 * tapping it: logo, reward and partial rewards on the stamps, ADR 0011; the rest in short rows
 * beside it), "Compartir" (the sign-up QR) and "Opciones" (rarely changed settings, one sheet
 * each). A bar to save shows only when something changed.
 */
export function ProgramEditor({
  programId,
  branches,
  initialBranchId,
  initial,
  businessName,
  logoUrl,
  readOnly,
  share,
  images,
  logoStyle = null,
}: {
  readonly programId: string | null;
  readonly branches: readonly BranchOption[];
  readonly initialBranchId: string;
  readonly initial: EditorValues;
  readonly businessName: string;
  /** What the pass shows: the program's logo or else the business one. */
  readonly logoUrl: string | null;
  readonly readOnly: boolean;
  /** The "Compartir" tab; left out for a program not created yet or archived. */
  readonly share?: ReactNode;
  /** The program's own images; left out for a program not created yet or archived. */
  readonly images?: ProgramImagesInput;
  /** The "Del logo" colours (ADR 0014); null when there is no logo to read. */
  readonly logoStyle?: LogoStyle | null;
}) {
  const t = useTranslations("programs.editor");
  const o = useTranslations("programs.editor.options");
  const [openOption, setOpenOption] = useState<string | null>(null);
  const router = useRouter();
  const branchSelectId = useId();
  const requested = programViewOf(useSearchParams().get("vista"));
  const [values, setValues] = useState(initial);
  const [baseline, setBaseline] = useState(initial);
  const [branchId, setBranchId] = useState(initialBranchId);
  const [issues, setIssues] = useState(new Map<string, string>());
  const [milestoneTarget, setMilestoneTarget] = useState<MilestoneTarget | null>(null);
  const [colorsVersion, setColorsVersion] = useState(0);
  const submitted = useRef(initial);
  const formRef = useFocusFirstInvalid(issues);
  const create = useAction(createProgramAction, {
    onSuccess: ({ data }) => {
      router.push(`${programPath(data.id)}?creado=1`);
    },
  });
  const update = useAction(updateProgramAction, {
    onSuccess: () => {
      setBaseline(submitted.current);
      router.refresh();
    },
  });
  const active = programId ? update : create;
  const { formError } = useActionErrors(active.result);
  const isNew = programId === null;
  const dirty = JSON.stringify(values) !== JSON.stringify(baseline);

  const tabs: ViewTab[] = [
    { id: "tarjeta", label: t("tabs.card"), icon: IdCard },
    ...(share ? [{ id: "compartir" as const, label: t("tabs.share"), icon: QrCode }] : []),
    { id: "opciones", label: t("tabs.options"), icon: SlidersHorizontal },
  ];
  const view = tabs.some((tab) => tab.id === requested) ? requested : "tarjeta";

  // Leaving the page with changes not saved asks first (reload, closing the tab).
  useEffect(() => {
    if (!dirty || isNew) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
    };
  }, [dirty, isNew]);

  const branch = branches.find((option) => option.id === branchId);
  const locationConfirmed = branch?.locationConfirmed ?? false;
  const error = (path: string, key: string) =>
    hasIssueUnder(issues, path) ? t(`errors.${key}`) : null;
  const set = (patch: Partial<EditorValues>) => {
    setValues((current) => ({ ...current, ...patch }));
  };
  const rewardError = error("rewardDescription", "reward");
  const stamps = Number(values.stampsRequired);
  const stampsRequired = Number.isInteger(stamps) ? stamps : 0;

  return (
    <div className="grid gap-6">
      <ViewTabs label={t("tabs.label")} tabs={tabs} value={view} onChange={showProgramView} />

      <form
        id={FORM_ID}
        ref={formRef}
        noValidate
        className="contents"
        onSubmit={(event: SubmitEvent<HTMLFormElement>) => {
          event.preventDefault();
          const input = toInput(values);
          const parsed = programDetailsSchema.safeParse(input);
          const found = parsed.success ? new Map<string, string>() : issuesByPath(parsed.error);
          setIssues(found);
          if (!parsed.success) {
            // Show the tab with the first mistake, so it can be focused and fixed.
            const onCard = [...found.keys()].some(
              (key) => !OPTION_FIELDS.some((field) => key.startsWith(field)),
            );
            showProgramView(onCard ? "tarjeta" : "opciones");
            if (!onCard) setOpenOption(optionWithIssue(found));
            return;
          }
          submitted.current = values;
          if (programId) update.execute({ programId, details: input });
          else create.execute({ branchId, details: input });
        }}
      >
        <Panel
          view="tarjeta"
          current={view}
          className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[auto_minmax(0,1fr)] lg:gap-12"
        >
          <aside aria-labelledby="preview-title" className="grid gap-3 lg:sticky lg:top-6">
            <h2 id="preview-title" className="sr-only">
              {t("previewTitle")}
            </h2>
            <CardPreview
              data={{
                businessName,
                stampsRequired,
                rewardDescription: values.rewardDescription,
                milestones: values.milestones,
                design: values.design,
                logoUrl,
              }}
              logo={
                images ? (
                  <PassLogoEditor
                    images={images}
                    logoUrl={logoUrl}
                    alt={t("logoAlt", { name: businessName })}
                  />
                ) : undefined
              }
              reward={
                readOnly
                  ? undefined
                  : {
                      placeholder: t("rewardPlaceholder"),
                      invalid: rewardError !== null,
                      describedBy: undefined,
                      onChange: (rewardDescription) => {
                        set({ rewardDescription });
                      },
                    }
              }
              onPickStamp={
                readOnly
                  ? undefined
                  : (stamp) => {
                      setMilestoneTarget({ stamp, fixed: true });
                    }
              }
            />
            {readOnly ? null : (
              <p className="text-center text-sm text-muted-foreground">{t("previewHint")}</p>
            )}
          </aside>

          <fieldset
            disabled={readOnly}
            className="grid min-w-0 content-start gap-6 [&_input]:scroll-mb-44 [&_textarea]:scroll-mb-44"
          >
            {isNew ? (
              <div className="grid gap-1.5">
                <Label htmlFor={branchSelectId}>{t("branch")}</Label>
                <Choice
                  id={branchSelectId}
                  value={branchId}
                  onValueChange={setBranchId}
                  options={branches.map((option) => ({ value: option.id, label: option.name }))}
                />
              </div>
            ) : null}
            <Field
              name="name"
              label={t("name")}
              hint={t("nameHint")}
              placeholder={t("namePlaceholder")}
              value={values.name}
              maxLength={60}
              required
              onChange={(event) => {
                set({ name: event.target.value });
              }}
              error={error("name", "name")}
            />
            <Field
              name="rewardDescription"
              label={t("reward")}
              hint={t("rewardHint")}
              placeholder={t("rewardPlaceholder")}
              value={values.rewardDescription}
              maxLength={120}
              required
              onChange={(event) => {
                set({ rewardDescription: event.target.value });
              }}
              error={rewardError}
            />
            <StampStepper
              value={values.stampsRequired}
              disabled={readOnly}
              error={error("stampsRequired", "stamps")}
              onChange={(stampsRequired) => {
                set({ stampsRequired });
              }}
            />
            {!readOnly || values.milestones.length > 0 ? (
              <MilestoneList
                milestones={values.milestones}
                stampsRequired={Number(values.stampsRequired) || 0}
                readOnly={readOnly}
                error={error("milestones", "milestones")}
                onEdit={setMilestoneTarget}
                onChange={(milestones) => {
                  set({ milestones });
                }}
              />
            ) : null}
            <StylePicker
              design={values.design}
              logoStyle={logoStyle}
              version={colorsVersion}
              errors={{
                backgroundColor: error("design.backgroundColor", "color"),
                foregroundColor: error("design.foregroundColor", "color"),
                labelColor: error("design.labelColor", "color"),
                gradient: error("design.gradient", "color"),
              }}
              onChange={(patch, fromSet) => {
                setValues((current) => ({ ...current, design: { ...current.design, ...patch } }));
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
          </fieldset>
        </Panel>

        <Panel view="opciones" current={view}>
          <OptionsList
            readOnly={readOnly}
            open={openOption}
            onOpenChange={setOpenOption}
            items={[
              {
                id: "proximity",
                icon: MapPin,
                title: o("proximity"),
                summary:
                  values.proximity.enabled && locationConfirmed
                    ? `${o("on")} · ${values.proximity.text}`
                    : o("off"),
                error: error("proximity", "proximityText"),
                content: (
                  <>
                    <Toggle
                      label={t("proximityEnabled")}
                      checked={values.proximity.enabled && locationConfirmed}
                      disabled={!locationConfirmed}
                      description={
                        locationConfirmed ? t("proximityHint") : t("proximityNeedsLocation")
                      }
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
                  </>
                ),
              },
              {
                id: "rules",
                icon: Timer,
                title: o("rules"),
                summary: waitSummary(Number(values.minMinutesBetweenStamps) || 0, o),
                error: error("minMinutesBetweenStamps", "minMinutes"),
                content: (
                  <WaitPicker
                    value={values.minMinutesBetweenStamps}
                    error={error("minMinutesBetweenStamps", "minMinutes")}
                    onChange={(next) => {
                      set({ minMinutesBetweenStamps: next });
                    }}
                  />
                ),
              },
              {
                id: "terms",
                icon: FileText,
                title: o("terms"),
                summary: values.terms.trim().split("\n")[0] || t("termsEmpty"),
                error: error("terms", "terms"),
                content: (
                  <TermsField
                    value={values.terms}
                    readOnly={readOnly}
                    error={error("terms", "terms")}
                    onChange={(terms) => {
                      set({ terms });
                    }}
                  />
                ),
              },
              ...(images
                ? [
                    {
                      id: "cover",
                      icon: ImageIcon,
                      title: o("cover"),
                      summary: images.coverUrl ? o("coverSome") : o("coverNone"),
                      error: null,
                      content: <CoverEditor images={images} />,
                    },
                  ]
                : []),
            ]}
          />
        </Panel>
      </form>

      {share ? (
        <Panel view="compartir" current={view}>
          {share}
        </Panel>
      ) : null}

      <SaveBar
        isNew={isNew}
        readOnly={readOnly}
        dirty={dirty}
        pending={active.isPending}
        saved={update.hasSucceeded && !dirty}
        error={formError}
        onDiscard={() => {
          setValues(baseline);
          setIssues(new Map());
          setColorsVersion((version) => version + 1);
        }}
      />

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

/**
 * Sticks to the bottom of the screen (over the phone's tab bar): "Crear programa" for a new
 * one; for one that exists, only while there are changes, with "Descartar" next to it.
 */
function SaveBar({
  isNew,
  readOnly,
  dirty,
  pending,
  saved,
  error,
  onDiscard,
}: {
  readonly isNew: boolean;
  readonly readOnly: boolean;
  readonly dirty: boolean;
  readonly pending: boolean;
  readonly saved: boolean;
  readonly error: string | null;
  readonly onDiscard: () => void;
}) {
  const t = useTranslations("programs.editor");
  const show = isNew || dirty;
  if (readOnly || !(show || saved || error)) return null;
  return (
    <FixedActionBar>
      {error ? (
        <div className="w-full sm:max-w-xl">
          <FormMessage tone="error">{error}</FormMessage>
        </div>
      ) : null}
      {saved ? (
        <div>
          <FormMessage tone="success">{t("saved")}</FormMessage>
        </div>
      ) : null}
      {show ? (
        <div className="flex w-full items-center gap-2 sm:w-auto sm:min-w-96 rounded-2xl border border-border bg-surface-elevated p-2 shadow-raised animate-in fade-in slide-in-from-bottom-2 duration-200 motion-reduce:animate-none">
          {isNew ? null : (
            <>
              <span className="hidden flex-1 pl-2 text-sm font-medium text-muted-foreground sm:block">
                {t("unsaved")}
              </span>
              <Button
                type="button"
                variant="ghost"
                className="flex-1 sm:flex-none"
                disabled={pending}
                onClick={onDiscard}
              >
                {t("discard")}
              </Button>
            </>
          )}
          <Button
            type="submit"
            form={FORM_ID}
            size="lg"
            className={isNew ? "w-full" : "flex-1 sm:flex-none"}
            disabled={pending}
          >
            {isNew ? t("create") : t("save")}
          </Button>
        </div>
      ) : null}
    </FixedActionBar>
  );
}
