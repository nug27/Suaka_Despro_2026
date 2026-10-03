import { Edit, Eye, Search, Funnel, Trash } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { InputField } from "@/src/components/ui/input-field";
import { Pagination } from "@/src/components/ui/pagination";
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

const survivorRows = [
  {
    no: 1,
    name: "Rina Sari",
    posko: "Posko Utara",
    deviceStatus: "Aktif",
    physiologicStatus: "Normal",
    updatedAt: "2026-10-02 08:15",
  },
  {
    no: 2,
    name: "Budi Hartono",
    posko: "Posko Selatan",
    deviceStatus: "Tidak Aktif",
    physiologicStatus: "Stress",
    updatedAt: "2026-10-02 07:40",
  },
  {
    no: 3,
    name: "Nina Pratiwi",
    posko: "Posko Tengah",
    deviceStatus: "Aktif",
    physiologicStatus: "Normal",
    updatedAt: "2026-10-02 06:10",
  },
];

export default function PenyintasPage() {
  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      <div className="space-y-6">
        <h1 className="text-4xl font-bold text-[#1D2939]">
          Manajemen Penyintas SUAKA
        </h1>

        <section className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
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
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-4">
            <Button variant="outline" className="flex items-center gap-2 px-4">
              <Funnel className="h-4 w-4" />
              Filter
            </Button>
            <Button variant="secondary">Tambah +</Button>
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border border-[#D0D5DD] bg-white">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>No.</TableHead>
                <TableHead>Nama Penyintas</TableHead>
                <TableHead>Posko</TableHead>
                <TableHead>Status Perangkat</TableHead>
                <TableHead>Status Fisiologis</TableHead>
                <TableHead>Last Updated</TableHead>
                <TableHead className="text-center">Aksi</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {survivorRows.map((row) => (
                <TableRow key={row.no}>
                  <TableCell>{row.no}</TableCell>
                  <TableCell>{row.name}</TableCell>
                  <TableCell>{row.posko}</TableCell>
                  <TableCell>
                    <StatusBadge status={row.deviceStatus} />
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={row.physiologicStatus} />
                  </TableCell>
                  <TableCell>{row.updatedAt}</TableCell>
                  <TableActionCell>
                    <button
                      type="button"
                      aria-label={`Edit ${row.name}`}
                      className="text-[#1D2939] transition-colors hover:text-[#4CAF4F]"
                    >
                      <Edit className="h-5 w-5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Hapus ${row.name}`}
                      className="text-[#1D2939] transition-colors hover:text-[#E53835]"
                    >
                      <Trash className="h-5 w-5" />
                    </button>
                  </TableActionCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination currentPage={1} totalPages={10} />
        </section>
      </div>
    </div>
  );
}
