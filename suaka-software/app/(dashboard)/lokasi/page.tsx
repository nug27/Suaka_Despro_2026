"use client";

import { useEffect, useState } from "react";
import { LokasiTable } from "@/src/components/features/lokasi/table-lokasi";
import { ManagementListPage } from "@/src/components/management/management-list-page";
import { mockPosko, type MockPosko } from "@/src/data/management-mock-data";
import { apiRequest } from "@/src/lib/api";

export default function Page() {
  const [rows, setRows] = useState<MockPosko[]>(mockPosko);

  useEffect(() => {
    apiRequest("/staff/posko")
      .then((res) => {
        if (res?.success && Array.isArray(res.data) && res.data.length > 0) {
          setRows(
            res.data.map((item: any) => ({
              id: item.camp_id,
              name: item.camp_id,
              address: item.camp_address,
              coordinatorId: item.staff_coordinator_id || "-",
              hotline: item.hotline || "-",
            }))
          );
        }
      })
      .catch((err) => console.error("Gagal memuat data lokasi:", err));
  }, []);

  return (
    <ManagementListPage
      title="Manajemen Posko"
      addLabel="Tambah Posko"
      addHref="/lokasi/new"
      rows={rows}
      showReset={false}
      getSearchText={(row) =>
        `${row.id} ${row.name} ${row.address} ${row.coordinatorId}`
      }
      table={(rows, onDelete, footer) => (
        <LokasiTable rows={rows} onDelete={onDelete} footer={footer} />
      )}
    />
  );
}
