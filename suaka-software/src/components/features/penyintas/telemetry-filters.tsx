"use client";

import { RefreshCw } from "lucide-react";
import { DashboardSelect } from "@/src/components/features/dashboard/dashboard-select";
import { Button } from "@/src/components/ui/button";

export type TelemetryRange = "1 Jam" | "6 Jam" | "24 Jam";

interface TelemetryFiltersProps {
  range: TelemetryRange;
  physiologicalStatus: string;
  haptic: string;
  onRangeChange: (value: TelemetryRange) => void;
  onPhysiologicalStatusChange: (value: string) => void;
  onHapticChange: (value: string) => void;
  onReset: () => void;
}

export function TelemetryFilters({
  range,
  physiologicalStatus,
  haptic,
  onRangeChange,
  onPhysiologicalStatusChange,
  onHapticChange,
  onReset,
}: TelemetryFiltersProps) {
  const isDefault =
    range === "24 Jam" && physiologicalStatus === "all" && haptic === "all";

  return (
    <div className="flex w-full min-w-0 flex-wrap gap-2 lg:justify-end">
      <DashboardSelect
        ariaLabel="Filter rentang waktu telemetri"
        value={range}
        options={[
          { value: "24 Jam", label: "24 Jam" },
          { value: "6 Jam", label: "6 Jam" },
          { value: "1 Jam", label: "1 Jam" },
        ]}
        hasValue={range !== "24 Jam"}
        className="min-w-[112px] flex-1 sm:flex-none"
        onChange={(value) => onRangeChange(value as TelemetryRange)}
      />
      <DashboardSelect
        ariaLabel="Filter status fisiologis telemetri"
        value={physiologicalStatus}
        options={[
          { value: "all", label: "Semua Status" },
          { value: "Normal", label: "Normal" },
          { value: "Stress", label: "Stress" },
        ]}
        hasValue={physiologicalStatus !== "all"}
        className="min-w-[132px] flex-1 sm:flex-none"
        onChange={onPhysiologicalStatusChange}
      />
      <DashboardSelect
        ariaLabel="Filter haptic telemetri"
        value={haptic}
        options={[
          { value: "all", label: "Semua Haptic" },
          { value: "occurred", label: "Terjadi" },
          { value: "not-occurred", label: "Tidak Terjadi" },
        ]}
        hasValue={haptic !== "all"}
        className="min-w-[132px] flex-1 sm:flex-none"
        onChange={onHapticChange}
      />
      <Button
        variant="outline"
        disabled={isDefault}
        onClick={onReset}
        className="h-10 min-w-[92px] border-suaka-border px-3 text-sm text-suaka-text-main disabled:text-[#98A2B3]"
      >
        <RefreshCw aria-hidden="true" className="mr-2 h-4 w-4" />
        Reset
      </Button>
    </div>
  );
}
