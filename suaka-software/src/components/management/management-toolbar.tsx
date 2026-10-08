"use client";

import { Search, RefreshCw } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { InputField } from "@/src/components/ui/input-field";
import {
  DashboardSelect,
  type DashboardSelectOption,
} from "@/src/components/features/dashboard/dashboard-select";

export interface ManagementFilter {
  key: string;
  label: string;
  options: DashboardSelectOption[];
}

export function ManagementToolbar({
  query,
  placeholder,
  filters,
  values,
  onQueryChange,
  onFilterChange,
  onReset,
  showReset = true,
}: {
  query: string;
  placeholder: string;
  filters: ManagementFilter[];
  values: Record<string, string>;
  onQueryChange: (value: string) => void;
  onFilterChange: (key: string, value: string) => void;
  onReset: () => void;
  showReset?: boolean;
}) {
  const active =
    Boolean(query.trim()) ||
    filters.some((filter) => values[filter.key] !== "all");
  return (
    <section
      aria-label="Cari dan filter data"
      className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between"
    >
      <div className="w-full xl:max-w-sm">
        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-suaka-text-muted"
          />
          <InputField
            aria-label={placeholder}
            placeholder={placeholder}
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            className="h-10 border-suaka-border pl-10 text-sm focus:ring-2 focus:ring-suaka-primary/25"
          />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 xl:justify-end">
        {filters.map((filter) => (
          <DashboardSelect
            key={filter.key}
            ariaLabel={filter.label}
            value={values[filter.key]}
            options={filter.options}
            onChange={(value) => onFilterChange(filter.key, value)}
            hasValue={values[filter.key] !== "all"}
            className="min-w-[148px] flex-1 sm:flex-none"
          />
        ))}
        {showReset && (
          <Button
            variant="outline"
            disabled={!active}
            onClick={onReset}
            className="h-10 min-w-[92px] border-suaka-border bg-white px-3 text-sm disabled:text-[#98A2B3]"
          >
            <RefreshCw aria-hidden="true" className="mr-2 h-4 w-4" />
            Reset
          </Button>
        )}
      </div>
    </section>
  );
}
