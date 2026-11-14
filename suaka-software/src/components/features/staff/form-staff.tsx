"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ManagementForm } from "@/src/components/management/management-form";
import { apiRequest } from "@/src/lib/api";

export function StaffForm({ mode = "create" }: { mode?: "create" | "edit" }) {
  const router = useRouter();
  const [posko, setPosko] = useState<Array<{ id: string; camp_id: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    apiRequest("/staff/posko")
      .then((result) => {
        if (!result?.success || !Array.isArray(result.data)) throw new Error("Gagal memuat daftar posko.");
        if (active) setPosko(result.data);
      })
      .catch((err) => { if (active) setError(err instanceof Error ? err.message : "Gagal memuat daftar posko."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function save(data: Record<string, string>) {
    const result = await apiRequest("/staff", { method: "POST", body: JSON.stringify(data) });
    if (!result?.success) throw new Error(result?.message || "Gagal menyimpan staf.");
    router.push("/staff");
  }

  if (loading) return <p role="status">Memuat daftar posko...</p>;
  if (error) return <p role="alert">{error}</p>;
  if (posko.length === 0) return <p role="alert">Belum ada posko. Tambahkan posko terlebih dahulu sebelum menambahkan staf.</p>;
  return <ManagementForm title={mode === "edit" ? "Edit Staff" : "Tambah Staff"} backHref="/staff" fields={[
    { name: "full_name", label: "Nama Lengkap", required: true },
    { name: "email", label: "Email", type: "email", required: true },
    { name: "contact_number", label: "Nomor Kontak", type: "tel", required: true },
    { name: "role", label: "Role", required: true, options: [{ value: "admin", label: "Admin" }, { value: "nakes", label: "Nakes" }] },
    { name: "posko_id", label: "Posko", required: true, options: posko.map((item) => ({ value: item.id, label: item.camp_id })) },
    { name: "current_address", label: "Alamat Saat Ini", required: true },
  ]} onSave={mode === "create" ? save : undefined} />;
}
