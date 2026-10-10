"use client";

import { SensorChartCard } from "@/src/components/features/penyintas/SensorChartCard";
import type { TelemetryRange } from "./telemetry-filters";

interface ChartValue {
  timestamp: string;
  value: number;
}

interface PhysiologicalChartsProps {
  hasTelemetry: boolean;
  hr: ChartValue[];
  eda: ChartValue[];
  temperature: ChartValue[];
  hapticTimestamps: string[];
  hrRange: TelemetryRange;
  edaRange: TelemetryRange;
  temperatureRange: TelemetryRange;
  onHrRangeChange: (range: TelemetryRange) => void;
  onEdaRangeChange: (range: TelemetryRange) => void;
  onTemperatureRangeChange: (range: TelemetryRange) => void;
}

export function PhysiologicalCharts({
  hasTelemetry,
  hr,
  eda,
  temperature,
  hapticTimestamps,
  hrRange,
  edaRange,
  temperatureRange,
  onHrRangeChange,
  onEdaRangeChange,
  onTemperatureRangeChange,
}: PhysiologicalChartsProps) {
  if (!hasTelemetry) {
    return (
      <div className="rounded-xl border border-dashed border-[#D0D5DC] bg-white px-5 py-10 text-center">
        <p className="font-display text-base font-semibold text-[#1D2939]">No Data</p>
        <p className="mt-1 text-sm text-[#7A7A7A]">Grafik akan tersedia setelah telemetry valid diterima.</p>
      </div>
    );
  }

  return (
    <div className="grid min-w-0 gap-6 xl:grid-cols-3">
      <SensorChartCard title="Riwayat Heart Rate" unit="bpm" values={hr} hapticTimestamps={hapticTimestamps} activeTimeRange={hrRange} onTimeRangeChange={onHrRangeChange} />
      <SensorChartCard title="Riwayat EDA" unit="μS" values={eda} hapticTimestamps={hapticTimestamps} activeTimeRange={edaRange} onTimeRangeChange={onEdaRangeChange} />
      <SensorChartCard title="Riwayat Suhu" unit="°C" values={temperature} hapticTimestamps={hapticTimestamps} activeTimeRange={temperatureRange} onTimeRangeChange={onTemperatureRangeChange} />
    </div>
  );
}
