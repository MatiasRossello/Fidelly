"use client";

import { MILESTONE_REWARD_MAX, MILESTONES_MAX, type Milestone } from "@fidelly/domain";
import { Button } from "@fidelly/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@fidelly/ui/components/dialog";
import { Label } from "@fidelly/ui/components/label";
import { NativeSelect, NativeSelectOption } from "@fidelly/ui/components/native-select";
import { Gift, Pencil, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState, type SubmitEvent } from "react";
import { Field } from "@/components/form";
import { withMilestone, withoutMilestone } from "./editor-values";

/** The stamp being edited; `fixed` when it was picked on the preview (no stamp selector). */
export interface MilestoneTarget {
  readonly stamp: number;
  readonly fixed: boolean;
}

const REWARD_MIN = 2;

/** First stamp without a partial reward, before the final one; null when there is none. */
function firstFreeStamp(milestones: readonly Milestone[], stampsRequired: number) {
  const taken = new Set(milestones.map((milestone) => milestone.stamp));
  for (let stamp = 1; stamp < stampsRequired; stamp += 1) if (!taken.has(stamp)) return stamp;
  return null;
}

/**
 * Partial rewards of the program (ADR 0011), as a list that works without the preview: each one
 * can be edited or removed, and new ones added up to the maximum.
 */
