"use client";

import type { BusinessStatus } from "@fidelly/domain";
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
import { Label } from "@fidelly/ui/components/label";
import { Textarea } from "@fidelly/ui/components/textarea";
import { useAction } from "next-safe-action/hooks";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { FormMessage, useActionErrors } from "@/components/form";
import { setBusinessStatusAction } from "@/server/actions/admin";

/**
 * Approve, suspend or reactivate a business. Asks for the reason, which goes to the audit trail, and
 * says what the change does before it is confirmed (Fase 6).
 */
export function BusinessStatusControl({
  businessId,
  businessName,
  status,
}: {
  readonly businessId: string;
  readonly businessName: string;
  readonly status: BusinessStatus;
}) {
  const t = useTranslations("admin.statusChange");
  const common = useTranslations("common");
  const reasonId = useId();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const next: BusinessStatus = status === "active" ? "suspended" : "active";
  // A first activation reads differently from lifting a suspension.
  const copy = status === "pending" ? "approve" : next;
  const change = useAction(setBusinessStatusAction, {
    onSuccess: () => {
      setOpen(false);
      setReason("");
    },
  });
  const { formError } = useActionErrors(change.result);
  const tooShort = reason.trim().length < 3;

  return (
    <div className="grid gap-3">
      {change.result.data ? (
        <FormMessage tone="success">
          {t(
            `done.${change.result.data.previous === "pending" ? "approve" : change.result.data.status}`,
          )}
        </FormMessage>
      ) : null}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button type="button" variant={next === "suspended" ? "destructive" : "default"}>
            {t(`trigger.${copy}`)}
          </Button>
        </DialogTrigger>
        <DialogContent closeLabel={common("close")}>
          <DialogHeader>
            <DialogTitle>{t(`title.${copy}`, { business: businessName })}</DialogTitle>
            <DialogDescription>{t(`description.${copy}`)}</DialogDescription>
          </DialogHeader>
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              change.execute({ businessId, status: next, reason });
            }}
          >
            <div className="grid gap-1.5">
              <Label htmlFor={reasonId}>{t("reason")}</Label>
              <Textarea
                id={reasonId}
                name="reason"
                required
                minLength={3}
                maxLength={300}
                value={reason}
                onChange={(event) => {
                  setReason(event.target.value);
                }}
                aria-describedby={`${reasonId}-hint`}
              />
              <p id={`${reasonId}-hint`} className="text-sm text-muted-foreground">
                {t("reasonHint")}
              </p>
            </div>
            {formError ? <FormMessage tone="error">{formError}</FormMessage> : null}
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  {common("cancel")}
                </Button>
              </DialogClose>
              <Button
                type="submit"
                variant={next === "suspended" ? "destructive" : "default"}
                disabled={change.isPending || tooShort}
              >
                {t(`confirm.${copy}`)}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
