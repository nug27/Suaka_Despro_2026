"use client";

import { LokasiTable } from "@/src/components/features/lokasi/table-lokasi";
import { ManagementListPage } from "@/src/components/management/management-list-page";
import { mockPosko } from "@/src/data/management-mock-data";
export default function Page() {
  return (
    <ManagementListPage
      title="Manajemen Posko"
      addLabel="Tambah Posko"
      addHref="/lokasi/new"
      rows={mockPosko}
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
