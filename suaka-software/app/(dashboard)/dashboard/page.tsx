"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Pagination } from "@/src/components/ui/pagination";
import { StatCard } from "@/src/components/dashboard/stat-card";
import { apiRequest } from "@/src/lib/api";
import {
  dashboardMockMeta,
  dashboardMockSurvivors,
  getDeviceStatus,
  getPhysiologicalStatus,
  isWithinDataRange,
  type DashboardSurvivor,
  type DeviceStatus,
  type PhysiologicalStatus,
  USE_DASHBOARD_MOCK_DATA,
} from "@/src/data/dashboard-mock-data";
import {
  DashboardFilters,
  type DashboardFilterValues,
} from "@/src/components/features/dashboard/dashboard-filters";
import {
  DashboardTable,
  type DashboardTableRow,
} from "@/src/components/features/dashboard/dashboard-table";

const ITEMS_PER_PAGE = 10;

const initialFilters: DashboardFilterValues = {
  query: "",
  posko: "all",
  deviceStatus: "all",
  physiologicalStatus: "all",
  dataRange: "all",
};

export default function DashboardPage() {
  const [filters, setFilters] = useState<DashboardFilterValues>(initialFilters);
  const [currentPage, setCurrentPage] = useState(1);
  const [dashboardSurvivors, setDashboardSurvivors] = useState<DashboardSurvivor[]>(
    USE_DASHBOARD_MOCK_DATA ? dashboardMockSurvivors : []
  );
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    setIsLoading(true);
    apiRequest("/dashboard")
      .then((res) => {
        if (res?.success && Array.isArray(res.data) && res.data.length > 0) {
          setDashboardSurvivors(
            res.data.map((item: any) => ({
              id: item.id,
              name: item.name,
              posko: item.posko,
              deviceSystemStatus: item.device?.currentStatus || "offline",
              lastSyncAt: item.device?.lastSync || item.telemetry?.recordedAt || null,
              stressPrediction: item.telemetry?.stressPrediction ?? null,
            }))
          );
        }
      })
      .catch((err) => console.error("Gagal memuat API dashboard:", err))
      .finally(() => setIsLoading(false));
  }, []);

  const rows = useMemo<DashboardTableRow[]>(
    () =>
      dashboardSurvivors.map((survivor) => ({
        ...survivor,
        deviceStatus: getDeviceStatus(survivor.deviceSystemStatus),
        physiologicalStatus: getPhysiologicalStatus(survivor),
      })),
    [dashboardSurvivors],
  );

  const poskoOptions = useMemo(
    () => [
      { value: "all", label: "Semua Posko" },
      ...Array.from(new Set(rows.map((row) => row.posko))).map((posko) => ({
        value: posko,
        label: posko,
      })),
    ],
    [rows],
  );

  const filteredRows = useMemo(() => {
    const normalizedQuery = filters.query.trim().toLocaleLowerCase("id-ID");
    return rows.filter((row) => {
      const matchesQuery =
        !normalizedQuery ||
        row.name.toLocaleLowerCase("id-ID").includes(normalizedQuery) ||
        row.posko.toLocaleLowerCase("id-ID").includes(normalizedQuery);
      const matchesPosko =
        filters.posko === "all" || row.posko === filters.posko;
      const matchesDeviceStatus =
        filters.deviceStatus === "all" ||
        row.deviceStatus === filters.deviceStatus;
      const matchesPhysiologicalStatus =
        filters.physiologicalStatus === "all" ||
        row.physiologicalStatus === filters.physiologicalStatus;
      const matchesDataRange = isWithinDataRange(
        row.lastSyncAt,
        filters.dataRange as "all" | "1h" | "24h",
      );

      return (
        matchesQuery &&
        matchesPosko &&
        matchesDeviceStatus &&
        matchesPhysiologicalStatus &&
        matchesDataRange
      );
    });
  }, [filters, rows]);

  const kpis = useMemo(() => {
    const physiologicalCounts = rows.reduce<
      Record<PhysiologicalStatus, number>
    >(
      (counts, row) => {
        counts[row.physiologicalStatus] += 1;
        return counts;
      },
      { Normal: 0, Stress: 0, "No Data": 0 },
    );
    const deviceCounts = rows.reduce<Record<DeviceStatus, number>>(
      (counts, row) => {
        counts[row.deviceStatus] += 1;
        return counts;
      },
      { Aktif: 0, "Tidak Aktif": 0 },
    );

    return [
      {
        title: "TOTAL PENYINTAS",
        value: rows.length,
        actionHref: "/penyintas",
        miniItems: [
          {
            value: physiologicalCounts.Normal,
            label: "Normal",
            tone: "success" as const,
          },
          {
            value: physiologicalCounts.Stress,
            label: "Stress",
            tone: "danger" as const,
          },
          {
            value: physiologicalCounts["No Data"],
            label: "No Data",
            tone: "neutral" as const,
          },
        ],
      },
      {
        title: "TOTAL PERANGKAT",
        value: rows.length,
        actionHref: "/perangkat",
        miniItems: [
          {
            value: deviceCounts.Aktif,
            label: "Aktif",
            tone: "success" as const,
          },
          {
            value: deviceCounts["Tidak Aktif"],
            label: "Tidak Aktif",
            tone: "neutral" as const,
          },
        ],
      },
      {
        title: "TOTAL STAFF POSKO",
        value: dashboardMockMeta.totalStaff,
        actionHref: "/staff",
      },
      {
        title: "TOTAL POSKO",
        value: poskoOptions.length - 1,
        actionHref: "/lokasi",
      },
    ];
  }, [poskoOptions.length, rows]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredRows.length / ITEMS_PER_PAGE),
  );
  const safePage = Math.min(currentPage, totalPages);
  const startItem =
    filteredRows.length === 0 ? 0 : (safePage - 1) * ITEMS_PER_PAGE + 1;
  const endItem = Math.min(safePage * ITEMS_PER_PAGE, filteredRows.length);
  const visibleRows = filteredRows.slice(startItem - 1, endItem);

  const handleFiltersChange = useCallback(
    (nextFilters: DashboardFilterValues) => {
      setFilters(nextFilters);
      setCurrentPage(1);
    },
    [],
  );

  const resetFilters = useCallback(() => {
    setFilters(initialFilters);
    setCurrentPage(1);
  }, []);

  return (
    <div className="relative isolate">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 right-0 -z-10 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(76,175,79,0.07),rgba(33,148,243,0.035)_42%,transparent_70%)] blur-2xl"
      />
      <div className="space-y-6">
        <header className="py-1 sm:py-2">
          <h1 className="font-display text-4xl font-bold tracking-[-0.02em] text-suaka-text-main">
            Dashboard
          </h1>
        </header>

        <section
          aria-label="Ringkasan operasional"
          className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4"
        >
          {kpis.map((metric) => (
            <StatCard key={metric.title} {...metric} />
          ))}
        </section>

        <DashboardFilters
          values={filters}
          poskoOptions={poskoOptions}
          onChange={handleFiltersChange}
          onReset={resetFilters}
        />

        <DashboardTable
          rows={visibleRows}
          totalFilteredRows={filteredRows.length}
          startItem={startItem}
          endItem={endItem}
          isLoading={isLoading}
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
      </div>
    </div>
  );
}
