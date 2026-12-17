"use client";

import { Button } from "@fidelly/ui/components/button";
import { Label } from "@fidelly/ui/components/label";
import { NativeSelect, NativeSelectOption } from "@fidelly/ui/components/native-select";
import { Cake, Camera, CameraOff, Gift, Stamp, PartyPopper } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type SubmitEvent } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Field, FormMessage, formValue, useActionErrors } from "@/components/form";
import { startCamera } from "@/components/scanner/camera";
import {
  addStampAction,
  lookupCardAction,
  redeemBirthdayAction,
  redeemRewardAction,
  type CardView,
  type ScanAnswer,
} from "@/server/actions/cards";

const BRANCH_KEY = "fidelly.scanner.branch";
const BRANCH_EVENT = "fidelly:scanner-branch";

/** The branch chosen on this device, remembered between visits (a counter has one branch). */
function useRememberedBranch(): [string | null, (id: string) => void] {
  const stored = useSyncExternalStore(
    (notify) => {
      window.addEventListener("storage", notify);
      window.addEventListener(BRANCH_EVENT, notify);
      return () => {
        window.removeEventListener("storage", notify);
        window.removeEventListener(BRANCH_EVENT, notify);
      };
    },
    () => window.localStorage.getItem(BRANCH_KEY),
    () => null,
  );
  const remember = (id: string) => {
    window.localStorage.setItem(BRANCH_KEY, id);
    window.dispatchEvent(new Event(BRANCH_EVENT));
  };
  return [stored, remember];
}

type Refusal = Extract<ScanAnswer, { ok: false }>;

interface Current {
  readonly token: string;
  /** Idempotency key for the next operation: a double tap repeats it, a success renews it. */
  readonly key: string;
  readonly card: CardView | null;
  readonly refusal: Refusal | null;
  readonly done: "stamped" | "redeemed" | "birthday" | null;
}

function next(current: Current | null, token: string, answer: ScanAnswer, key: string): Current {
  return answer.ok
    ? { token, key, card: answer.card, refusal: null, done: null }
    : {
        token,
        key,
        card: current?.token === token ? current.card : null,
        refusal: answer,
        done: null,
      };
}

