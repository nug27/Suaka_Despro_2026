"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/src/components/ui/button";
import { InputField } from "@/src/components/ui/input-field";
import { SelectField } from "@/src/components/ui/select-field";
import { useRouter } from "next/navigation";
import type { SurvivorDetail } from "@/src/lib/survivor";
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
  survivorId,
}: {
  mode?: "create" | "edit";
  survivorId?: string;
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
  const [staff, setStaff] = useState<Array<{ id: string; full_name: string; role: string; posko_id: string | null }>>([]);
  const [selectedPoskoId, setSelectedPoskoId] = useState("");
  const [selectedStaffId, setSelectedStaffId] = useState("");
  const [devices, setDevices] = useState<Array<{ id: string; mac_address: string; survivor_id: string | null }>>([]);
  const [detail, setDetail] = useState<SurvivorDetail | null>(null);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        if (isEdit && !survivorId) throw new Error("ID penyintas tidak tersedia.");
        const [camps, people, hardware, record] = await Promise.all([
          apiRequest("/staff/posko"), apiRequest("/staff"), apiRequest("/devices"),
          isEdit ? apiRequest(`/survivors/${encodeURIComponent(survivorId!)}`) : Promise.resolve(null),
        ]);
        if (![camps, people, hardware].every((result) => result?.success && Array.isArray(result.data))) throw new Error("Gagal memuat pilihan posko, nakes, dan perangkat.");
        if (isEdit && (!record?.success || !record.data?.profile)) throw new Error("Gagal memuat penyintas.");
        if (active) {
          setPosko(camps.data);
          setStaff(people.data);
          const nextPoskoId = record?.data?.profile?.posko_id ?? "";
          const currentStaffId = record?.data?.profile?.assigned_staff_id ?? "";
          const currentStaff = people.data.find((item: { id: string; role: string; posko_id: string | null }) => item.id === currentStaffId);
          setSelectedPoskoId(nextPoskoId);
          setSelectedStaffId(currentStaff?.role === "nakes" && currentStaff.posko_id === nextPoskoId ? currentStaffId : "");
          setDevices(hardware.data.filter((item: { survivor_id: string | null }) => !item.survivor_id || item.survivor_id === survivorId));
          setDetail(record?.data ?? null);
        }
      } catch (err) {
        if (active) setLoadError(err instanceof Error ? err.message : "Gagal memuat form.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [isEdit, survivorId]);

  async function save() {
    if (savingRef.current || !formRef.current) return;
    setIsConfirmationOpen(false);
    savingRef.current = true;
    setSaving(true);
    setError("");
    try {
      const data = Object.fromEntries(new FormData(formRef.current).entries());
      const endpoint = isEdit ? `/survivors/${encodeURIComponent(survivorId!)}` : "/survivors";
      const result = await apiRequest(endpoint, { method: isEdit ? "PUT" : "POST", body: JSON.stringify(data) });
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
  const availableStaff = staff.filter((item) => item.role === "nakes" && item.posko_id === selectedPoskoId);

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
              name="full_name" defaultValue={detail?.profile.full_name ?? ""} label="Nama Lengkap"
              placeholder="Masukkan nama lengkap"
              required
              className="md:col-span-2"
            />
            <SelectField name="gender" defaultValue={detail?.profile.gender ?? ""} label="Jenis Kelamin" required>
              <option value="" disabled>
                Pilih jenis kelamin
              </option>
              <option value="L">Laki-laki</option>
              <option value="P">Perempuan</option>
            </SelectField>
            <InputField name="date_of_birth" defaultValue={detail?.profile.date_of_birth?.slice(0, 10) ?? ""} label="Tanggal Lahir" type="date" required />
            <InputField
              name="current_address" defaultValue={detail?.profile.current_address ?? ""} label="Alamat Tinggal Saat Ini"
              placeholder="Masukkan alamat lengkap"
              required
              className="md:col-span-2"
            />
          </FormSection>

          <FormSection title="Kontak Darurat Penyintas">
            <InputField
              name="emergency_contact_name" defaultValue={detail?.profile.emergency_contact_name ?? ""} label="Nama Lengkap Kontak Darurat"
              placeholder="Masukkan nama kontak"
              required
            />
            <InputField
              name="emergency_contact_phone" defaultValue={detail?.profile.emergency_contact_phone ?? ""} label="Nomor Telepon"
              placeholder="Masukkan nomor telepon"
              type="tel"
              required
            />
            <SelectField
              name="emergency_contact_relation" defaultValue={detail?.profile.emergency_contact_relation ?? ""} label="Hubungan dengan Penyintas"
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
            <SelectField
              name="posko_id"
              value={selectedPoskoId}
              label="Posko Pendampingan"
              required
              onChange={(event) => {
                setSelectedPoskoId(event.target.value);
                setSelectedStaffId("");
              }}
            >
              <option value="" disabled>
                Pilih posko
              </option>
              {posko.map((item) => <option key={item.id} value={item.id}>{item.camp_id}</option>)}
            </SelectField>
            <SelectField
              name="assigned_staff_id"
              value={selectedStaffId}
              label="Nakes Pendamping"
              required
              disabled={!selectedPoskoId}
              onChange={(event) => setSelectedStaffId(event.target.value)}
            >
              <option value="" disabled>
                {selectedPoskoId ? "Pilih nakes" : "Pilih posko terlebih dahulu"}
              </option>
              {availableStaff.map((item) => <option key={item.id} value={item.id}>{item.full_name}</option>)}
            </SelectField>
            <SelectField name="device_id" defaultValue={detail?.device?.id ?? ""} label="ID Perangkat SUAKA">
              <option value="">Belum dipasangkan</option>
              {devices.map((item) => <option key={item.id} value={item.id}>{item.id}</option>)}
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
