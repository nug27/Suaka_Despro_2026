"use client";

import { useEffect, useState } from "react";
import { StaffTable } from "@/src/components/features/staff/table-staff";
import { ManagementListPage } from "@/src/components/management/management-list-page";
import { type MockStaff } from "@/src/data/management-mock-data";
import type { ManagementFilter } from "@/src/components/management/management-toolbar";
import { useAuth } from "@/src/components/auth/auth-provider";
import { apiRequest } from "@/src/lib/api";

export default function Page() {
  const { user } = useAuth();
  const canManage = user?.role === "admin";
  const [rows, setRows] = useState<MockStaff[]>([]);

  useEffect(() => {
    apiRequest("/staff")
      .then((res) => {
        if (res?.success && Array.isArray(res.data)) {
          setRows(
            res.data.map((item: any) => ({
              id: item.id,
              fullName: item.full_name,
              role: item.role,
              email: item.email || "",
              contactNumber: item.contact_number || "",
              currentAddress: item.current_address || "",
              poskoId: item.posko?.camp_id || item.posko_id || "-",
            }))
          );
        }
      })
      .catch((err) => console.error("Gagal memuat data staff:", err));
  }, []);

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
        ...Array.from(new Set(rows.map((row) => row.poskoId))).map(
          (value) => ({ value, label: value }),
        ),
      ],
    },
  ];

  return (
    <ManagementListPage
      canManage={canManage}
      title="Manajemen Staff Posko"
      addLabel="Tambah Staff"
      addHref="/staff/new"
      rows={rows}
      filters={filters}
      getSearchText={(row) => `${row.fullName} ${row.email}`}
      getFilterValue={(row, key) => (key === "role" ? row.role : row.poskoId)}
      table={(rows, onDelete, footer) => (
        <StaffTable canManage={canManage} rows={rows} onDelete={onDelete} footer={footer} />
      )}
    />
  );
}
