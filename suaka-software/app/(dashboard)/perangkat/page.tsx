"use client";

import { useEffect, useMemo, useState } from "react";
import { DeviceTable } from "@/src/components/features/perangkat/table-perangkat";
import { ManagementListPage } from "@/src/components/management/management-list-page";
import { type MockDevice } from "@/src/data/management-mock-data";
import type { ManagementFilter } from "@/src/components/management/management-toolbar";
import { apiRequest } from "@/src/lib/api";

export default function Page() {
  const [rows, setRows] = useState<MockDevice[]>([]);
  const [poskoList, setPoskoList] = useState<Array<{ id: string; camp_id: string }>>([]);

  useEffect(() => {
    let active = true;
    const load = () => Promise.all([apiRequest("/devices"), apiRequest("/staff/posko")])
      .then(([res, poskoResult]) => {
        if (active && res?.success && Array.isArray(res.data)) {
          const camps = poskoResult?.success && Array.isArray(poskoResult.data) ? poskoResult.data : [];
          setPoskoList(camps);
          const campNames = new Map(camps.map((item: { id: string; camp_id: string }) => [item.id, item.camp_id]));
          setRows(
            res.data.map((item: any) => ({
              id: item.id,
              macAddress: item.mac_address,
              survivorName: item.survivors?.full_name || "-",
              poskoId: campNames.get(item.posko_id) || item.posko_id || "-",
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
          ...poskoList.map((item) => ({
            value: item.camp_id,
            label: item.camp_id,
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
    [poskoList],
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
