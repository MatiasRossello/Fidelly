"use client";

import { MILESTONE_REWARD_MAX, MILESTONES_MAX, type Milestone } from "@fidelly/domain";
import { Button } from "@fidelly/ui/components/button";
import { Input } from "@fidelly/ui/components/input";
import { Label } from "@fidelly/ui/components/label";
import { Gift, Pencil, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState, type RefObject } from "react";
import { Choice } from "@/components/choice";
import { withMilestone, withoutMilestone } from "./editor-values";

const REWARD_MIN = 2;

/**
 * Partial rewards set right on the page (no dialog): the ones added, each to change or remove,
 * and a row to add one, with the stamp and what it gives. Tapping a box of the preview picks
 * its stamp here.
 */
export function WizardMilestones({
  milestones,
  stampsRequired,
  stamp,
  onStampChange,
  rewardRef,
  onChange,
}: {
  readonly milestones: readonly Milestone[];
  readonly stampsRequired: number;
  /** The stamp the add row is on; null when every stamp before the last has a reward. */
  readonly stamp: number | null;
  /** null goes back to the suggested stamp (after adding one). */
  readonly onStampChange: (stamp: number | null) => void;
  readonly rewardRef: RefObject<HTMLInputElement | null>;
  readonly onChange: (milestones: Milestone[]) => void;
}) {
  const t = useTranslations("programs.wizard.milestones");
  const titleId = useId();
  const stampId = useId();
  const rewardId = useId();
  const errorId = useId();
  const [reward, setReward] = useState("");
  const [invalid, setInvalid] = useState(false);
  const editing = milestones.find((milestone) => milestone.stamp === stamp);
  const full = milestones.length >= MILESTONES_MAX && editing === undefined;

  const add = () => {
    const text = reward.trim();
    if (stamp === null || text.length < REWARD_MIN || text.length > MILESTONE_REWARD_MAX) {
      setInvalid(true);
      rewardRef.current?.focus();
      return;
    }
    onChange(withMilestone(milestones, { stamp, reward: text }));
    onStampChange(null);
    setReward("");
    setInvalid(false);
  };

  return (
    <section
      aria-labelledby={titleId}
      className="grid gap-4 rounded-2xl border border-border bg-surface p-4 sm:p-5"
    >
      <div className="grid gap-1">
        <h3 id={titleId} className="flex items-center gap-2 font-semibold">
          <Gift aria-hidden="true" className="size-4 text-primary" />
          {t("title")}
        </h3>
        <p className="text-sm text-pretty text-muted-foreground">{t("hint")}</p>
      </div>

      {milestones.length > 0 ? (
        <ul className="grid gap-2">
          {milestones.map((milestone) => (
            <li
              key={milestone.stamp}
              className="flex items-center gap-3 rounded-xl border border-accent bg-accent-soft px-3 py-2 text-accent-soft-foreground"
            >
              <span className="grid min-w-0 flex-1">
                <span className="text-xs font-semibold uppercase">
                  {t("item", { stamp: milestone.stamp })}
                </span>
                <span className="truncate text-sm">{milestone.reward}</span>
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("edit", { stamp: milestone.stamp })}
                onClick={() => {
                  onStampChange(milestone.stamp);
                  setReward(milestone.reward);
                  setInvalid(false);
                  rewardRef.current?.focus();
                }}
              >
                <Pencil aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("remove", { stamp: milestone.stamp })}
                onClick={() => {
                  onChange(withoutMilestone(milestones, milestone.stamp));
                }}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}

      {full || stamp === null ? (
        <p className="text-sm text-muted-foreground">{t("full", { max: MILESTONES_MAX })}</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-[12rem_minmax(0,1fr)_auto] sm:items-end">
          <div className="grid gap-1.5">
            <Label htmlFor={stampId}>{t("stamp")}</Label>
            <Choice
              id={stampId}
              value={String(stamp)}
              onValueChange={(next) => {
                const picked = Number(next);
                onStampChange(picked);
                setReward(milestones.find((m) => m.stamp === picked)?.reward ?? "");
              }}
              options={Array.from({ length: Math.max(stampsRequired - 1, 0) }, (_, index) => {
                const option = index + 1;
                const taken = milestones.some((milestone) => milestone.stamp === option);
                return {
                  value: String(option),
                  label: taken
                    ? t("stampTaken", { stamp: option })
                    : t("stampOption", { stamp: option }),
                };
              })}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={rewardId}>{t("reward")}</Label>
            <Input
              ref={rewardRef}
              id={rewardId}
              value={reward}
              maxLength={MILESTONE_REWARD_MAX}
              placeholder={t("placeholder")}
              aria-invalid={invalid || undefined}
              aria-describedby={invalid ? errorId : undefined}
              onChange={(event) => {
                setReward(event.target.value);
                setInvalid(false);
              }}
              onKeyDown={(event) => {
                // Enter adds the reward here instead of moving to the next question.
                if (event.key === "Enter") {
                  event.preventDefault();
                  add();
                }
              }}
            />
          </div>
          <Button type="button" variant="outline" onClick={add}>
            <Plus aria-hidden="true" />
            {editing ? t("save") : t("add")}
          </Button>
          {invalid ? (
            <p id={errorId} className="text-sm font-medium text-destructive sm:col-span-3">
              {t("error")}
            </p>
          ) : null}
        </div>
      )}
    </section>
  );
}
