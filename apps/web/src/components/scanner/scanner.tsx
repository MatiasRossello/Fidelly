"use client";

import { stampRows } from "@fidelly/domain";
import { Button } from "@fidelly/ui/components/button";
import { Label } from "@fidelly/ui/components/label";
import { cn } from "@fidelly/ui/lib/utils";
import {
  Cake,
  Camera,
  CameraOff,
  Check,
  ChevronRight,
  Gift,
  Keyboard,
  PartyPopper,
  QrCode,
  RotateCcw,
  ScanLine,
  Search,
  Stamp,
  X,
} from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type SubmitEvent } from "react";
import { Choice } from "@/components/choice";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Field, FormMessage, formValue, useActionErrors } from "@/components/form";
import { startCamera } from "@/components/scanner/camera";
import { useDesktop } from "@/components/use-desktop";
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
  // The camera opens as soon as the screen does; a counter scans all day.
  const [cameraOn, setCameraOn] = useState(true);
  const [cameraFailed, setCameraFailed] = useState(false);
  const cameraPermission = useCameraPermission();
  const videoRef = useRef<HTMLVideoElement>(null);
  const codeFormRef = useRef<HTMLFormElement>(null);
  const desktop = useDesktop();
  const branchName =
    branches.length > 1 ? (branches.find((branch) => branch.id === branchId)?.name ?? null) : null;
  // While the camera covers a phone's screen, the page behind it does not scroll.
  const fullScreen = cameraOn && !desktop;
  useEffect(() => {
    if (!fullScreen) return;
    document.documentElement.classList.add("overflow-hidden");
    return () => {
      document.documentElement.classList.remove("overflow-hidden");
    };
  }, [fullScreen]);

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
        // A start that was already cancelled (the screen closed or the camera restarted)
        // fails on its own; only the current one may turn the camera off.
        if (cancelled) return;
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

  // On a phone the result sits below the camera: bring it into view after each lookup.
  const resultRef = useRef<HTMLDivElement>(null);
  const shownToken = current?.token ?? null;
  useEffect(() => {
    if (shownToken === null || resultRef.current === null) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    resultRef.current.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, [shownToken]);

  return (
    <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
      <section aria-labelledby="scanner-camera" className="grid gap-5 surface-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="scanner-camera" className="flex items-center gap-2 text-lg font-bold">
            <ScanLine aria-hidden="true" className="size-5 text-primary" />
            {t("cameraHeading")}
          </h2>
          {branches.length > 1 ? (
            <div className="flex items-center gap-2">
              <Label htmlFor={branchSelectId} className="text-sm text-muted-foreground">
                {t("branch")}
              </Label>
              <div className="min-w-40">
                <Choice
                  id={branchSelectId}
                  value={branchId}
                  onValueChange={(next) => {
                    remember(next);
                    setCurrent(null);
                  }}
                  options={branches.map((branch) => ({ value: branch.id, label: branch.name }))}
                />
              </div>
            </div>
          ) : null}
        </div>

        {/* On phones the open camera takes the whole screen, like a payments app; on
            computers it stays in its box. The same <video> is kept, only its frame changes. */}
        <div
          className={cn(
            "relative aspect-square w-full overflow-hidden rounded-2xl bg-device-frame sm:aspect-[4/3] lg:aspect-square",
            cameraOn &&
              "max-lg:fixed max-lg:inset-0 max-lg:z-[60] max-lg:aspect-auto max-lg:rounded-none max-lg:bg-black",
          )}
        >
          <video
            ref={videoRef}
            className={cameraOn ? "size-full object-cover" : "hidden"}
            muted
            playsInline
          />
          {cameraOn ? (
            <>
              <ScanFrame />
              {/* Phone, full screen: close at the top, hint and manual code at the bottom. */}
              <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-3 px-4 pt-[calc(1rem+env(safe-area-inset-top))] lg:hidden">
                <button
                  type="button"
                  aria-label={t("closeCamera")}
                  className="grid size-11 place-items-center rounded-full bg-black/45 text-white outline-none backdrop-blur focus-visible:ring-3 focus-visible:ring-white/70"
                  onClick={() => {
                    setCameraOn(false);
                  }}
                >
                  <X aria-hidden="true" className="size-5" />
                </button>
                {branchName ? (
                  <span className="truncate rounded-full bg-black/45 px-3 py-1.5 text-sm font-semibold text-white backdrop-blur">
                    {branchName}
                  </span>
                ) : null}
                <span aria-hidden="true" className="size-11" />
              </div>
              <div className="absolute inset-x-0 bottom-0 grid gap-4 px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] lg:hidden">
                <p className="text-center text-base font-semibold text-white drop-shadow">
                  {t("cameraHint")}
                </p>
                <button
                  type="button"
                  className="flex min-h-16 w-full items-center gap-3 rounded-full bg-surface px-3 py-2 text-left text-foreground shadow-raised outline-none focus-visible:ring-3 focus-visible:ring-ring/60"
                  onClick={() => {
                    setCameraOn(false);
                    // Wait for the camera to close, then put the cursor in the code field.
                    setTimeout(() => {
                      const field = codeFormRef.current?.elements.namedItem("code");
                      if (field instanceof HTMLInputElement) field.focus();
                    }, 0);
                  }}
                >
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
                    <Keyboard aria-hidden="true" className="size-5" />
                  </span>
                  <span className="grow font-semibold">{t("typeCode")}</span>
                  <ChevronRight aria-hidden="true" className="size-5 text-muted-foreground" />
                </button>
              </div>
              {/* Computer: the box keeps its own hint and stop button. */}
              <p className="absolute inset-x-0 bottom-20 hidden px-4 text-center text-sm font-medium text-white drop-shadow lg:block">
                {t("cameraHint")}
              </p>
              <div className="absolute inset-x-0 bottom-4 hidden justify-center lg:flex">
                <Button
                  type="button"
                  variant="secondary"
                  className="h-11"
                  onClick={() => {
                    setCameraOn(false);
                  }}
                >
                  <CameraOff aria-hidden="true" />
                  {t("stopCamera")}
                </Button>
              </div>
            </>
          ) : (
            <div className="absolute inset-0 grid place-items-center p-6 text-center">
              <div className="grid justify-items-center gap-4">
                <span className="grid size-20 place-items-center rounded-3xl bg-white/10 text-white ring-1 ring-white/20">
                  <QrCode aria-hidden="true" className="size-10" />
                </span>
                <p className="max-w-xs text-base font-semibold text-white">{t("idleTitle")}</p>
                <Button
                  type="button"
                  size="lg"
                  className="h-14 bg-accent px-6 text-base text-accent-foreground hover:bg-accent/90"
                  onClick={() => {
                    setCameraFailed(false);
                    setCameraOn(true);
                  }}
                >
                  <Camera aria-hidden="true" />
                  {t("startCamera")}
                </Button>
              </div>
            </div>
          )}
        </div>
        {cameraFailed ? (
          <FormMessage tone="error">
            {cameraPermission === "denied" ? t("cameraBlocked") : t("cameraError")}
          </FormMessage>
        ) : null}
        {cameraPermission === "prompt" && !cameraFailed ? (
          <p className="flex gap-2 rounded-xl bg-primary-soft/60 px-3 py-2.5 text-sm text-pretty text-primary-soft-foreground">
            <Camera aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {t("permissionTip")}
          </p>
        ) : null}

        <div className="flex items-center gap-3 text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">
          <span className="h-px grow bg-border" />
          {t("or")}
          <span className="h-px grow bg-border" />
        </div>

        <form
          ref={codeFormRef}
          onSubmit={onSubmit}
          className="grid gap-2"
          aria-label={t("codeForm")}
        >
          <div className="flex items-end gap-2">
            <div className="min-w-0 grow">
              <Field
                name="code"
                label={t("codeLabel")}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                required
              />
            </div>
            <Button type="submit" variant="outline" className="h-10" disabled={pending}>
              <Search aria-hidden="true" />
              {t("lookup")}
            </Button>
          </div>
        </form>
      </section>

      {/* Everything the counter needs to hear after a scan (CLAUDE.md §7, aria-live). */}
      <div ref={resultRef} aria-live="polite" aria-atomic="true" className="grid scroll-mt-6 gap-4">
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
            className="flex items-center gap-3 rounded-2xl border-2 border-accent bg-accent px-4 py-4 text-lg font-bold text-accent-foreground"
            data-testid="milestone-reached"
          >
            <PartyPopper aria-hidden="true" className="size-6 shrink-0" />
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
          <article aria-label={t("resultLabel")} className="grid gap-5 surface-card p-5 sm:p-6">
            <div className="flex items-center gap-4">
              <span
                aria-hidden="true"
                className="grid size-14 shrink-0 place-items-center rounded-full bg-primary-soft text-2xl font-extrabold text-primary"
              >
                {name.charAt(0).toUpperCase()}
              </span>
              <div className="grid min-w-0 grow gap-0.5">
                <p className="truncate text-2xl font-extrabold">{name}</p>
                <p className="truncate text-sm text-muted-foreground">{card.programName}</p>
              </div>
            </div>

            <div className="grid gap-3 rounded-2xl bg-primary-soft/50 p-4">
              <p className="text-lg font-semibold">
                {t("progress", { stamps: card.stamps, required: card.stampsRequired })}
              </p>
              <StampDots
                stamps={card.stamps}
                required={card.stampsRequired}
                nextRewardAt={card.status === "in_progress" ? card.nextReward.stamp : null}
              />
            </div>

            {card.status === "in_progress" && card.nextReward.stamp < card.stampsRequired ? (
              <p className="flex items-center gap-2 rounded-xl bg-accent-soft px-4 py-2.5 text-sm font-medium text-accent-soft-foreground">
                <Gift aria-hidden="true" className="size-4 shrink-0" />
                {t("nextMilestone", {
                  stamp: card.nextReward.stamp,
                  reward: card.nextReward.reward,
                })}
              </p>
            ) : null}
            {card.status === "reward_available" ? (
              <p className="flex items-center gap-3 rounded-2xl bg-accent px-4 py-3 font-semibold text-accent-foreground">
                <Gift aria-hidden="true" className="size-5 shrink-0" />
                {t("rewardReady", { reward: card.rewardDescription })}
              </p>
            ) : null}
            {card.birthdayBenefit ? (
              <div className="grid gap-3 rounded-2xl border border-accent/60 bg-accent-soft p-4 text-accent-soft-foreground">
                <p className="flex items-center gap-2 font-semibold">
                  <Cake aria-hidden="true" className="size-5 shrink-0" />
                  {t("birthdayReady", { benefit: card.birthdayBenefit.text })}
                </p>
                <p className="text-sm">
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
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setCurrent(null);
                setCameraFailed(false);
                setCameraOn(true);
              }}
            >
              <RotateCcw aria-hidden="true" />
              {t("scanAnother")}
            </Button>
          </article>
        ) : (
          // Computers: the empty column explains what happens after the scan.
          <aside className="hidden gap-3 rounded-2xl border border-dashed border-border p-6 lg:grid">
            <h2 className="text-lg font-semibold">{t("guide.title")}</h2>
            <ol className="grid gap-3">
              {(
                [
                  [QrCode, "scan"],
                  [Stamp, "stamp"],
                  [Gift, "redeem"],
                ] as const
              ).map(([Icon, key]) => (
                <li key={key} className="flex items-start gap-3 text-sm text-pretty">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-soft-foreground">
                    <Icon aria-hidden="true" className="size-4" />
                  </span>
                  <span className="pt-2">{t(`guide.${key}`)}</span>
                </li>
              ))}
            </ol>
          </aside>
        )}
      </div>
    </div>
  );
}

