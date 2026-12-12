"use client";

import {
  ManagementTable,
  StatusBadge,
  deviceStatusLabel,
} from "@/src/components/management/management-table";
import type { MockDevice } from "@/src/data/management-mock-data";
import type { ReactNode } from "react";

export type DeviceTableRow = MockDevice;

export function DeviceTable({
  rows,
  onDelete,
  footer,
}: {
  rows: MockDevice[];
  onDelete: (row: MockDevice) => void;
  footer?: ReactNode;
}) {
  return (
    <ManagementTable
      title="Daftar Perangkat"
      rows={rows}
      editBasePath="/perangkat"
      onDelete={onDelete}
      footer={footer}
      columns={[
        {
          header: "MAC Address",
          mobileClassName: "col-span-2",
          render: (row) => (
            <span className="font-medium">{row.macAddress}</span>
          ),
        },
        { header: "Penyintas", render: (row) => row.survivorName },
        {
          header: "Posko",
          render: (row) => (
            <span className="text-suaka-text-muted">{row.poskoId}</span>
          ),
        },
        {
          header: "Status Perangkat",
          align: "center",
          render: (row) => (
            <div className="flex w-full justify-center">
              <StatusBadge
                status={deviceStatusLabel(row.status)}
                variant="inline"
              />
            </div>
          ),
        },
        {
          header: "Battery",
          align: "center",
          render: (row) => (
            <span className="tabular-nums">{row.batteryPercentage}%</span>
          ),
        },
        {
          header: "Terakhir Terhubung",
          mobileClassName: "col-span-2",
          align: "center",
          render: (row) =>
            row.lastSync
              ? new Intl.DateTimeFormat("id-ID", {
                  hour: "2-digit",
                  minute: "2-digit",
                  timeZone: "Asia/Jakarta",
                }).format(new Date(row.lastSync))
              : "Belum tersedia",
        },
      ]}
    />
  );
}
