"use client";
import { ManagementTable, StatusBadge } from "@/src/components/management/management-table";
import type { MockStaff } from "@/src/data/management-mock-data";
import type { ReactNode } from "react";
export function StaffTable({ rows, onDelete, footer, canManage = true }: { rows: MockStaff[]; onDelete: (row: MockStaff) => void; footer?: ReactNode; canManage?: boolean }) {
  return <ManagementTable canManage={canManage} title="Daftar Staff Posko" rows={rows} editBasePath="/staff" onDelete={onDelete} columns={[
    { header: "Nama", render: (row) => <span className="font-medium">{row.fullName}</span>, mobileClassName: "col-span-2" },
    { header: "Role", render: (row) => <StatusBadge status={row.role === "admin" ? "Admin" : "Nakes"} variant="badge" showDot={false} /> },
    { header: "Email", render: (row) => row.email },
    { header: "Nomor Kontak", render: (row) => row.contactNumber },
    { header: "Posko", render: (row) => row.poskoId },
  ]} footer={footer} />;
}
