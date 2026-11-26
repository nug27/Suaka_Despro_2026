"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Button } from "@/src/components/ui/button";
import { ConfirmationModal } from "@/src/components/ui/confirmation-modal";
import { Pagination } from "@/src/components/ui/pagination";
import { ManagementToolbar, type ManagementFilter } from "./management-toolbar";
import type { ReactNode } from "react";

const PAGE_SIZE = 8;

export function ManagementListPage<T extends { id: string }>({
  title,
  addLabel,
  addHref,
  rows,
  getSearchText,
  filters = [],
  getFilterValue,
  table,
  showReset = true,
  canManage = true,
}: {
  title: string;
  addLabel: string;
  addHref: string;
  rows: T[];
  getSearchText: (row: T) => string;
  filters?: ManagementFilter[];
  getFilterValue?: (row: T, key: string) => string;
  table: (
    rows: T[],
    onDelete: (row: T) => void,
    footer: ReactNode,
  ) => ReactNode;
  showReset?: boolean;
  canManage?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [filterValues, setFilterValues] = useState<Record<string, string>>(
    Object.fromEntries(filters.map((filter) => [filter.key, "all"])),
  );
  const [currentPage, setCurrentPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<T | null>(null);
  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("id-ID");
    return rows.filter(
      (row) =>
        (!normalized ||
          getSearchText(row).toLocaleLowerCase("id-ID").includes(normalized)) &&
        filters.every(
          (filter) =>
            filterValues[filter.key] === "all" ||
            getFilterValue?.(row, filter.key) === filterValues[filter.key],
        ),
    );
  }, [filterValues, filters, getFilterValue, getSearchText, query, rows]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const visibleRows = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );
  const reset = () => {
    setQuery("");
    setFilterValues(
      Object.fromEntries(filters.map((filter) => [filter.key, "all"])),
    );
    setCurrentPage(1);
  };
  const footer =
    totalPages > 1 ? (
      <Pagination
        currentPage={safePage}
        totalPages={totalPages}
        onPageChange={setCurrentPage}
        onPrev={() => setCurrentPage((page) => Math.max(1, page - 1))}
        onNext={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
      />
    ) : null;
  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 py-1 sm:flex-row sm:items-start sm:justify-between sm:py-2">
        <h1 className="font-display text-4xl font-bold tracking-[-0.02em] text-suaka-text-main">
          {title}
        </h1>
        {canManage && <Link href={addHref}>
          <Button className="w-full sm:w-auto">{addLabel}</Button>
        </Link>}
      </header>
      <ManagementToolbar
        query={query}
        placeholder={
          title.includes("Perangkat")
            ? "Cari perangkat atau penyintas..."
            : title.includes("Staff")
              ? "Cari staff..."
              : "Cari posko..."
        }
        filters={filters}
        values={filterValues}
        onQueryChange={(value) => {
          setQuery(value);
          setCurrentPage(1);
        }}
        onFilterChange={(key, value) => {
          setFilterValues((current) => ({ ...current, [key]: value }));
          setCurrentPage(1);
        }}
        onReset={reset}
        showReset={showReset}
      />
      {table(visibleRows, setDeleteTarget, footer)}
      <ConfirmationModal
        open={deleteTarget !== null}
        title="Hapus data?"
        description="Apakah Anda yakin ingin menghapus data ini? Tindakan ini tidak dapat dibatalkan."
        confirmLabel="Hapus"
        variant="danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => setDeleteTarget(null)}
      />
    </div>
  );
}
