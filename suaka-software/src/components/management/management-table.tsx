"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Edit, MoreVertical, Trash2 } from "lucide-react";
import {
  Table,
  TableActionCell,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/src/components/ui/table";
import { StatusBadge } from "@/src/components/ui/status-badge";

export interface ManagementColumn<T> {
  header: string;
  render: (row: T) => ReactNode;
  align?: "left" | "center";
  mobileClassName?: string;
}

interface ManagementTableProps<T extends { id: string }> {
  title: string;
  rows: T[];
  columns: ManagementColumn<T>[];
  editBasePath: string;
  onDelete: (row: T) => void;
  footer?: ReactNode;
}

function ActionMenu<T extends { id: string }>({
  row,
  editBasePath,
  onDelete,
}: {
  row: T;
  editBasePath: string;
  onDelete: (row: T) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  return (
    <div ref={ref} className="relative flex justify-center">
      <button
        type="button"
        aria-label="Buka menu aksi"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-suaka-text-muted hover:bg-suaka-badge-gray focus:outline-none focus:ring-2 focus:ring-suaka-primary/25"
      >
        <MoreVertical className="h-4 w-4" />
      </button>
      {open ? (
        <div className="absolute right-0 top-10 z-20 min-w-32 overflow-hidden rounded-lg border border-suaka-border bg-suaka-surface p-1 text-left shadow-[0_12px_24px_rgba(29,41,57,0.12)]">
          <Link
            href={`${editBasePath}/${row.id}/edit`}
            className="flex items-center gap-2 rounded-md px-3 py-2.5 text-sm text-suaka-text-main hover:bg-suaka-badge-gray"
          >
            <Edit className="h-4 w-4" /> Edit
          </Link>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onDelete(row);
            }}
            className="flex w-full items-center gap-2 rounded-md px-3 py-2.5 text-sm text-suaka-error hover:bg-red-50"
          >
            <Trash2 className="h-4 w-4" /> Hapus
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function ManagementTable<T extends { id: string }>({
  title,
  rows,
  columns,
  editBasePath,
  onDelete,
  footer,
}: ManagementTableProps<T>) {
  return (
    <section className="overflow-hidden rounded-xl border border-suaka-border bg-suaka-surface shadow-soft">
      <div className="flex items-center justify-between gap-4 border-b border-suaka-border px-4 py-4 sm:px-5">
        <h2 className="font-display text-lg font-semibold text-suaka-text-main">
          {title}
        </h2>
        <span className="text-xs tabular-nums text-suaka-text-muted">
          {rows.length} data
        </span>
      </div>
      {rows.length === 0 ? (
        <div className="px-6 py-14 text-center">
          <h3 className="font-display text-base font-semibold text-suaka-text-main">
            No Data
          </h3>
          <p className="mt-1 text-sm text-suaka-text-muted">
            Belum ada data untuk ditampilkan.
          </p>
        </div>
      ) : (
        <>
          <div className="hidden overflow-x-auto md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  {columns.map((column) => (
                    <TableHead key={column.header} align={column.align}>
                      {column.header}
                    </TableHead>
                  ))}
                  <TableHead align="center">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id} className="h-16 hover:bg-slate-50">
                    {columns.map((column) => (
                      <TableCell key={column.header} align={column.align}>
                        {column.render(row)}
                      </TableCell>
                    ))}
                    <TableActionCell>
                      <ActionMenu
                        row={row}
                        editBasePath={editBasePath}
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
              <article key={row.id} className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="grid min-w-0 flex-1 grid-cols-2 gap-x-4 gap-y-3">
                    {columns.map((column) => (
                      <div
                        key={column.header}
                        className={column.mobileClassName}
                      >
                        <p className="mb-1 text-[11px] uppercase tracking-[0.08em] text-suaka-text-muted">
                          {column.header}
                        </p>
                        <div className="text-sm text-suaka-text-main">
                          {column.render(row)}
                        </div>
                      </div>
                    ))}
                  </div>
                  <ActionMenu
                    row={row}
                    editBasePath={editBasePath}
                    onDelete={onDelete}
                  />
                </div>
              </article>
            ))}
          </div>
          {footer}
        </>
      )}
    </section>
  );
}

export function deviceStatusLabel(status: string) {
  return status === "running" || status === "calibrating"
    ? "Aktif"
    : "Tidak Aktif";
}
export { StatusBadge };
