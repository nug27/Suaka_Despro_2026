"use client";

import { useEffect, useState } from "react";
import { LokasiTable } from "@/src/components/features/lokasi/table-lokasi";
import { ManagementListPage } from "@/src/components/management/management-list-page";
import { type MockPosko } from "@/src/data/management-mock-data";
import { useAuth } from "@/src/components/auth/auth-provider";
import { apiRequest } from "@/src/lib/api";

export default function Page() {
  const { user } = useAuth();
  const canManage = user?.role === "admin";
  const [rows, setRows] = useState<MockPosko[]>([]);

  useEffect(() => {
    apiRequest("/staff/posko")
      .then((res) => {
        if (res?.success && Array.isArray(res.data)) {
          setRows(
            res.data.map((item: any) => ({
              id: item.id,
              name: item.camp_id,
              address: item.camp_address,
              coordinatorId: item.staff_coordinator_id || "-",
              coordinatorName: item.coordinator_name || "-",
              hotline: item.hotline || "-",
            }))
          );
        }
      })
      .catch((err) => console.error("Gagal memuat data lokasi:", err));
  }, []);

  return (
    <ManagementListPage
      canManage={canManage}
      title="Manajemen Posko"
      addLabel="Tambah Posko"
      addHref="/lokasi/new"
      rows={rows}
      showReset={false}
      getSearchText={(row) =>
        `${row.id} ${row.name} ${row.address} ${row.coordinatorName || ""}`
      }
      table={(rows, onDelete, footer) => (
        <LokasiTable canManage={canManage} rows={rows} onDelete={onDelete} footer={footer} />
      )}
    />
  );
}
