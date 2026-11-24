import type { ReactNode } from "react";
import { StatusBadge } from "@/src/components/ui/status-badge";
import type { TelemetryTableRow } from "./table-telemetry";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="mb-1 text-[11px] uppercase tracking-[0.08em] text-suaka-text-muted">
        {label}
      </p>
      <div className="text-sm text-suaka-text-main">{children}</div>
    </div>
  );
}

export function TelemetryMobileRow({ row }: { row: TelemetryTableRow }) {
  return (
    <article className="space-y-4 p-4">
      <div>
        <h3 className="text-sm font-semibold tabular-nums text-suaka-text-main">
          {new Date(row.recordedAt).toLocaleString("id-ID", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          })}
        </h3>
        <p className="mt-1 text-xs text-suaka-text-muted">Waktu telemetri</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Field label="HR (BPM)">
          <span className="font-medium tabular-nums">{row.avgHrBpm ?? "-"}</span>
        </Field>
        <Field label="EDA (μS)">
          <span className="font-medium tabular-nums">{row.avgEdaUs ?? "-"}</span>
        </Field>
        <Field label="Suhu (°C)">
          <span className="font-medium tabular-nums">{row.avgTempC ?? "-"}</span>
        </Field>
        <Field label="Status Fisiologis">
          <StatusBadge
            status={row.stressPrediction === null ? "No Data" : row.stressPrediction === 1 ? "Stress" : "Normal"}
            variant="inline"
          />
        </Field>
      </div>

      <Field label="Haptic">
        {row.haptic ? (
          <StatusBadge status="Aktif" variant="inline" />
        ) : (
          <span className="text-sm text-suaka-text-muted">—</span>
        )}
      </Field>
    </article>
  );
}
