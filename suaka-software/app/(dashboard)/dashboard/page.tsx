"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Pagination } from "@/src/components/ui/pagination";
import { StatCard } from "@/src/components/dashboard/stat-card";
import { Button } from "@/src/components/ui/button";
import { apiRequest } from "@/src/lib/api";
import {
  getDeviceStatus,
  getPhysiologicalStatus,
  isWithinDataRange,
  type DashboardSurvivor,
  type PhysiologicalStatus,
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

type DashboardStats = { totalDevices: number; activeDevices: number; inactiveDevices: number; totalStaff: number; totalPosko: number };
type DashboardItem = {
  id: string; name: string; posko: string;
  device: { currentStatus: DashboardSurvivor["deviceSystemStatus"]; isOnline: boolean; lastSync: string | null } | null;
  telemetry: { recordedAt: string; stressPrediction: 0 | 1 | null } | null;
};

export default function DashboardPage() {
  const [filters, setFilters] = useState<DashboardFilterValues>(initialFilters);
  const [currentPage, setCurrentPage] = useState(1);
  const [dashboardSurvivors, setDashboardSurvivors] = useState<DashboardSurvivor[]>([]);
  const [poskoList, setPoskoList] = useState<Array<{ camp_id: string }>>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let inFlight = false;
    async function load() {
      if (inFlight) return;
      inFlight = true;
      setIsLoading(true);
      try {
        const [res, poskoResult] = await Promise.all([
          apiRequest("/dashboard", { signal: controller.signal, cache: "no-store" }),
          apiRequest("/staff/posko", { signal: controller.signal, cache: "no-store" }),
        ]);
        if (!res?.success || !Array.isArray(res.data) || !res.stats || !["totalDevices", "activeDevices", "inactiveDevices", "totalStaff", "totalPosko"].every((key) => Number.isInteger(res.stats[key]) && res.stats[key] >= 0)) throw new Error("Data ringkasan dashboard tidak lengkap. Pastikan backend menggunakan versi terbaru.");
        if (!poskoResult?.success || !Array.isArray(poskoResult.data)) throw new Error("Data Posko tidak lengkap. Pastikan backend menggunakan versi terbaru.");
        if (controller.signal.aborted) return;
        setPoskoList(poskoResult.data);
        setDashboardSurvivors(res.data.map((item: DashboardItem) => ({
          id: item.id,
          name: item.name,
          posko: item.posko,
          deviceSystemStatus: item.device?.isOnline ? item.device.currentStatus : "offline",
          lastSyncAt: item.device?.lastSync || item.telemetry?.recordedAt || null,
          telemetryRecordedAt: item.telemetry?.recordedAt ?? null,
          stressPrediction: item.telemetry?.stressPrediction ?? null,
        })));
        setStats(res.stats);
        setUpdatedAt(Date.now());
        setError("");
      } catch (err) {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Gagal memuat dashboard.");
      } finally {
        inFlight = false;
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }
    void load();
    const timer = window.setInterval(() => { void load(); }, 30000);
    const onFocus = () => { void load(); };
    window.addEventListener("focus", onFocus);
    return () => { controller.abort(); window.clearInterval(timer); window.removeEventListener("focus", onFocus); };
  }, [refreshKey]);

  const rows = useMemo<DashboardTableRow[]>(
    () =>
      dashboardSurvivors.map((survivor) => ({
        ...survivor,
        deviceStatus: getDeviceStatus(survivor.deviceSystemStatus),
        physiologicalStatus: getPhysiologicalStatus(survivor, updatedAt ?? Date.now()),
      })),
    [dashboardSurvivors, updatedAt],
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
        updatedAt ?? Date.now(),
      );

      return (
        matchesQuery &&
        matchesPosko &&
        matchesDeviceStatus &&
        matchesPhysiologicalStatus &&
        matchesDataRange
      );
    });
  }, [filters, rows, updatedAt]);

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

    return [
      {
        title: "TOTAL PENYINTAS",
        value: stats ? rows.length : "-",
        actionHref: "/penyintas",
        miniItems: [
          {
            value: stats ? physiologicalCounts.Normal : "-",
            label: "Normal",
            tone: "success" as const,
          },
          {
            value: stats ? physiologicalCounts.Stress : "-",
            label: "Stress",
            tone: "danger" as const,
          },
          {
            value: stats ? physiologicalCounts["No Data"] : "-",
            label: "No Data",
            tone: "neutral" as const,
          },
        ],
      },
      {
        title: "TOTAL PERANGKAT",
        value: stats?.totalDevices ?? "-",
        actionHref: "/perangkat",
        miniItems: [
          {
            value: stats?.activeDevices ?? "-",
            label: "Aktif",
            tone: "success" as const,
          },
          {
            value: stats?.inactiveDevices ?? "-",
            label: "Tidak Aktif",
            tone: "neutral" as const,
          },
        ],
      },
      {
        title: "TOTAL STAFF POSKO",
        value: stats?.totalStaff ?? "-",
        actionHref: "/staff",
      },
      {
        title: "TOTAL POSKO",
        value: stats?.totalPosko ?? "-",
        actionHref: "/lokasi",
      },
    ];
  }, [stats, rows]);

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
        <header className="flex flex-wrap items-center justify-between gap-3 py-1 sm:py-2">
          <h1 className="font-display text-4xl font-bold tracking-[-0.02em] text-suaka-text-main">
            Dashboard
          </h1>
          <div className="flex flex-wrap items-center gap-3">
            <p role="status" className="text-sm text-suaka-text-muted">{isLoading ? "Memuat data..." : updatedAt ? `Diperbarui ${new Date(updatedAt).toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", second: "2-digit" })} WIB | otomatis setiap 30 detik` : "Data belum tersedia"}</p>
            <Button variant="outline" disabled={isLoading} onClick={() => setRefreshKey((key) => key + 1)}>Muat ulang</Button>
          </div>
        </header>
        {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}{updatedAt ? " Menampilkan data dari pembaruan terakhir." : " Belum ada data yang berhasil dimuat."}</div>}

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
          isLoading={isLoading && updatedAt === null}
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
