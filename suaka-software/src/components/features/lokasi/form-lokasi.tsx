"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ManagementForm } from "@/src/components/management/management-form";
import { apiRequest } from "@/src/lib/api";

export function LokasiForm({ mode = "create" }: { mode?: "create" | "edit" }) {
  const router = useRouter();
  const [staff, setStaff] = useState<Array<{ id: string; full_name: string }>>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    apiRequest("/staff")
      .then((res) => {
        if (!res?.success || !Array.isArray(res.data)) throw new Error(res?.message || "Gagal memuat koordinator.");
        setStaff(res.data);
      })
      .catch(() => setError("Gagal memuat koordinator. Muat ulang halaman dan pastikan backend aktif."));
  }, []);

  async function save(data: Record<string, string>) {
    const result = await apiRequest("/posko", { method: "POST", body: JSON.stringify(data) });
    if (!result?.success) throw new Error(result?.message || "Gagal menyimpan posko.");
    router.push("/lokasi");
  }

  if (error) return <p role="alert">{error}</p>;
  return <ManagementForm title={mode === "edit" ? "Edit Posko" : "Tambah Posko"} backHref="/lokasi" fields={[
    { name: "camp_id", label: "ID / Kode Posko", required: true },
    { name: "camp_address", label: "Alamat", required: true },
    { name: "staff_coordinator_id", label: "Koordinator", required: true, options: staff.map((item) => ({ value: item.id, label: item.full_name })) },
    { name: "hotline", label: "Hotline", type: "tel", required: true },
  ]} onSave={mode === "create" ? save : undefined} />;
}
