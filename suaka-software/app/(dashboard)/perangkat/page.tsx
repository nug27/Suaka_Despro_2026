"use client";

import { useEffect, useMemo, useState } from "react";
import { DeviceTable } from "@/src/components/features/perangkat/table-perangkat";
import { ManagementListPage } from "@/src/components/management/management-list-page";
import { type MockDevice } from "@/src/data/management-mock-data";
import type { ManagementFilter } from "@/src/components/management/management-toolbar";
import { apiRequest } from "@/src/lib/api";

export default function Page() {
  const [rows, setRows] = useState<MockDevice[]>([]);

  useEffect(() => {
    let active = true;
    const load = () => apiRequest("/devices")
      .then((res) => {
        if (active && res?.success && Array.isArray(res.data)) {
          setRows(
            res.data.map((item: any) => ({
              id: item.id,
              macAddress: item.mac_address,
              survivorName: item.survivors?.full_name || "-",
              poskoId: item.posko_id || "-",
              status: item.current_status || "offline",
              batteryPercentage: item.battery_percentage ?? 0,
              lastSync: item.last_sync || null,
            }))
          );
        }
      })
      .catch((err) => console.error("Gagal memuat data perangkat:", err));
    void load();
    const timer = window.setInterval(() => { void load(); }, 30000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  const filters: ManagementFilter[] = useMemo(
    () => [
      {
        key: "posko",
        label: "Filter Posko",
        options: [
          { value: "all", label: "Semua Posko" },
          ...Array.from(new Set(rows.map((row) => row.poskoId))).map((value) => ({
            value,
            label: value,
          })),
        ],
      },
      {
        key: "status",
        label: "Status Perangkat",
        options: [
          { value: "all", label: "Semua Status" },
          { value: "Aktif", label: "Aktif" },
          { value: "Tidak Aktif", label: "Tidak Aktif" },
        ],
      },
    ],
    [rows],
  );

  return (
    <ManagementListPage
      title="Manajemen Perangkat SUAKA"
      addLabel="Tambah Perangkat"
      addHref="/perangkat/new"
      rows={rows}
      filters={filters}
      getSearchText={(row) => `${row.macAddress} ${row.survivorName}`}
      getFilterValue={(row, key) =>
        key === "posko"
          ? row.poskoId
          : row.status !== "offline"
            ? "Aktif"
            : "Tidak Aktif"
      }
      table={(rows, onDelete, footer) => (
        <DeviceTable rows={rows} onDelete={onDelete} footer={footer} />
      )}
    />
  );
}
