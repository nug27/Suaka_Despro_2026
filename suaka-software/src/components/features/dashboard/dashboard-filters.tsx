"use client";

import { Search, RefreshCw } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { InputField } from "@/src/components/ui/input-field";
import {
  DashboardSelect,
  type DashboardSelectOption,
} from "./dashboard-select";

export interface DashboardFilterValues {
  query: string;
  posko: string;
  deviceStatus: string;
  physiologicalStatus: string;
  dataRange: string;
}

interface DashboardFiltersProps {
  values: DashboardFilterValues;
  poskoOptions: DashboardSelectOption[];
  onChange: (nextValues: DashboardFilterValues) => void;
  onReset: () => void;
  hasValue?: boolean;
}

const cn = (...classes: Array<string | false | null | undefined>) =>
  classes.filter(Boolean).join(" ");

const deviceOptions: DashboardSelectOption[] = [
  { value: "all", label: "Status Perangkat" },
  { value: "Aktif", label: "Aktif" },
  { value: "Tidak Aktif", label: "Tidak Aktif" },
];

const physiologicalOptions: DashboardSelectOption[] = [
  { value: "all", label: "Status Fisiologis" },
  { value: "Normal", label: "Normal" },
  { value: "Stress", label: "Stress" },
  { value: "No Data", label: "No Data" },
];

const rangeOptions: DashboardSelectOption[] = [
  { value: "all", label: "Rentang Data" },
  { value: "1h", label: "1 Jam Terakhir" },
  { value: "24h", label: "24 Jam Terakhir" },
];

export function DashboardFilters({
  values,
  poskoOptions,
  onChange,
  onReset,
}: DashboardFiltersProps) {
  const hasActiveFilters =
    Boolean(values.query.trim()) ||
    values.posko !== "all" ||
    values.deviceStatus !== "all" ||
    values.physiologicalStatus !== "all" ||
    values.dataRange !== "all";

  const update = (key: keyof DashboardFilterValues, value: string) =>
    onChange({ ...values, [key]: value });

  return (
    <section
      aria-label="Cari dan filter daftar Penyintas"
      className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between"
    >
      <div className="w-full xl:max-w-sm">
        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-suaka-text-muted"
          />
          <InputField
            aria-label="Cari nama Penyintas atau Posko"
            placeholder="Cari Penyintas atau Posko..."
            value={values.query}
            onChange={(event) => update("query", event.target.value)}
            className="h-10 border-suaka-border pl-10 text-sm focus:ring-2 focus:ring-suaka-primary/25"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 xl:justify-end">
        <DashboardSelect
          ariaLabel="Filter Posko"
          value={values.posko}
          options={poskoOptions}
          onChange={(value) => update("posko", value)}
          hasValue={values.posko !== "all"}
          className="min-w-[148px] flex-1 sm:flex-none"
        />

        <DashboardSelect
          ariaLabel="Filter Status Perangkat"
          value={values.deviceStatus}
          options={deviceOptions}
          onChange={(value) => update("deviceStatus", value)}
          hasValue={values.deviceStatus !== "all"}
          className="min-w-[166px] flex-1 sm:flex-none"
        />

        <DashboardSelect
          ariaLabel="Filter Status Fisiologis"
          value={values.physiologicalStatus}
          options={physiologicalOptions}
          onChange={(value) => update("physiologicalStatus", value)}
          hasValue={values.physiologicalStatus !== "all"}
          className="min-w-[170px] flex-1 sm:flex-none"
        />

        <DashboardSelect
          ariaLabel="Filter Rentang Data"
          value={values.dataRange}
          options={rangeOptions}
          onChange={(value) => update("dataRange", value)}
          hasValue={values.dataRange !== "all"}
          className="min-w-[146px] flex-1 sm:flex-none"
        />

        <Button
          variant="outline"
          disabled={!hasActiveFilters}
          onClick={onReset}
          className={cn(
            "h-10 min-w-[92px] px-3 text-sm",
            hasActiveFilters
              ? "border-suaka-border text-suaka-text-main hover:border-suaka-primary hover:bg-white hover:text-suaka-primary"
              : "border-suaka-border bg-white text-[#98A2B3]",
          )}
        >
          <RefreshCw aria-hidden="true" className="mr-2 h-4 w-4" />
          Reset
        </Button>
      </div>
    </section>
  );
}

export default DashboardFilters;
