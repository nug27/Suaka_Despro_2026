"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ManagementForm } from "@/src/components/management/management-form";
import { apiRequest } from "@/src/lib/api";

type StaffData = { full_name: string; email: string | null; contact_number: string | null; role: string; posko_id: string | null; current_address: string | null };

export function StaffForm({ mode = "create", staffId }: { mode?: "create" | "edit"; staffId?: string }) {
  const router = useRouter();
  const [posko, setPosko] = useState<Array<{ id: string; camp_id: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [staff, setStaff] = useState<StaffData | null>(null);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        if (mode === "edit" && !staffId) throw new Error("ID staf tidak tersedia.");
        const [result, detail] = await Promise.all([
          apiRequest("/staff/posko"),
          mode === "edit" ? apiRequest(`/staff/${encodeURIComponent(staffId!)}`) : Promise.resolve(null),
        ]);
        if (!result?.success || !Array.isArray(result.data)) throw new Error("Gagal memuat daftar posko.");
        if (mode === "edit" && (!detail?.success || !detail.data)) throw new Error("Gagal memuat staf.");
        if (active) { setPosko(result.data); setStaff(detail?.data ?? null); }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Gagal memuat form staf.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [mode, staffId]);

  async function save(data: Record<string, string>) {
    const endpoint = mode === "edit" ? `/staff/${encodeURIComponent(staffId!)}` : "/staff";
    const result = await apiRequest(endpoint, { method: mode === "edit" ? "PUT" : "POST", body: JSON.stringify(data) });
    if (!result?.success) throw new Error(result?.message || "Gagal menyimpan staf.");
    router.push("/staff");
  }

  if (loading) return <p role="status">Memuat daftar posko...</p>;
  if (error) return <p role="alert">{error}</p>;
  if (posko.length === 0) return <p role="alert">Belum ada posko. Tambahkan posko terlebih dahulu sebelum menambahkan staf.</p>;
  return <ManagementForm title={mode === "edit" ? "Edit Staff" : "Tambah Staff"} backHref="/staff" fields={[
    { name: "full_name", label: "Nama Lengkap", required: true, defaultValue: staff?.full_name },
    { name: "email", label: "Email", type: "email", required: true, defaultValue: staff?.email ?? "" },
    ...(mode === "create" ? [{ name: "password", label: "Kata Sandi", type: "password" as const, required: true, minLength: 8, maxLength: 72 }] : []),
    { name: "contact_number", label: "Nomor Kontak", type: "tel", required: true, defaultValue: staff?.contact_number ?? "" },
    { name: "role", label: "Role", required: true, defaultValue: staff?.role, options: [{ value: "admin", label: "Admin" }, { value: "nakes", label: "Nakes" }] },
    { name: "posko_id", label: "Posko", required: true, defaultValue: staff?.posko_id ?? "", options: posko.map((item) => ({ value: item.id, label: item.camp_id })) },
    { name: "current_address", label: "Alamat Saat Ini", required: true, defaultValue: staff?.current_address ?? "" },
  ]} onSave={save} />;
}
