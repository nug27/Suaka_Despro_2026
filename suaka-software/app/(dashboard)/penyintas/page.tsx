"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ConfirmationModal } from "@/src/components/ui/confirmation-modal";
import { Pagination } from "@/src/components/ui/pagination";
import { Button } from "@/src/components/ui/button";
import { apiRequest } from "@/src/lib/api";
import {
  getDeviceStatus,
  getPhysiologicalStatus,
  isWithinDataRange,
  type DashboardSurvivor,
} from "@/src/data/dashboard-mock-data";
import {
  DashboardFilters,
  type DashboardFilterValues,
} from "@/src/components/features/dashboard/dashboard-filters";
import {
  SurvivorTable,
  type SurvivorTableRow,
} from "@/src/components/features/penyintas/survivor-table";

const ITEMS_PER_PAGE = 8;
const initialFilters: DashboardFilterValues = {
  query: "",
  posko: "all",
  deviceStatus: "all",
  physiologicalStatus: "all",
  dataRange: "all",
};

export default function PenyintasPage() {
  const [filters, setFilters] = useState(initialFilters);
  const [currentPage, setCurrentPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<SurvivorTableRow | null>(
    null,
  );
  const [survivors, setSurvivors] = useState<DashboardSurvivor[]>(
    []
  );
  const [poskoList, setPoskoList] = useState<Array<{ camp_id: string }>>([]);

  useEffect(() => {
    let active = true;
    const load = () => Promise.all([apiRequest("/survivors"), apiRequest("/staff/posko")])
      .then(([res, poskoResult]) => {
        if (active && res?.success && Array.isArray(res.data)) {
          if (poskoResult?.success && Array.isArray(poskoResult.data)) setPoskoList(poskoResult.data);
          setSurvivors(
            res.data.map((item: any) => ({
              id: item.id,
              name: item.full_name,
              posko: item.camp_location || "Posko",
              deviceSystemStatus: item.devices?.current_status || "offline",
              lastSyncAt: item.devices?.last_sync || null,
              stressPrediction: null,
            }))
          );
        }
      })
      .catch((err) => console.error("Gagal memuat data penyintas:", err));
    void load();
    const timer = window.setInterval(() => { void load(); }, 30000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  const rows = useMemo(
    () =>
      survivors.map((survivor) => ({
        id: survivor.id,
        name: survivor.name,
        posko: survivor.posko,
        deviceStatus: getDeviceStatus(survivor.deviceSystemStatus),
        physiologicalStatus: getPhysiologicalStatus(survivor),
        lastSyncAt: survivor.lastSyncAt,
      })),
    [survivors],
  );
  const poskoOptions = useMemo(
    () => [
      { value: "all", label: "Semua Posko" },
      ...poskoList.map((posko) => ({
        value: posko.camp_id,
        label: posko.camp_id,
      })),
    ],
    [poskoList],
  );
  const filteredRows = useMemo(() => {
    const query = filters.query.trim().toLocaleLowerCase("id-ID");
    return rows.filter((row) => {
      const matchesQuery =
        !query ||
        row.name.toLocaleLowerCase("id-ID").includes(query) ||
        row.posko.toLocaleLowerCase("id-ID").includes(query);
      return (
        matchesQuery &&
        (filters.posko === "all" || row.posko === filters.posko) &&
        (filters.deviceStatus === "all" ||
          row.deviceStatus === filters.deviceStatus) &&
        (filters.physiologicalStatus === "all" ||
          row.physiologicalStatus === filters.physiologicalStatus) &&
        isWithinDataRange(
          row.lastSyncAt,
          filters.dataRange as "all" | "1h" | "24h",
        )
      );
    });
  }, [filters, rows]);
  const totalPages = Math.max(
    1,
    Math.ceil(filteredRows.length / ITEMS_PER_PAGE),
  );
  const safePage = Math.min(currentPage, totalPages);
  const startItem =
    filteredRows.length === 0 ? 0 : (safePage - 1) * ITEMS_PER_PAGE + 1;
  const endItem = Math.min(safePage * ITEMS_PER_PAGE, filteredRows.length);
  const visibleRows = filteredRows.slice(startItem - 1, endItem);
  const handleFiltersChange = useCallback((next: DashboardFilterValues) => {
    setFilters(next);
    setCurrentPage(1);
  }, []);
  const resetFilters = useCallback(() => {
    setFilters(initialFilters);
    setCurrentPage(1);
  }, []);

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 py-1 sm:flex-row sm:items-start sm:justify-between sm:py-2">
        <h1 className="font-display text-4xl font-bold tracking-[-0.02em] text-suaka-text-main">
          Manajemen Penyintas
        </h1>
        <Link href="/penyintas/form">
          <Button className="w-full sm:w-auto">Tambah Penyintas</Button>
        </Link>
      </header>
      <DashboardFilters
        values={filters}
        poskoOptions={poskoOptions}
        onChange={handleFiltersChange}
        onReset={resetFilters}
      />
      <SurvivorTable
        rows={visibleRows}
        totalRows={filteredRows.length}
        startItem={startItem}
        endItem={endItem}
        managementActions
        onDelete={setDeleteTarget}
        footer={
          totalPages > 1 ? (
            <Pagination
              currentPage={safePage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
              onPrev={() => setCurrentPage((page) => Math.max(1, page - 1))}
              onNext={() =>
                setCurrentPage((page) => Math.min(totalPages, page + 1))
              }
            />
          ) : null
        }
      />
      <ConfirmationModal
        open={deleteTarget !== null}
        title="Hapus Penyintas?"
        description={
          deleteTarget
            ? `Anda yakin ingin menghapus data ${deleteTarget.name}? Tindakan ini tidak dapat dibatalkan.`
            : ""
        }
        confirmLabel="Hapus"
        variant="danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => setDeleteTarget(null)}
      />
    </div>
  );
}
