import { Eye, Search, Funnel } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { InputField } from "@/src/components/ui/input-field";
import { StatusBadge } from "@/src/components/ui/status-badge";
import {
  Table,
  TableActionCell,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/src/components/ui/table";
import { StatCard } from "@/src/components/dashboard/stat-card";
import { Pagination } from "@/src/components/ui/pagination";

const metrics: Array<{
  title: string;
  value: string;
  miniItems?: Array<{
    label: string;
    value: number;
    tone: "success" | "danger";
  }>;
}> = [
  {
    title: "TOTAL PENYINTAS",
    value: "1,234",
  },
  {
    title: "TOTAL PERANGKAT",
    value: "1,234",
    miniItems: [
      { label: "Aktif", value: 892, tone: "success" },
      { label: "Tidak Aktif", value: 224, tone: "danger" },
    ],
  },
  {
    title: "TOTAL STAFF POSKO",
    value: "45",
  },
  {
    title: "TOTAL POSKO",
    value: "12",
  },
];

const rows = [
  { name: "Rina Sari", posko: "Posko Utara", status: "Aktif" },
  { name: "Budi Hartono", posko: "Posko Selatan", status: "Stress" },
  { name: "Nina Pratiwi", posko: "Posko Tengah", status: "Tidak Aktif" },
];

export default function DashboardPage() {
  return (
    <div className="space-y-8">
      <h1 className="text-4xl font-bold text-[#1D2939]">Dashboard</h1>
      <section className="grid gap-6 xl:grid-cols-2">
        {metrics.map((metric) => (
          <StatCard
            key={metric.title}
            title={metric.title}
            value={metric.value}
            miniItems={metric.miniItems}
          />
        ))}
      </section>

      <section className="rounded-xl border border-[#D0D5DD] bg-white p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="max-w-md flex-1">
            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A7A7A]" />
              <InputField
                aria-label="Cari penyintas"
                placeholder="Cari penyintas..."
                className="pl-11"
              />
            </div>
          </div>

          <Button variant="outline" className="flex items-center gap-2 px-4">
            <Funnel className="h-4 w-4" />
            Filter
          </Button>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-[#D0D5DD] bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nama Penyintas</TableHead>
              <TableHead>Posko</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-center">Aksi</TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.name}>
                <TableCell>{row.name}</TableCell>
                <TableCell>{row.posko}</TableCell>
                <TableCell>
                  <StatusBadge status={row.status} />
                </TableCell>
                <TableActionCell>
                  <button
                    type="button"
                    aria-label={`Lihat ${row.name}`}
                    className="text-[#1D2939] transition-colors hover:text-[#4CAF4F]"
                  >
                    <Eye className="h-5 w-5" />
                  </button>
                </TableActionCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Pagination currentPage={1} totalPages={10} />
      </section>
    </div>
  );
}
