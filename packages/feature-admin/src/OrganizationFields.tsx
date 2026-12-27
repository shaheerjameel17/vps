import { weekDays } from "@vps/contracts";
import type { useForm } from "@vps/api-client/react";
import { Combobox, Select, TextField } from "@vps/ui";

export type OrganizationValues = {
  name: string;
  reportingTimezone: string;
  reportingCurrency: string;
  weekStart: string;
};

const timeZones = [...new Set(["UTC", ...Intl.supportedValuesOf("timeZone")])].map(
  (zone) => ({ id: zone, label: zone.replaceAll("_", " ") }),
);
const currencyNames = new Intl.DisplayNames(undefined, { type: "currency" });
const currencies = Intl.supportedValuesOf("currency").map((code) => ({
  id: code,
  label: `${code} · ${currencyNames.of(code) ?? code}`,
}));
const days = weekDays.map((day) => ({
  id: day,
  label: day.slice(0, 1).toUpperCase() + day.slice(1),
}));

/** The settings that reports are made with (DOM-002 §2). */
export function OrganizationFields({
  form,
  values,
}: {
  form: Pick<ReturnType<typeof useForm>, "field">;
  values: OrganizationValues;
}) {
  return (
    <>
      <TextField
        {...form.field("name")}
        label="Organization name"
        defaultValue={values.name}
        autoComplete="organization"
      />
      <Combobox
        {...form.field("reportingTimezone")}
        label="Reporting time zone"
        description="Reports count days and weeks in this time zone."
        items={timeZones}
        defaultSelectedKey={values.reportingTimezone}
      />
      <Combobox
        {...form.field("reportingCurrency")}
        label="Reporting currency"
        items={currencies}
        defaultSelectedKey={values.reportingCurrency}
      />
      <Select
        {...form.field("weekStart")}
        label="Week starts on"
        options={days}
        defaultSelectedKey={values.weekStart}
      />
    </>
  );
}
