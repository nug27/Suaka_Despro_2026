"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { MoreVertical, Eye, Edit, Trash2 } from "lucide-react";
import { StatusBadge } from "@/src/components/ui/status-badge";
import {
  Table,
  TableActionCell,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/src/components/ui/table";

export interface SurvivorTableRow {
  id: string;
  name: string;
  posko: string;
  deviceStatus: "Aktif" | "Tidak Aktif";
  physiologicalStatus: "Normal" | "Stress" | "No Data";
  lastSyncAt: string | null;
}

interface SurvivorTableProps {
  rows: SurvivorTableRow[];
  totalRows: number;
  startItem: number;
  endItem: number;
  isLoading?: boolean;
  title?: string;
  footer?: ReactNode;
  managementActions?: boolean;
  onDelete?: (row: SurvivorTableRow) => void;
}

const referenceTime = new Date("2026-10-06T14:40:00+07:00").getTime();

function LastConnected({ lastSyncAt }: { lastSyncAt: string | null }) {
  if (!lastSyncAt) {
    return (
      <span className="text-sm text-suaka-text-muted">Belum tersedia</span>
    );
  }
  const clockTime = new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Asia/Jakarta",
  }).format(new Date(lastSyncAt));
  const minutes = Math.max(
    0,
    Math.floor((referenceTime - new Date(lastSyncAt).getTime()) / 60000),
  );
  const relative =
    minutes < 60
      ? `${minutes} menit lalu`
      : `${Math.floor(minutes / 60)} jam lalu`;
  return (
    <div className="leading-tight">
      <p className="text-sm tabular-nums text-suaka-text-main">{clockTime}</p>
      <p className="mt-1 text-xs text-suaka-text-muted">{relative}</p>
    </div>
  );
}

function ActionMenu({
  row,
  managementActions,
  onDelete,
}: {
  row: SurvivorTableRow;
  managementActions: boolean;
  onDelete?: (row: SurvivorTableRow) => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  return (
    <div ref={containerRef} className="relative flex justify-center">
      <button
        type="button"
        aria-label={`Aksi untuk ${row.name}`}
        aria-expanded={open}
        title="Buka menu aksi"
        onClick={() => setOpen((value) => !value)}
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-suaka-text-muted hover:bg-suaka-badge-gray hover:text-suaka-text-main focus:outline-none focus:ring-2 focus:ring-suaka-primary/25"
      >
        <MoreVertical className="h-4 w-4" />
      </button>
      {open ? (
        <div className="absolute right-0 top-10 z-20 min-w-32 overflow-hidden rounded-lg border border-suaka-border bg-suaka-surface p-1 text-left shadow-[0_12px_24px_rgba(29,41,57,0.12)]">
          <Link
            href={`/penyintas/${row.id}`}
            onClick={() => setOpen(false)}
            className="flex items-center gap-2 rounded-md px-3 py-2.5 text-sm text-suaka-text-main hover:bg-suaka-badge-gray"
          >
            <Eye className="h-4 w-4" /> Lihat
          </Link>
          {managementActions ? (
            <>
              <Link
                href={`/penyintas/${row.id}/edit`}
                onClick={() => setOpen(false)}
                className="flex items-center gap-2 rounded-md px-3 py-2.5 text-sm text-suaka-text-main hover:bg-suaka-badge-gray"
              >
                <Edit className="h-4 w-4" /> Edit
              </Link>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onDelete?.(row);
                }}
                className="flex w-full items-center gap-2 rounded-md px-3 py-2.5 text-sm text-suaka-error hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" /> Hapus
              </button>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="px-6 py-14 text-center">
      <h3 className="font-display text-base font-semibold text-suaka-text-main">
        Data tidak ditemukan
      </h3>
      <p className="mt-1 text-sm text-suaka-text-muted">
        Ubah kata pencarian atau filter untuk melihat data lain.
      </p>
    </div>
  );
}

export function SurvivorTable({
  rows,
  totalRows,
  startItem,
  endItem,
  isLoading = false,
  title = "Daftar Penyintas",
  footer,
  managementActions = false,
  onDelete,
}: SurvivorTableProps) {
  return (
    <section
      aria-labelledby="survivor-table-title"
      className="overflow-hidden rounded-xl border border-suaka-border bg-suaka-surface shadow-soft"
    >
      <div className="flex items-center justify-between gap-4 border-b border-suaka-border px-4 py-4 sm:px-5">
        <h2
          id="survivor-table-title"
          className="font-display text-lg font-semibold text-suaka-text-main"
        >
          {title}
        </h2>
        <span className="shrink-0 text-xs tabular-nums text-suaka-text-muted">
          {isLoading
            ? "Memuat data..."
            : totalRows === 0
              ? "0 data"
              : `Menampilkan ${startItem}–${endItem} dari ${totalRows} data`}
        </span>
      </div>
      {isLoading ? (
        <div className="space-y-3 p-6" aria-label="Memuat data Penyintas">
          {Array.from({ length: 5 }, (_, index) => (
            <div
              key={index}
              className="h-10 animate-pulse rounded bg-slate-100"
            />
          ))}
        </div>
      ) : totalRows === 0 ? (
        <EmptyState />
      ) : (
        <>
          <div className="hidden overflow-x-auto md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nama Penyintas</TableHead>
                  <TableHead>Posko</TableHead>
                  <TableHead align="center">Status Perangkat</TableHead>
                  <TableHead align="center">Status Fisiologis</TableHead>
                  <TableHead align="center">Terakhir Terhubung</TableHead>
                  <TableHead align="center">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id} className="h-16 hover:bg-slate-50">
                    <TableCell className="font-medium">{row.name}</TableCell>
                    <TableCell className="text-suaka-text-muted">
                      {row.posko}
                    </TableCell>
                    <TableCell align="center">
                      <div className="flex justify-center">
                        <StatusBadge
                          status={row.deviceStatus}
                          variant="inline"
                        />
                      </div>
                    </TableCell>
                    <TableCell align="center">
                      <div className="flex justify-center">
                        <StatusBadge
                          status={row.physiologicalStatus}
                          variant="inline"
                        />
                      </div>
                    </TableCell>
                    <TableCell align="center">
                      <div className="flex justify-center">
                        <LastConnected lastSyncAt={row.lastSyncAt} />
                      </div>
                    </TableCell>
                    <TableActionCell>
                      <ActionMenu
                        row={row}
                        managementActions={managementActions}
                        onDelete={onDelete}
                      />
                    </TableActionCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="divide-y divide-suaka-border md:hidden">
            {rows.map((row) => (
              <article key={row.id} className="space-y-4 p-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-semibold text-suaka-text-main">
                      {row.name}
                    </h3>
                    <p className="mt-1 text-xs text-suaka-text-muted">
                      {row.posko}
                    </p>
                  </div>
                  <ActionMenu
                    row={row}
                    managementActions={managementActions}
                    onDelete={onDelete}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="mb-1 text-[11px] uppercase tracking-[0.08em] text-suaka-text-muted">
                      Perangkat
                    </p>
                    <StatusBadge status={row.deviceStatus} variant="inline" />
                  </div>
                  <div>
                    <p className="mb-1 text-[11px] uppercase tracking-[0.08em] text-suaka-text-muted">
                      Fisiologis
                    </p>
                    <StatusBadge
                      status={row.physiologicalStatus}
                      variant="inline"
                    />
                  </div>
                </div>
                <LastConnected lastSyncAt={row.lastSyncAt} />
              </article>
            ))}
          </div>
        </>
      )}
      {!isLoading && totalRows > 0 ? footer : null}
    </section>
  );
}

export default SurvivorTable;
