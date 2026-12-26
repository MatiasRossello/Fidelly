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
import { Gift, Pencil, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Choice } from "@/components/choice";
import { useId, useState, type SubmitEvent } from "react";
import { Field } from "@/components/form";
import { withMilestone, withoutMilestone } from "./editor-values";

/** The stamp being edited; `fixed` when it was picked on the preview (no stamp selector). */
export interface MilestoneTarget {
  readonly stamp: number;
  readonly fixed: boolean;
}

const REWARD_MIN = 2;

/**
 * The stamp to suggest for a new partial reward: the middle of the card (stamp 5 of 10), or the
 * free stamp closest to it; null when every stamp before the last one has a reward.
 */
export function suggestedStamp(
  milestones: readonly Milestone[],
  stampsRequired: number,
): number | null {
  const taken = new Set(milestones.map((milestone) => milestone.stamp));
  const free = Array.from(
    { length: Math.max(stampsRequired - 1, 0) },
    (_, index) => index + 1,
  ).filter((stamp) => !taken.has(stamp));
  const middle = Math.floor(stampsRequired / 2);
  const [closest] = free.sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle) || a - b);
  return closest ?? null;
}

/**
 * Partial rewards of the program (ADR 0011): added with the button here or by tapping a box
 * of the preview; the list shows the ones set, to change or remove each.
 */
export function MilestoneList({
  milestones,
  stampsRequired,
  readOnly,
  error,
  onEdit,
  onChange,
  bare = false,
}: {
  readonly milestones: readonly Milestone[];
  readonly stampsRequired: number;
  /** Without its own title and hint, where the page already asks the question (the wizard). */
  readonly bare?: boolean;
  readonly readOnly: boolean;
  readonly error: string | null;
  readonly onEdit: (target: MilestoneTarget) => void;
  readonly onChange: (milestones: Milestone[]) => void;
}) {
  const t = useTranslations("programs.editor");
  const titleId = useId();
  const free = suggestedStamp(milestones, stampsRequired);
  const full = milestones.length >= MILESTONES_MAX;
  return (
    <div className="grid gap-3" role="group" aria-labelledby={titleId}>
      <div
        className={`flex flex-wrap items-start gap-x-4 gap-y-2 ${bare ? "" : "justify-between"}`}
      >
        <div className="grid gap-0.5">
          <span id={titleId} className={bare ? "sr-only" : "text-sm font-medium"}>
            {t("milestonesTitle")}
          </span>
          {bare ? null : (
            <span className="text-sm text-pretty text-muted-foreground">{t("milestonesHint")}</span>
          )}
        </div>
        {readOnly ? null : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={free === null || full}
            onClick={() => {
              if (free !== null) onEdit({ stamp: free, fixed: false });
            }}
          >
            <Plus aria-hidden="true" />
            {t("addMilestone")}
          </Button>
        )}
      </div>
      {full && !readOnly ? (
        <p className="text-sm text-muted-foreground">
          {t("milestonesFull", { max: MILESTONES_MAX })}
        </p>
      ) : null}
      {milestones.length === 0 ? null : (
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
          <Choice
            id={selectId}
            value={String(stamp)}
            onValueChange={(next) => {
              setStamp(Number(next));
            }}
            options={Array.from({ length: Math.max(stampsRequired - 1, 0) }, (_, index) => {
              const option = index + 1;
              const taken = option !== target.stamp && milestones.some((m) => m.stamp === option);
              return {
                value: String(option),
                label: taken
                  ? t("stampTaken", { stamp: option })
                  : t("stampOption", { stamp: option }),
                disabled: taken,
              };
            })}
          />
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
