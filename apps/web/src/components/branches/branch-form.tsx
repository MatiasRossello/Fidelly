"use client";

import { branchDetailsSchema } from "@fidelly/domain";
import { Button } from "@fidelly/ui/components/button";
import { Switch } from "@fidelly/ui/components/switch";
import { useAction } from "next-safe-action/hooks";
import { useTranslations } from "next-intl";
import { useId, useState, type SubmitEvent } from "react";
import { Field, FormMessage, useActionErrors, useFocusFirstInvalid } from "@/components/form";
import { useRouter } from "@/i18n/navigation";
import { hasIssueUnder, issuesByPath } from "@/lib/issues";
import { branchPath } from "@/lib/paths";
import { createBranchAction, updateBranchAction } from "@/server/actions/branches";
import { BranchLocation, useBranchLocation } from "./branch-location";
import type { BranchFormValues } from "./branch-values";
import { FixedActionBar } from "@/components/panel/fixed-action-bar";
import { HoursEditor } from "./hours-editor";

/**
 * Create or edit a branch: details, address, opening hours (CLAUDE.md §2.1) and, only if the
 * owner wants the nearby notice, its pin on the map (§2.6). Without it the branch has no pin. Province and time zone are not asked (SERVICE_REGION): an existing
 * branch keeps its own.
 */
export function BranchForm({
  branchId,
  initial,
}: {
  readonly branchId: string | null;
  readonly initial: BranchFormValues;
}) {
  const t = useTranslations("branches.form");
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const location = useBranchLocation(initial.location);
  const [nearby, setNearby] = useState(initial.location !== null);
  const nearbyId = useId();
  // Look the address up as the owner types; a branch without a pin is looked up right away.
  const [addressEdited, setAddressEdited] = useState(initial.location === null);
  const [issues, setIssues] = useState(new Map<string, string>());
  const formRef = useFocusFirstInvalid(issues);
  const create = useAction(createBranchAction, {
    onSuccess: ({ data }) => {
      router.push(`${branchPath(data.id)}?creada=1`);
    },
  });
  const update = useAction(updateBranchAction, {
    onSuccess: () => {
      router.refresh();
    },
  });
  const active = branchId ? update : create;
  const { formError } = useActionErrors(active.result);
  const error = (path: string, key: string) =>
    hasIssueUnder(issues, path) ? t(`errors.${key}`) : null;
  type TextField = "street" | "number" | "city" | "postalCode";
  const setAddress = (field: TextField, value: string) => {
    setValues({ ...values, address: { ...values.address, [field]: value } });
    if (field !== "postalCode") {
      setAddressEdited(true);
      location.release();
    }
  };
  const text = (field: TextField) => ({
    value: values.address[field],
    onChange: (event: { target: { value: string } }) => {
      setAddress(field, event.target.value);
    },
  });

  return (
    <form
      ref={formRef}
      noValidate
      className="grid gap-6"
      onSubmit={(event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        const parsed = branchDetailsSchema.safeParse(values);
        setIssues(parsed.success ? new Map() : issuesByPath(parsed.error));
        if (!parsed.success) return;
        // The server parses again (and transforms); send what the owner typed.
        const { name, address, timezone, phone, hours } = values;
        const details = { name, address, timezone, phone, hours };
        const pin = nearby ? location.confirmedPin : null;
        if (branchId) update.execute({ branchId, details, location: pin });
        else create.execute({ details, location: pin });
      }}
    >
      {update.hasSucceeded ? <FormMessage tone="success">{t("saved")}</FormMessage> : null}
      {formError ? <FormMessage tone="error">{formError}</FormMessage> : null}

      <fieldset className="grid gap-4">
        <legend className="mb-1 text-lg font-semibold">{t("detailsTitle")}</legend>
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <Field
            name="name"
            label={t("name")}
            hint={t("nameHint")}
            value={values.name}
            onChange={(event) => {
              setValues({ ...values, name: event.target.value });
            }}
            maxLength={80}
            required
            error={error("name", "name")}
          />
          <Field
            name="phone"
            type="tel"
            label={t("phone")}
            autoComplete="tel"
            value={values.phone}
            onChange={(event) => {
              setValues({ ...values, phone: event.target.value });
            }}
            error={error("phone", "phone")}
          />
        </div>
      </fieldset>

      <fieldset className="grid gap-4">
        <legend className="mb-1 text-lg font-semibold">{t("addressTitle")}</legend>
        <div className="grid items-start gap-4 sm:grid-cols-[2fr_1fr]">
          <Field
            name="street"
            label={t("street")}
            autoComplete="address-line1"
            maxLength={120}
            required
            {...text("street")}
            error={error("address.street", "required")}
          />
          <Field
            name="number"
            label={t("number")}
            maxLength={10}
            required
            {...text("number")}
            error={error("address.number", "required")}
          />
        </div>
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <Field
            name="city"
            label={t("city")}
            autoComplete="address-level2"
            maxLength={80}
            required
            {...text("city")}
            error={error("address.city", "required")}
          />
          <Field
            name="postalCode"
            label={t("postalCode")}
            hint={t("postalCodeHint")}
            autoComplete="postal-code"
            maxLength={8}
            required
            {...text("postalCode")}
            error={error("address.postalCode", "postalCode")}
          />
        </div>
        <div className="flex items-start justify-between gap-4 rounded-xl border border-border bg-surface-elevated p-4">
          <div className="grid gap-1">
            <span id={`${nearbyId}-label`} className="font-medium">
              {t("nearby")}
            </span>
            <span id={`${nearbyId}-hint`} className="text-sm text-muted-foreground">
              {t("nearbyHint")}
            </span>
          </div>
          <Switch
            checked={nearby}
            aria-labelledby={`${nearbyId}-label`}
            aria-describedby={`${nearbyId}-hint`}
            onCheckedChange={setNearby}
          />
        </div>
        <BranchLocation
          nearby={nearby}
          query={values.address}
          edited={addressEdited}
          location={location}
          onCityFound={(city) => {
            setValues((current) =>
              current.address.city.trim() === ""
                ? { ...current, address: { ...current.address, city } }
                : current,
            );
          }}
        />
      </fieldset>

      <HoursEditor
        value={values.hours}
        onChange={(hours) => {
          setValues({ ...values, hours });
        }}
        issues={issues}
      />

      <FixedActionBar>
        <div className="rounded-2xl border border-border bg-surface-elevated p-2 shadow-raised">
          <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={active.isPending}>
            {branchId ? t("save") : t("create")}
          </Button>
        </div>
      </FixedActionBar>
    </form>
  );
}
