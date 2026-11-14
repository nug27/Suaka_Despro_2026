"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/src/components/ui/button";
import { InputField } from "@/src/components/ui/input-field";
import { SelectField } from "@/src/components/ui/select-field";
import { useRouter } from "next/navigation";
import { apiRequest } from "@/src/lib/api";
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

  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const savingRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [posko, setPosko] = useState<Array<{ id: string; camp_id: string }>>([]);
  const [staff, setStaff] = useState<Array<{ id: string; full_name: string }>>([]);
  const [devices, setDevices] = useState<Array<{ id: string; mac_address: string; survivor_id: string | null }>>([]);
  useEffect(() => {
    let active = true;
    Promise.all([apiRequest("/staff/posko"), apiRequest("/staff?role=nakes"), apiRequest("/devices")])
      .then(([camps, people, hardware]) => {
        if (![camps, people, hardware].every((result) => result?.success && Array.isArray(result.data))) throw new Error("Gagal memuat pilihan posko, nakes, dan perangkat.");
        if (active) { setPosko(camps.data); setStaff(people.data); setDevices(hardware.data.filter((item: { survivor_id: string | null }) => !item.survivor_id)); }
      })
      .catch((err) => { if (active) setLoadError(err instanceof Error ? err.message : "Gagal memuat form."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function save() {
    if (savingRef.current || !formRef.current) return;
    setIsConfirmationOpen(false);
    if (isEdit) { setError("Fitur edit penyintas belum tersedia."); return; }
    savingRef.current = true;
    setSaving(true);
    setError("");
    try {
      const data = Object.fromEntries(new FormData(formRef.current).entries());
      const result = await apiRequest("/survivors", { method: "POST", body: JSON.stringify(data) });
      if (!result?.success) throw new Error(result?.message || "Gagal menyimpan penyintas.");
      router.push("/penyintas");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan penyintas.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }
  if (loading) return <p role="status">Memuat form penyintas...</p>;
  if (loadError) return <p role="alert">{loadError}</p>;
  if (!posko.length || !staff.length) return <p role="alert">Tambahkan posko dan staf nakes terlebih dahulu sebelum menambahkan penyintas.</p>;

  return (
    <div className="space-y-6">
      <header className="py-1 sm:py-2">
        <h1 className="font-display text-4xl font-bold tracking-[-0.02em] text-suaka-text-main">
          {isEdit ? "Edit Penyintas" : "Tambah Penyintas"}
        </h1>
      </header>

      <form
        ref={formRef}
        aria-busy={saving}
        onSubmit={(event) => {
          event.preventDefault();
          if (!savingRef.current) { setError(""); setIsConfirmationOpen(true); }
        }}
        className="rounded-xl border border-suaka-border bg-suaka-surface p-5 shadow-soft sm:p-6"
      >
        <div className="space-y-8">
          <FormSection title="Informasi Penyintas">
            <InputField
              name="full_name" label="Nama Lengkap"
              placeholder="Masukkan nama lengkap"
              required
              className="md:col-span-2"
            />
            <SelectField name="gender" label="Jenis Kelamin" defaultValue="" required>
              <option value="" disabled>
                Pilih jenis kelamin
              </option>
              <option value="L">Laki-laki</option>
              <option value="P">Perempuan</option>
            </SelectField>
            <InputField name="date_of_birth" label="Tanggal Lahir" type="date" required />
            <InputField
              name="current_address" label="Alamat Tinggal Saat Ini"
              placeholder="Masukkan alamat lengkap"
              required
              className="md:col-span-2"
            />
          </FormSection>

          <FormSection title="Kontak Darurat Penyintas">
            <InputField
              name="emergency_contact_name" label="Nama Lengkap Kontak Darurat"
              placeholder="Masukkan nama kontak"
              required
            />
            <InputField
              name="emergency_contact_phone" label="Nomor Telepon"
              placeholder="Masukkan nomor telepon"
              type="tel"
              required
            />
            <SelectField
              name="emergency_contact_relation" label="Hubungan dengan Penyintas"
              defaultValue=""
              required
            >
              <option value="" disabled>
                Pilih hubungan
              </option>
              <option value="orang_tua">Orang Tua</option>
              <option value="saudara_kandung">Saudara</option>
              <option value="kerabat">Kerabat</option>
              <option value="lainnya">Lainnya</option>
              <option value="teman">Teman</option>
            </SelectField>
          </FormSection>

          <FormSection title="Informasi Layanan & Perangkat">
            <SelectField name="posko_id" label="Posko Pendampingan" defaultValue="" required>
              <option value="" disabled>
                Pilih posko
              </option>
              {posko.map((item) => <option key={item.id} value={item.id}>{item.camp_id}</option>)}
            </SelectField>
            <SelectField name="assigned_staff_id" label="Nakes Pendamping" defaultValue="" required>
              <option value="" disabled>
                Pilih nakes
              </option>
              {staff.map((item) => <option key={item.id} value={item.id}>{item.full_name}</option>)}
            </SelectField>
            <SelectField name="device_id" label="ID Perangkat SUAKA" defaultValue="">
              <option value="">Belum dipasangkan</option>
              {devices.map((item) => <option key={item.id} value={item.id}>{item.mac_address}</option>)}
            </SelectField>
          </FormSection>

          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <footer className="flex flex-col-reverse gap-3 border-t border-suaka-border pt-6 sm:flex-row sm:justify-end">
            <Link href="/penyintas">
              <Button variant="outline" className="w-full sm:w-auto">
                Batal
              </Button>
            </Link>
            <Button type="submit" disabled={saving} className="w-full sm:w-auto">
              {saving ? "Menyimpan..." : isEdit ? "Simpan Perubahan" : "Simpan Penyintas"}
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
        onConfirm={save}
      />
    </div>
  );
}

export default function CreatePenyintasPage() {
  return <PenyintasFormPage />;
}
