"use client";

import { TelemetryRange } from "./telemetry-filters";

interface CorrelationValue {
  timestamp: string;
  hr: number;
  eda: number;
}

interface GrafikHrEdaProps {
  values: CorrelationValue[];
  hapticTimes: string[];
  range: TelemetryRange;
  onRangeChange: (range: TelemetryRange) => void;
}

export function GrafikHrEda({ values, hapticTimes, range, onRangeChange }: GrafikHrEdaProps) {
  const width = 420;
  const height = 220;
  const pad = { top: 24, right: 34, bottom: 34, left: 34 };
  const plotWidth = width - pad.left - pad.right;
  const plotHeight = height - pad.top - pad.bottom;
  const xFor = (index: number) => pad.left + (index / Math.max(values.length - 1, 1)) * plotWidth;
  const line = (key: "hr" | "eda", max: number) =>
    values.map((value, index) => `${xFor(index)},${pad.top + plotHeight - (value[key] / max) * plotHeight}`).join(" ");

  return (
    <div className="min-w-0 rounded-xl border border-[#EAECF0] bg-white p-5">
      <div className="mb-4 flex min-w-0 flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-base font-semibold text-[#1D2939]">Analisis Korelasi Fisiologis &amp; Haptic</h3>
          <p className="mt-1 max-w-full text-xs leading-5 text-[#7A7A7A]">
            Perbandingan perubahan HR dan EDA dengan waktu autonomous haptic grounding cue tercatat.
          </p>
        </div>
        <div className="flex shrink-0 gap-1">
          {(["1 Jam", "6 Jam", "24 Jam"] as const).map((option) => (
            <button key={option} type="button" onClick={() => onRangeChange(option)} className={`rounded-lg border px-2 py-1 text-[11px] font-medium ${range === option ? "border-[#4CAF4F] bg-[#4CAF4F] text-white" : "border-[#D0D5DC] text-[#7A7A7A] hover:border-[#4CAF4F]"}`}>
              {option}
            </button>
          ))}
        </div>
      </div>
      <div className="w-full overflow-hidden rounded-lg border border-[#EAECF0] bg-[#F9FAFB] p-2">
        <svg viewBox={`0 0 ${width} ${height}`} className="block h-auto max-h-56 w-full" role="img" aria-label="Grafik korelasi HR, EDA, dan haptic">
          {[0, 1, 2, 3].map((step) => {
            const y = pad.top + (step / 3) * plotHeight;
            const hrValue = 140 * (1 - step / 3);
            const edaValue = 10 * (1 - step / 3);
            return (
              <g key={step}>
                <line x1={pad.left} x2={width - pad.right} y1={y} y2={y} stroke="#D0D5DC" strokeDasharray="4 4" />
                <text x={pad.left - 6} y={y + 3} textAnchor="end" className="fill-[#4CAF4F] text-[9px]">{hrValue.toFixed(0)}</text>
                <text x={width - pad.right + 6} y={y + 3} textAnchor="start" className="fill-[#2194F3] text-[9px]">{edaValue.toFixed(1)}</text>
              </g>
            );
          })}
          <polyline points={line("hr", 140)} fill="none" stroke="#4CAF4F" strokeWidth="2.5" />
          <polyline points={line("eda", 10)} fill="none" stroke="#2194F3" strokeWidth="2.5" />
          {values.map((value, index) => hapticTimes.includes(value.timestamp) ? <line key={`haptic-${value.timestamp}-${index}`} x1={xFor(index)} x2={xFor(index)} y1={pad.top} y2={height - pad.bottom} stroke="#E53835" strokeDasharray="5 4" /> : null)}
          {values.map((value, index) => (
            <g key={`${value.timestamp}-${index}-label`}>
              <text x={xFor(index)} y={height - 10} textAnchor="middle" className="fill-[#7A7A7A] text-[10px]">{value.timestamp}</text>
              <title>{`${value.timestamp}: HR ${value.hr.toFixed(0)} bpm, EDA ${value.eda.toFixed(1)} μS`}</title>
            </g>
          ))}
        </svg>
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-xs text-[#7A7A7A]">
        <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-[#4CAF4F]" />HR (BPM)</span>
        <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-[#2194F3]" />EDA (μS)</span>
        <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-[#E53835]" />Haptic</span>
      </div>
    </div>
  );
}
