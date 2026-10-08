"use client";

import { DeviceTable } from "@/src/components/features/perangkat/table-perangkat";
import { ManagementListPage } from "@/src/components/management/management-list-page";
import { mockDevices } from "@/src/data/management-mock-data";
import { useMemo } from "react";
import type { ManagementFilter } from "@/src/components/management/management-toolbar";

export default function Page() {
  const filters: ManagementFilter[] = useMemo(() => [{ key: "posko", label: "Filter Posko", options: [{ value: "all", label: "Semua Posko" }, ...Array.from(new Set(mockDevices.map((row) => row.poskoId))).map((value) => ({ value, label: value }))] }, { key: "status", label: "Status Perangkat", options: [{ value: "all", label: "Semua Status" }, { value: "Aktif", label: "Aktif" }, { value: "Tidak Aktif", label: "Tidak Aktif" }] }], []);
  return <ManagementListPage title="Manajemen Perangkat SUAKA" addLabel="Tambah Perangkat" addHref="/perangkat/new" rows={mockDevices} filters={filters} getSearchText={(row) => `${row.macAddress} ${row.survivorName}`} getFilterValue={(row, key) => key === "posko" ? row.poskoId : row.status === "running" || row.status === "calibrating" ? "Aktif" : "Tidak Aktif"} table={(rows, onDelete, footer) => <DeviceTable rows={rows} onDelete={onDelete} footer={footer} />} />;
}
