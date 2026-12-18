"use client";

import { Button } from "@fidelly/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@fidelly/ui/components/dialog";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";

/** Explicit confirmation before an irreversible action (archive, activate). */
export function ConfirmDialog({
  trigger,
  triggerLabel,
  title,
  description,
  confirmLabel,
  destructive = false,
  triggerVariant,
  triggerClassName,
  pending,
  onConfirm,
  children,
}: {
  readonly trigger: ReactNode;
  /** Accessible name when the trigger is only an icon. */
  readonly triggerLabel?: string;
  readonly title: string;
  readonly description: string;
  readonly confirmLabel: string;
  readonly destructive?: boolean;
  /** Defaults to outline (destructive for destructive actions). */
  readonly triggerVariant?: "default" | "outline" | "destructive" | "ghost";
  readonly triggerClassName?: string;
  readonly pending: boolean;
  readonly onConfirm: () => void;
  readonly children?: ReactNode;
}) {
  const t = useTranslations("common");
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant={triggerVariant ?? (destructive ? "destructive" : "outline")}
          className={triggerClassName}
          aria-label={triggerLabel}
          disabled={pending}
        >
          {trigger}
        </Button>
      </DialogTrigger>
      <DialogContent closeLabel={t("close")}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline">
              {t("cancel")}
            </Button>
          </DialogClose>
          <Button
            type="button"
            variant={destructive ? "destructive" : "default"}
            disabled={pending}
            onClick={() => {
              setOpen(false);
              onConfirm();
            }}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
