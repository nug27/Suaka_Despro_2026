"use client";
import { ManagementTable } from "@/src/components/management/management-table";
import type { MockPosko } from "@/src/data/management-mock-data";
import type { ReactNode } from "react";
export function LokasiTable({ rows, onDelete, footer, canManage = true }: { rows: MockPosko[]; onDelete: (row: MockPosko) => void; footer?: ReactNode; canManage?: boolean }) {
  return <ManagementTable canManage={canManage} title="Daftar Posko" rows={rows} editBasePath="/lokasi" onDelete={onDelete} columns={[
    { header: "ID / Kode Posko", render: (row) => <span className="font-medium">{row.name}</span> },
    { header: "Alamat", render: (row) => row.address, mobileClassName: "col-span-2" },
    { header: "Koordinator", render: (row) => row.coordinatorName || "-" },
    { header: "Hotline", render: (row) => row.hotline },
  ]} footer={footer} />;
}
