import { Pagination } from "@/src/components/ui/pagination";
import { StatusBadge } from "@/src/components/ui/status-badge";
import { TelemetryMobileRow } from "./telemetry-mobile-row";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/src/components/ui/table";

export interface TelemetryTableRow {
  id: string;
  recordedAt: string;
  avgHrBpm: number | null;
  avgEdaUs: number | null;
  avgTempC: number | null;
  stressPrediction: 0 | 1 | null;
  haptic?: { id: string };
}

interface TelemetryTableProps {
  rows: TelemetryTableRow[];
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onPrev: () => void;
  onNext: () => void;
}

export function TelemetryTable({
  rows,
  currentPage,
  totalPages,
  onPageChange,
  onPrev,
  onNext,
}: TelemetryTableProps) {
  return (
    <div>
      {rows.length > 0 ? (
        <>
          <div className="hidden overflow-x-auto md:block">
            <Table className="min-w-[720px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Waktu</TableHead>
                  <TableHead align="center">HR (BPM)</TableHead>
                  <TableHead align="center">EDA (μS)</TableHead>
                  <TableHead align="center">Suhu (°C)</TableHead>
                  <TableHead align="center">Status Fisiologis</TableHead>
                  <TableHead align="center">Haptic</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id} className="hover:bg-slate-50">
                    <TableCell className="whitespace-nowrap font-medium">
                      {new Date(row.recordedAt).toLocaleString("id-ID", {
                        day: "2-digit",
                        month: "2-digit",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </TableCell>
                    <TableCell align="center" className="tabular-nums">{row.avgHrBpm ?? "-"}</TableCell>
                    <TableCell align="center" className="tabular-nums">{row.avgEdaUs ?? "-"}</TableCell>
                    <TableCell align="center" className="tabular-nums">{row.avgTempC ?? "-"}</TableCell>
                    <TableCell align="center">
                      <StatusBadge status={row.stressPrediction === null ? "No Data" : row.stressPrediction === 1 ? "Stress" : "Normal"} />
                    </TableCell>
                    <TableCell align="center">
                      {row.haptic ? <StatusBadge status="Aktif" variant="inline" /> : <span className="text-sm text-suaka-text-muted">—</span>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="divide-y divide-suaka-border md:hidden">
            {rows.map((row) => (
              <TelemetryMobileRow key={row.id} row={row} />
            ))}
          </div>
        </>
      ) : (
        <div className="flex min-h-64 flex-col items-center justify-center border-t border-suaka-border px-6 text-center">
          <p className="font-display text-base font-semibold text-suaka-text-main">No Data</p>
          <p className="mt-1 text-sm text-suaka-text-muted">Belum ada data telemetri.</p>
        </div>
      )}
      {rows.length > 0 && totalPages > 1 && (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={onPageChange}
          onPrev={onPrev}
          onNext={onNext}
        />
      )}
    </div>
  );
}