export function MilestoneList({
  milestones,
  stampsRequired,
  readOnly,
  error,
  onEdit,
  onChange,
}: {
  readonly milestones: readonly Milestone[];
  readonly stampsRequired: number;
  readonly readOnly: boolean;
  readonly error: string | null;
  readonly onEdit: (target: MilestoneTarget) => void;
  readonly onChange: (milestones: Milestone[]) => void;
}) {
  const t = useTranslations("programs.editor");
  const titleId = useId();
  const free = firstFreeStamp(milestones, stampsRequired);
  const full = milestones.length >= MILESTONES_MAX;
  return (
    <div className="grid gap-3" role="group" aria-labelledby={titleId}>
      <div className="grid gap-0.5">
        <span id={titleId} className="text-sm font-medium">
          {t("milestonesTitle")}
        </span>
        <span className="text-sm text-muted-foreground">
          {t("milestonesHint", { max: MILESTONES_MAX })}
        </span>
      </div>
      {milestones.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-3 text-sm text-muted-foreground">
          {t("milestonesEmpty")}
        </p>
      ) : (
        <ul className="grid gap-2">
          {milestones.map((milestone) => (
            <li
              key={milestone.stamp}
              className="flex items-center gap-3 rounded-xl border border-accent bg-accent-soft px-3 py-2 text-accent-soft-foreground"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
                <Gift aria-hidden="true" className="size-4" />
              </span>
              <span className="grid min-w-0 flex-1">
                <span className="text-xs font-semibold uppercase">
                  {t("milestoneItem", { stamp: milestone.stamp })}
                </span>
                <span className="truncate text-sm">{milestone.reward}</span>
              </span>
              {readOnly ? null : (
                <>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t("editMilestone", { stamp: milestone.stamp })}
                    onClick={() => {
                      onEdit({ stamp: milestone.stamp, fixed: false });
                    }}
                  >
                    <Pencil aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t("removeMilestone", { stamp: milestone.stamp })}
                    onClick={() => {
                      onChange(withoutMilestone(milestones, milestone.stamp));
                    }}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {error ? <p className="text-sm font-medium text-destructive">{error}</p> : null}
      {readOnly ? null : (
        <div className="grid gap-1">
          <Button
            type="button"
            variant="outline"
            className="w-fit"
            disabled={full || free === null}
            onClick={() => {
              if (free !== null) onEdit({ stamp: free, fixed: false });
            }}
          >
            <Plus aria-hidden="true" />
            {t("addMilestone")}
          </Button>
          {full ? (
            <p className="text-sm text-muted-foreground">
              {t("milestonesFull", { max: MILESTONES_MAX })}
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}

/** Dialog to set, change or remove the partial reward of one stamp. */
export function MilestoneDialog({
  target,
  milestones,
  stampsRequired,
  onClose,
  onChange,
}: {
  readonly target: MilestoneTarget | null;
  readonly milestones: readonly Milestone[];
  readonly stampsRequired: number;
  readonly onClose: () => void;
  readonly onChange: (milestones: Milestone[]) => void;
}) {
  const t = useTranslations("programs.editor.milestoneDialog");
  const tc = useTranslations("common");
  return (
    <Dialog
      open={target !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent closeLabel={tc("close")}>
        {target ? (
          <MilestoneForm
            // A fresh form for each stamp picked.
            key={`${String(target.stamp)}-${String(target.fixed)}`}
            target={target}
            milestones={milestones}
            stampsRequired={stampsRequired}
            onClose={onClose}
            onChange={onChange}
          />
        ) : (
          // While it closes, the dialog keeps a title for screen readers.
          <DialogTitle className="sr-only">{t("closedTitle")}</DialogTitle>
        )}
      </DialogContent>
    </Dialog>
  );
}

function MilestoneForm({
  target,
  milestones,
  stampsRequired,
  onClose,
  onChange,
}: {
  readonly target: MilestoneTarget;
  readonly milestones: readonly Milestone[];
  readonly stampsRequired: number;
  readonly onClose: () => void;
  readonly onChange: (milestones: Milestone[]) => void;
}) {
  const t = useTranslations("programs.editor.milestoneDialog");
  const selectId = useId();
  const existing = milestones.find((milestone) => milestone.stamp === target.stamp);
  const [stamp, setStamp] = useState(target.stamp);
  const [reward, setReward] = useState(existing?.reward ?? "");
  const [invalid, setInvalid] = useState(false);
  const current = milestones.find((milestone) => milestone.stamp === stamp);
  const full = milestones.length >= MILESTONES_MAX && current === undefined;
  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={(event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        const text = reward.trim();
        if (text.length < REWARD_MIN || text.length > MILESTONE_REWARD_MAX || full) {
          setInvalid(true);
          return;
        }
        // Moving a reward to another stamp drops it from the one it was on.
        const base =
          existing && stamp !== target.stamp
            ? withoutMilestone(milestones, target.stamp)
            : milestones;
        onChange(withMilestone(base, { stamp, reward: text }));
      }}
    >
      <DialogHeader>
        <DialogTitle>{t("title", { stamp })}</DialogTitle>
        <DialogDescription>{t("description")}</DialogDescription>
      </DialogHeader>
      {target.fixed ? null : (
        <div className="grid gap-1.5">
          <Label htmlFor={selectId}>{t("stamp")}</Label>
          <NativeSelect
            id={selectId}
            value={String(stamp)}
            onChange={(event) => {
              setStamp(Number(event.target.value));
            }}
            className="w-full [&_select]:h-11 [&_select]:text-base"
          >
            {Array.from({ length: Math.max(stampsRequired - 1, 0) }, (_, index) => {
              const option = index + 1;
              const taken = option !== target.stamp && milestones.some((m) => m.stamp === option);
              return (
                <NativeSelectOption key={option} value={String(option)} disabled={taken}>
                  {taken ? t("stampTaken", { stamp: option }) : t("stampOption", { stamp: option })}
                </NativeSelectOption>
              );
            })}
          </NativeSelect>
        </div>
      )}
      <Field
        name="milestoneReward"
        label={t("reward")}
        hint={t("rewardHint")}
        value={reward}
        maxLength={MILESTONE_REWARD_MAX}
        autoFocus
        onChange={(event) => {
          setReward(event.target.value);
          setInvalid(false);
        }}
        error={invalid ? (full ? t("full", { max: MILESTONES_MAX }) : t("error")) : null}
      />
      <DialogFooter>
        {existing ? (
          <Button
            type="button"
            variant="ghost"
            className="sm:mr-auto"
            onClick={() => {
              onChange(withoutMilestone(milestones, target.stamp));
            }}
          >
            <Trash2 aria-hidden="true" />
            {t("remove")}
          </Button>
        ) : null}
        <Button type="button" variant="outline" onClick={onClose}>
          {t("cancel")}
        </Button>
        <Button type="submit">{t("save")}</Button>
      </DialogFooter>
    </form>
  );
}
