"use client";

import React from "react";
import { HeartPulse, Activity, Thermometer } from "lucide-react";

interface SensorChartCardProps {
  title: string;
  unit: string;
  values: { timestamp: string; value: number }[];
  hapticTimestamps?: string[];
  activeTimeRange: "1 Jam" | "6 Jam" | "24 Jam";
  onTimeRangeChange: (range: "1 Jam" | "6 Jam" | "24 Jam") => void;
}

export function SensorChartCard({
  title,
  unit,
  values,
  hapticTimestamps = [],
  activeTimeRange,
  onTimeRangeChange,
}: SensorChartCardProps) {
  const chartWidth = 360;
  const chartHeight = 150;
  const paddingX = 42;
  const paddingY = 18;

  const maxVal = Math.max(...values.map((v) => v.value), 100);
  const formatValue = (value: number) =>
    Number.isInteger(value) ? String(value) : value.toFixed(1);
  const yFor = (value: number) =>
    chartHeight -
    paddingY -
    (value / maxVal) * (chartHeight - paddingY * 2);
  const xFor = (index: number) =>
    paddingX +
    (index / Math.max(values.length - 1, 1)) *
      (chartWidth - paddingX * 2);

  const points = values
    .map((item, index) => {
      return `${xFor(index)},${yFor(item.value)}`;
    })
    .join(" ");

  return (
    <div className="rounded-xl border border-[#D0D5DC] bg-white p-5 shadow-sm">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-[#1D2939]">
            {title.includes("Heart Rate") ? (
              <HeartPulse className="h-4 w-4 text-[#4CAF4F]" />
            ) : title.includes("EDA") ? (
              <Activity className="h-4 w-4 text-[#2194F3]" />
            ) : (
              <Thermometer className="h-4 w-4 text-[#E53835]" />
            )}
          </span>
          <h3 className="text-base font-semibold text-[#1D2939]">{title}</h3>
        </div>

        <div className="flex items-center gap-2">
          {(["1 Jam", "6 Jam", "24 Jam"] as const).map((range) => (
            <button
              key={range}
              type="button"
              onClick={() => onTimeRangeChange(range)}
              className={[
                "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                activeTimeRange === range
                  ? "border-[#4CAF4F] bg-[#4CAF4F] text-white"
                  : "border-[#D0D5DC] bg-white text-[#7A7A7A] hover:bg-gray-50",
              ].join(" ")}
            >
              {range}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-[#EAECF0] bg-[#F9FAFB] p-3">
        <svg
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          className="h-40 w-full"
        >
          {[0, 1, 2, 3, 4].map((line) => {
            const y = paddingY + (line / 4) * (chartHeight - paddingY * 2);
            const value = maxVal * (1 - line / 4);
            return (
              <g key={line}>
                <line x1={paddingX} x2={chartWidth - paddingX} y1={y} y2={y} stroke="#CCCCCC" strokeDasharray="4 4" />
                <text x={paddingX - 7} y={y + 3} textAnchor="end" className="fill-[#7A7A7A] text-[9px]">
                  {formatValue(value)}
                </text>
              </g>
            );
          })}

          <polyline
            fill="none"
            stroke="#4975BC"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={3}
            points={points}
          />

          {values.map((item, index) => {
            const x = xFor(index);
            const y = yFor(item.value);

            const isHapticTriggered = hapticTimestamps.includes(item.timestamp);

            return (
              <g key={`${title}-${index}`}>
                <circle cx={x} cy={y} r={2.5} fill="#4975BC">
                  <title>{`${item.timestamp}: ${formatValue(item.value)} ${unit}`}</title>
                </circle>
                {isHapticTriggered && (
                  <circle cx={x} cy={y - 8} r={3.5} fill="#EF4444">
                    <title>Haptic Triggered</title>
                  </circle>
                )}
              </g>
            );
          })}
          {values.length > 0 && [0, Math.floor((values.length - 1) / 2), values.length - 1].filter((index, i, all) => all.indexOf(index) === i).map((index) => (
            <text key={`time-${index}`} x={xFor(index)} y={chartHeight - 4} textAnchor="middle" className="fill-[#7A7A7A] text-[9px]">
              {values[index].timestamp}
            </text>
          ))}
        </svg>
      </div>

      <div className="mt-3 flex items-center justify-between text-[11px] text-[#7A7A7A]">
        <span className="font-[family-name:var(--font-cabinet-grotesk)]">
          {unit}
        </span>
        <span className="font-[family-name:var(--font-cabinet-grotesk)]">
          {activeTimeRange}
        </span>
      </div>
    </div>
  );
}