export function Scanner({
  branches,
}: {
  readonly branches: readonly { readonly id: string; readonly name: string }[];
}) {
  const t = useTranslations("scanner");
  const [remembered, remember] = useRememberedBranch();
  const branchId = branches.some((branch) => branch.id === remembered)
    ? (remembered ?? "")
    : (branches[0]?.id ?? "");
  const branchSelectId = useId();
  const [current, setCurrent] = useState<Current | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraFailed, setCameraFailed] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  const lookup = useAction(lookupCardAction, {
    onSuccess: ({ data, input }) => {
      setCurrent((previous) => next(previous, input.publicToken, data, crypto.randomUUID()));
    },
  });
  const stamp = useAction(addStampAction, {
    onSuccess: ({ data, input }) => {
      setCurrent((previous) => ({
        ...next(
          previous,
          input.publicToken,
          data,
          data.ok ? crypto.randomUUID() : input.idempotencyKey,
        ),
        done: data.ok ? "stamped" : null,
      }));
    },
  });
  const redeem = useAction(redeemRewardAction, {
    onSuccess: ({ data, input }) => {
      setCurrent((previous) => ({
        ...next(
          previous,
          input.publicToken,
          data,
          data.ok ? crypto.randomUUID() : input.idempotencyKey,
        ),
        done: data.ok ? "redeemed" : null,
      }));
    },
  });
  const birthday = useAction(redeemBirthdayAction, {
    onSuccess: ({ data, input }) => {
      setCurrent((previous) => ({
        ...next(
          previous,
          input.publicToken,
          data,
          data.ok ? crypto.randomUUID() : input.idempotencyKey,
        ),
        done: data.ok ? "birthday" : null,
      }));
    },
  });
  const format = useFormatter();
  const errors = [
    useActionErrors(lookup.result).formError,
    useActionErrors(stamp.result).formError,
    useActionErrors(redeem.result).formError,
    useActionErrors(birthday.result).formError,
  ].filter((message): message is string => message !== null);
  const pending = lookup.isPending || stamp.isPending || redeem.isPending || birthday.isPending;

  const find = (token: string) => {
    const publicToken = token.trim();
    if (publicToken === "" || branchId === "") return;
    lookup.execute({ branchId, publicToken });
  };
  // The camera calls back with whatever it reads; keep the latest `find` without restarting it.
  const findRef = useRef(find);
  useEffect(() => {
    findRef.current = find;
  });

  useEffect(() => {
    if (!cameraOn || videoRef.current === null) return;
    let stop: (() => void) | null = null;
    let cancelled = false;
    startCamera(videoRef.current, (code) => {
      if (cancelled) return;
      cancelled = true;
      stop?.();
      setCameraOn(false);
      findRef.current(code);
    })
      .then((stopCamera) => {
        if (cancelled) stopCamera();
        else stop = stopCamera;
      })
      .catch(() => {
        setCameraFailed(true);
        setCameraOn(false);
      });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [cameraOn]);

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    find(formValue(new FormData(event.currentTarget), "code"));
  };

  const operate = (run: typeof stamp.execute) => {
    if (current === null) return;
    run({ branchId, publicToken: current.token, idempotencyKey: current.key });
  };

  const card = current?.card ?? null;
  const name =
    card?.customerFirstName === "" || card === null ? t("anonymous") : card.customerFirstName;

  return (
    <div className="grid gap-6 md:max-w-xl">
      {branches.length > 1 ? (
        <div className="grid gap-1.5">
          <Label htmlFor={branchSelectId}>{t("branch")}</Label>
          <NativeSelect
            id={branchSelectId}
            className="w-full"
            value={branchId}
            onChange={(event) => {
              remember(event.target.value);
              setCurrent(null);
            }}
          >
            {branches.map((branch) => (
              <NativeSelectOption key={branch.id} value={branch.id}>
                {branch.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      ) : null}

      <section aria-labelledby="scanner-camera" className="grid gap-3">
        <h2 id="scanner-camera" className="sr-only">
          {t("cameraHeading")}
        </h2>
        <div
          className={
            cameraOn
              ? "overflow-hidden rounded-2xl border border-border bg-foreground/90"
              : "hidden"
          }
        >
          <video ref={videoRef} className="aspect-square w-full object-cover" muted playsInline />
        </div>
        <Button
          type="button"
          size="lg"
          className="h-14 text-base"
          variant={cameraOn ? "outline" : "default"}
          onClick={() => {
            setCameraFailed(false);
            setCameraOn((on) => !on);
          }}
        >
          {cameraOn ? <CameraOff aria-hidden="true" /> : <Camera aria-hidden="true" />}
          {cameraOn ? t("stopCamera") : t("startCamera")}
        </Button>
        {cameraOn ? <p className="text-sm text-muted-foreground">{t("cameraHint")}</p> : null}
        {cameraFailed ? <FormMessage tone="error">{t("cameraError")}</FormMessage> : null}
      </section>

      <form onSubmit={onSubmit} className="grid gap-3" aria-label={t("codeForm")}>
        <Field
          name="code"
          label={t("codeLabel")}
          hint={t("codeHint")}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          required
        />
        <Button type="submit" variant="outline" disabled={pending}>
          {t("lookup")}
        </Button>
      </form>

      {/* Everything the counter needs to hear after a scan (CLAUDE.md §7, aria-live). */}
      <div aria-live="polite" aria-atomic="true" className="grid gap-4">
        {errors.map((message) => (
          <FormMessage key={message} tone="error">
            {message}
          </FormMessage>
        ))}
        {current?.refusal ? (
          <FormMessage tone="error">
            {t(`refusals.${current.refusal.code}`, {
              minutes: Math.max(1, Math.ceil((current.refusal.retryAfterSeconds ?? 0) / 60)),
            })}
          </FormMessage>
        ) : null}
        {current?.done === "stamped" && card ? (
          <FormMessage tone="success">
            {t("stamped", { stamps: card.stamps, required: card.stampsRequired })}
          </FormMessage>
        ) : null}
        {current?.done === "stamped" && card?.milestoneReached ? (
          <p
            className="rounded-xl border-2 border-accent bg-accent px-4 py-3 text-lg font-bold text-accent-foreground"
            data-testid="milestone-reached"
          >
            <PartyPopper aria-hidden="true" className="mr-2 inline size-5 align-text-bottom" />
            {t("milestoneReached", { reward: card.milestoneReached.reward })}
          </p>
        ) : null}
        {current?.done === "redeemed" ? (
          <FormMessage tone="success">{t("redeemed")}</FormMessage>
        ) : null}
        {current?.done === "birthday" ? (
          <FormMessage tone="success">{t("birthdayRedeemed")}</FormMessage>
        ) : null}

        {card ? (
          <article
            aria-label={t("resultLabel")}
            className="grid gap-4 rounded-2xl border border-border bg-surface p-5"
          >
            <div className="grid gap-1">
              <p className="text-2xl font-extrabold">{name}</p>
              <p className="text-sm text-muted-foreground">{card.programName}</p>
            </div>
            <p className="text-lg">
              {t("progress", { stamps: card.stamps, required: card.stampsRequired })}
            </p>
            {card.status === "in_progress" && card.nextReward.stamp < card.stampsRequired ? (
              <p className="flex items-center gap-2 rounded-xl bg-accent-soft px-4 py-2 text-sm text-accent-soft-foreground">
                <Gift aria-hidden="true" className="size-4 shrink-0" />
                {t("nextMilestone", {
                  stamp: card.nextReward.stamp,
                  reward: card.nextReward.reward,
                })}
              </p>
            ) : null}
            {card.status === "reward_available" ? (
              <p className="rounded-xl bg-accent px-4 py-3 font-semibold text-accent-foreground">
                <Gift aria-hidden="true" className="mr-2 inline size-5 align-text-bottom" />
                {t("rewardReady", { reward: card.rewardDescription })}
              </p>
            ) : null}
            {card.birthdayBenefit ? (
              <div className="grid gap-3 rounded-xl bg-accent-soft p-4 text-foreground">
                <p className="font-semibold">
                  <Cake aria-hidden="true" className="mr-2 inline size-5 align-text-bottom" />
                  {t("birthdayReady", { benefit: card.birthdayBenefit.text })}
                </p>
                <p className="text-sm text-muted-foreground">
                  {t("birthdayUntil", {
                    date: format.dateTime(new Date(card.birthdayBenefit.expiresAt), {
                      dateStyle: "medium",
                    }),
                  })}
                </p>
                <ConfirmDialog
                  trigger={t("birthdayRedeem")}
                  triggerVariant="outline"
                  triggerClassName="h-12 text-base"
                  title={t("birthdayTitle", { name })}
                  description={card.birthdayBenefit.text}
                  confirmLabel={t("redeemConfirm")}
                  pending={pending}
                  onConfirm={() => {
                    operate(birthday.execute);
                  }}
                />
              </div>
            ) : null}
            {card.status === "reward_available" ? (
              <ConfirmDialog
                trigger={t("redeem")}
                triggerVariant="default"
                triggerClassName="h-14 text-base"
                title={t("redeemTitle", { name })}
                description={t("redeemBody", { reward: card.rewardDescription })}
                confirmLabel={t("redeemConfirm")}
                pending={pending}
                onConfirm={() => {
                  operate(redeem.execute);
                }}
              />
            ) : (
              <Button
                type="button"
                size="lg"
                className="h-14 text-base"
                disabled={pending || card.status === "voided"}
                onClick={() => {
                  operate(stamp.execute);
                }}
              >
                <Stamp aria-hidden="true" />
                {t("addStamp")}
              </Button>
            )}
          </article>
        ) : null}
      </div>
    </div>
  );
}
