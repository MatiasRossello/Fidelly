"use client";

import {
  branchDetailsSchema,
  branchTimezones,
  provinces,
  type BranchTimezone,
  type Province,
} from "@fidelly/domain";
import { Button } from "@fidelly/ui/components/button";
import { Label } from "@fidelly/ui/components/label";
import { NativeSelect, NativeSelectOption } from "@fidelly/ui/components/native-select";
import { useAction } from "next-safe-action/hooks";
import { useTranslations } from "next-intl";
import { useId, useState, type ReactNode, type SubmitEvent } from "react";
import { Field, FormMessage, useActionErrors } from "@/components/form";
import { useRouter } from "@/i18n/navigation";
import { hasIssueUnder, issuesByPath } from "@/lib/issues";
import { branchPath } from "@/lib/paths";
import { createBranchAction, updateBranchAction } from "@/server/actions/branches";
import type { BranchFormValues } from "./branch-values";
import { HoursEditor } from "./hours-editor";

function SelectField({
  label,
  name,
  value,
  onChange,
  children,
}: {
  readonly label: string;
  readonly name: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly children: ReactNode;
}) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <NativeSelect
        id={id}
        name={name}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        className="w-full [&_select]:h-11 [&_select]:text-base"
      >
        {children}
      </NativeSelect>
    </div>
  );
}

/** Create or edit a branch: details, address and opening hours (CLAUDE.md §2.1). */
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
  const [issues, setIssues] = useState(new Map<string, string>());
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
  };
  const text = (field: TextField) => ({
    value: values.address[field],
    onChange: (event: { target: { value: string } }) => {
      setAddress(field, event.target.value);
    },
  });

  return (
    <form
      noValidate
      className="grid gap-6"
      onSubmit={(event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        const parsed = branchDetailsSchema.safeParse(values);
        setIssues(parsed.success ? new Map() : issuesByPath(parsed.error));
        if (!parsed.success) return;
        // The server parses again (and transforms); send what the owner typed.
        if (branchId) update.execute({ branchId, details: values });
        else create.execute(values);
      }}
    >
      {update.hasSucceeded ? <FormMessage tone="success">{t("saved")}</FormMessage> : null}
      {formError ? <FormMessage tone="error">{formError}</FormMessage> : null}

      <fieldset className="grid gap-4">
        <legend className="mb-1 text-lg font-semibold">{t("detailsTitle")}</legend>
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
        <div className="grid gap-4 sm:grid-cols-2">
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
          <SelectField
            label={t("timezone")}
            name="timezone"
            value={values.timezone}
            onChange={(timezone) => {
              setValues({ ...values, timezone: timezone as BranchTimezone });
            }}
          >
            {branchTimezones.map((zone) => (
              <NativeSelectOption key={zone} value={zone}>
                {zone.replace("America/Argentina/", "").replaceAll("_", " ")}
              </NativeSelectOption>
            ))}
          </SelectField>
        </div>
      </fieldset>

      <fieldset className="grid gap-4">
        <legend className="mb-1 text-lg font-semibold">{t("addressTitle")}</legend>
        <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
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
        <div className="grid gap-4 sm:grid-cols-3">
          <Field
            name="city"
            label={t("city")}
            autoComplete="address-level2"
            maxLength={80}
            required
            {...text("city")}
            error={error("address.city", "required")}
          />
          <SelectField
            label={t("province")}
            name="province"
            value={values.address.province}
            onChange={(province) => {
              setValues({
                ...values,
                address: { ...values.address, province: province as Province },
              });
            }}
          >
            {provinces.map((province) => (
              <NativeSelectOption key={province} value={province}>
                {t(`provinces.${province}`)}
              </NativeSelectOption>
            ))}
          </SelectField>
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
        {branchId ? (
          <p className="text-sm text-muted-foreground">{t("addressChangeHint")}</p>
        ) : null}
      </fieldset>

      <HoursEditor
        value={values.hours}
        onChange={(hours) => {
          setValues({ ...values, hours });
        }}
        issues={issues}
      />

      <Button type="submit" className="w-fit" disabled={active.isPending}>
        {branchId ? t("save") : t("create")}
      </Button>
    </form>
  );
}
