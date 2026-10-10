"use client";

import { StaffTable } from "@/src/components/features/staff/table-staff";
import { ManagementListPage } from "@/src/components/management/management-list-page";
import { mockStaff } from "@/src/data/management-mock-data";
import type { ManagementFilter } from "@/src/components/management/management-toolbar";
export default function Page() {
  const filters: ManagementFilter[] = [
    {
      key: "role",
      label: "Filter Role",
      options: [
        { value: "all", label: "Semua Role" },
        { value: "admin", label: "Admin" },
        { value: "nakes", label: "Nakes" },
      ],
    },
    {
      key: "posko",
      label: "Filter Posko",
      options: [
        { value: "all", label: "Semua Posko" },
        ...Array.from(new Set(mockStaff.map((row) => row.poskoId))).map(
          (value) => ({ value, label: value }),
        ),
      ],
    },
  ];
  return (
    <ManagementListPage
      title="Manajemen Staff Posko"
      addLabel="Tambah Staff"
      addHref="/staff/new"
      rows={mockStaff}
      filters={filters}
      getSearchText={(row) => `${row.fullName} ${row.email}`}
      getFilterValue={(row, key) => (key === "role" ? row.role : row.poskoId)}
      table={(rows, onDelete, footer) => (
        <StaffTable rows={rows} onDelete={onDelete} footer={footer} />
      )}
    />
  );
}
