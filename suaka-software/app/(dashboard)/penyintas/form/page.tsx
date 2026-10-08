"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Button } from "@/src/components/ui/button";
import { InputField } from "@/src/components/ui/input-field";
import { SelectField } from "@/src/components/ui/select-field";
import { ConfirmationModal } from "@/src/components/ui/confirmation-modal";

function FormSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-5">
      <div>
        <h2 className="font-display text-base font-semibold text-suaka-text-main">
          {title}
        </h2>
        <div className="mt-3 border-b border-suaka-border" />
      </div>
      <div className="grid gap-5 md:grid-cols-2">{children}</div>
    </section>
  );
}

export function PenyintasFormPage({
  mode = "create",
}: {
  mode?: "create" | "edit";
}) {
  const isEdit = mode === "edit";
  const [isConfirmationOpen, setIsConfirmationOpen] = useState(false);

  return (
    <div className="space-y-6">
      <header className="py-1 sm:py-2">
        <h1 className="font-display text-4xl font-bold tracking-[-0.02em] text-suaka-text-main">
          {isEdit ? "Edit Penyintas" : "Tambah Penyintas"}
        </h1>
      </header>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          setIsConfirmationOpen(true);
        }}
        className="rounded-xl border border-suaka-border bg-suaka-surface p-5 shadow-soft sm:p-6"
      >
        <div className="space-y-8">
          <FormSection title="Informasi Penyintas">
            <InputField
              label="Nama Lengkap"
              placeholder="Masukkan nama lengkap"
              required
              className="md:col-span-2"
            />
            <SelectField label="Jenis Kelamin" defaultValue="" required>
              <option value="" disabled>
                Pilih jenis kelamin
              </option>
              <option value="L">Laki-laki</option>
              <option value="P">Perempuan</option>
            </SelectField>
            <InputField label="Tanggal Lahir" type="date" required />
            <InputField
              label="Alamat Tinggal Saat Ini"
              placeholder="Masukkan alamat lengkap"
              required
              className="md:col-span-2"
            />
          </FormSection>

          <FormSection title="Kontak Darurat Penyintas">
            <InputField
              label="Nama Lengkap Kontak Darurat"
              placeholder="Masukkan nama kontak"
              required
            />
            <InputField
              label="Nomor Telepon"
              placeholder="Masukkan nomor telepon"
              type="tel"
              required
            />
            <SelectField
              label="Hubungan dengan Penyintas"
              defaultValue=""
              required
            >
              <option value="" disabled>
                Pilih hubungan
              </option>
              <option value="orang-tua">Orang Tua</option>
              <option value="saudara">Saudara</option>
              <option value="pasangan">Pasangan</option>
              <option value="teman">Teman</option>
            </SelectField>
          </FormSection>

          <FormSection title="Informasi Layanan & Perangkat">
            <SelectField label="Posko Pendampingan" defaultValue="" required>
              <option value="" disabled>
                Pilih posko
              </option>
              <option value="utara">Posko Utara</option>
              <option value="selatan">Posko Selatan</option>
              <option value="tengah">Posko Tengah</option>
            </SelectField>
            <SelectField label="Nakes Pendamping" defaultValue="" required>
              <option value="" disabled>
                Pilih nakes
              </option>
              <option value="dr-ayu">Ayu Saputra</option>
              <option value="dr-bima">Bima Wibowo</option>
              <option value="sinta">Sinta Dewi</option>
            </SelectField>
            <SelectField label="ID Perangkat SUAKA" defaultValue="">
              <option value="" disabled>
                Pilih perangkat
              </option>
              <option value="suaka-001">SUAKA-001</option>
              <option value="suaka-002">SUAKA-002</option>
              <option value="suaka-003">SUAKA-003</option>
            </SelectField>
          </FormSection>

          <footer className="flex flex-col-reverse gap-3 border-t border-suaka-border pt-6 sm:flex-row sm:justify-end">
            <Link href="/penyintas">
              <Button variant="outline" className="w-full sm:w-auto">
                Batal
              </Button>
            </Link>
            <Button type="submit" className="w-full sm:w-auto">
              {isEdit ? "Simpan Perubahan" : "Simpan Penyintas"}
            </Button>
          </footer>
        </div>
      </form>
      <ConfirmationModal
        open={isConfirmationOpen}
        title={isEdit ? "Simpan Perubahan?" : "Simpan Penyintas?"}
        description={
          isEdit
            ? "Anda yakin ingin menyimpan perubahan data penyintas ini?"
            : "Anda yakin ingin menyimpan data penyintas ini?"
        }
        confirmLabel="Simpan"
        onCancel={() => setIsConfirmationOpen(false)}
        onConfirm={() => setIsConfirmationOpen(false)}
      />
    </div>
  );
}

export default function CreatePenyintasPage() {
  return <PenyintasFormPage />;
}
