import { Eye } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { InputField } from "@/src/components/ui/input-field";
import { Pagination } from "@/src/components/ui/pagination";
import { SelectField } from "@/src/components/ui/select-field";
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

export default function UIPlayground() {
  return (
    <main className="min-h-screen bg-[#F5F7FA] p-10">
      <div className="mx-auto flex max-w-6xl flex-col gap-10">
        <section className="rounded-xl border border-[#D0D5DD] bg-white p-8">
          <div className="mb-6 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7A7A7A]">
                SUAKA Design System
              </p>
              <h1 className="mt-2 text-3xl font-bold text-[#1D2939]">
                UI Components Playground
              </h1>
            </div>
            <Button variant="primary" size="lg">
              Simpan Data
            </Button>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="flex flex-col gap-4">
              <StatusBadge status="Aktif" />
              <StatusBadge status="Normal" />
              <StatusBadge status="Stress" />
              <StatusBadge status="Tidak Aktif" />
            </div>

            <div className="flex flex-col gap-4">
              <InputField
                label="Nama Lengkap"
                placeholder="Masukkan nama lengkap sesuai KTP/ID"
              />

              <SelectField label="Posko Pendampingan" defaultValue="">
                <option value="" disabled className="text-[#98A2B3]">
                  Pilih posko terdekat
                </option>
                <option value="posko-utara">Posko Utara - Cianjur</option>
                <option value="posko-selatan">Posko Selatan - Cianjur</option>
              </SelectField>
            </div>
          </div>
        </section>

        <section className="grid gap-6 md:grid-cols-3">
          <StatCard
            title="Total Penyintas"
            value={128}
            miniItems={[
              { value: 14, label: "Normal", tone: "success" },
              { value: 9, label: "Stress", tone: "danger" },
            ]}
          />
          <StatCard
            title="Perangkat Aktif"
            value={96}
            miniItems={[
              { value: 12, label: "Aktif", tone: "success" },
              { value: 3, label: "Tidak Aktif", tone: "danger" },
            ]}
          />
        </section>

        <section className="rounded-xl border border-[#D0D5DD] bg-white">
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
              <TableRow>
                <TableCell>Rina Sari</TableCell>
                <TableCell>Posko Utara</TableCell>
                <TableCell>
                  <StatusBadge status="Aktif" />
                </TableCell>
                <TableActionCell>
                  <button
                    type="button"
                    aria-label="View penyintas"
                    className="text-[#1D2939] hover:text-[#4CAF4F]"
                  >
                    <Eye className="h-5 w-5" />
                  </button>
                </TableActionCell>
              </TableRow>

              <TableRow>
                <TableCell>Budi Hartono</TableCell>
                <TableCell>Posko Selatan</TableCell>
                <TableCell>
                  <StatusBadge status="Stress" />
                </TableCell>
                <TableActionCell>
                  <button
                    type="button"
                    aria-label="View penyintas"
                    className="text-[#1D2939] hover:text-[#4CAF4F]"
                  >
                    <Eye className="h-5 w-5" />
                  </button>
                </TableActionCell>
              </TableRow>

              <TableRow>
                <TableCell>Budi Hartono</TableCell>
                <TableCell>Posko Selatan</TableCell>
                <TableCell>
                  <StatusBadge status="Stress" />
                </TableCell>
                <TableActionCell>
                  <button
                    type="button"
                    aria-label="View penyintas"
                    className="text-[#1D2939] hover:text-[#4CAF4F]"
                  >
                    <Eye className="h-5 w-5" />
                  </button>
                </TableActionCell>
              </TableRow>
            </TableBody>
          </Table>

          <Pagination currentPage={1} totalPages={10} />
        </section>
      </div>
    </main>
  );
}