/** The four corners of the camera frame plus the sweeping line. */
function ScanFrame() {
  const corner = "absolute size-12 border-accent";
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 grid place-items-center"
    >
      {/* A square that fits the box or the phone screen; outside it, the image is dimmed. */}
      <div className="relative aspect-square w-[72%] max-w-80 rounded-3xl shadow-[0_0_0_100vmax_rgb(0_0_0/0.35)]">
        <span className={`${corner} top-0 left-0 rounded-tl-3xl border-t-4 border-l-4`} />
        <span className={`${corner} top-0 right-0 rounded-tr-3xl border-t-4 border-r-4`} />
        <span className={`${corner} bottom-0 left-0 rounded-bl-3xl border-b-4 border-l-4`} />
        <span className={`${corner} right-0 bottom-0 rounded-br-3xl border-r-4 border-b-4`} />
        <span className="absolute inset-x-3 h-0.5 rounded-full bg-accent shadow-[0_0_12px_2px_var(--accent)] motion-safe:animate-[scanner-sweep_2.4s_ease-in-out_infinite]" />
      </div>
    </div>
  );
}

/**
 * One dot per stamp: earned ones in Butter Yellow (the reward colour, CLAUDE.md §7), the next
 * reward marked with a gift. Decorative: the text above says the same for screen readers.
 */
