import type { ReactNode } from "react";
import type {
  DashboardSurvivor,
  DeviceStatus,
  PhysiologicalStatus,
} from "@/src/data/dashboard-mock-data";
import {
  SurvivorTable,
  type SurvivorTableRow,
} from "@/src/components/features/penyintas/survivor-table";

export interface DashboardTableRow extends DashboardSurvivor {
  deviceStatus: DeviceStatus;
  physiologicalStatus: PhysiologicalStatus;
}

interface DashboardTableProps {
  rows: DashboardTableRow[];
  totalFilteredRows: number;
  startItem: number;
  endItem: number;
  isLoading: boolean;
  footer?: ReactNode;
}

export function DashboardTable({
  rows,
  totalFilteredRows,
  startItem,
  endItem,
  isLoading,
  footer,
}: DashboardTableProps) {
  const tableRows: SurvivorTableRow[] = rows.map((row) => ({
    id: row.id,
    name: row.name,
    posko: row.posko,
    deviceStatus: row.deviceStatus,
    physiologicalStatus: row.physiologicalStatus,
    lastSyncAt: row.lastSyncAt,
  }));

  return (
    <SurvivorTable
      rows={tableRows}
      totalRows={totalFilteredRows}
      startItem={startItem}
      endItem={endItem}
      isLoading={isLoading}
      footer={footer}
    />
  );
}

export default DashboardTable;