function StampDots({
  stamps,
  required,
  nextRewardAt,
}: {
  readonly stamps: number;
  readonly required: number;
  readonly nextRewardAt: number | null;
}) {
  return (
    <div aria-hidden="true" className="grid gap-1.5">
      {stampRows(required).map((count, row, rowsList) => (
        <ol key={row} className="flex gap-1.5">
          {Array.from({ length: count }, (_, column) => {
            const position =
              rowsList.slice(0, row).reduce((sum, size) => sum + size, 0) + column + 1;
            const earned = position <= stamps;
            const reward = !earned && position === nextRewardAt;
            return (
              <li
                key={position}
                className={
                  earned
                    ? "grid size-8 place-items-center rounded-full bg-accent text-accent-foreground"
                    : reward
                      ? "grid size-8 place-items-center rounded-full border-2 border-dashed border-accent text-accent-soft-foreground bg-accent-soft"
                      : "grid size-8 place-items-center rounded-full border-2 border-border bg-surface"
                }
              >
                {earned ? <Check className="size-4" strokeWidth={3} /> : null}
                {reward ? <Gift className="size-4" /> : null}
              </li>
            );
          })}
        </ol>
      ))}
    </div>
  );
}

type CameraPermission = PermissionState | "unknown";

/**
 * What the browser has decided about the camera for this site. Only the browser can store the
 * permission: when it is still "prompt", the scanner explains how to allow it for good.
 */
function useCameraPermission(): CameraPermission {
  const [state, setState] = useState<CameraPermission>("unknown");
  useEffect(() => {
    let status: PermissionStatus | null = null;
    let active = true;
    const update = () => {
      if (active && status) setState(status.state);
    };
    navigator.permissions
      // "camera" is not in every browser's list of permission names yet.
      .query({ name: "camera" })
      .then((result) => {
        status = result;
        update();
        result.addEventListener("change", update);
      })
      .catch(() => {
        // Browsers that cannot tell: show nothing extra.
      });
    return () => {
      active = false;
      status?.removeEventListener("change", update);
    };
  }, []);
  return state;
}
