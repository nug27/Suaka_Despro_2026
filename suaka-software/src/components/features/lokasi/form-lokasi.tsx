"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ManagementForm } from "@/src/components/management/management-form";
import { apiRequest } from "@/src/lib/api";

type PoskoData = { camp_id: string; camp_address: string; staff_coordinator_id: string | null; hotline: string | null };

export function LokasiForm({ mode = "create", poskoId }: { mode?: "create" | "edit"; poskoId?: string }) {
  const router = useRouter();
  const [staff, setStaff] = useState<Array<{ id: string; full_name: string }>>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [posko, setPosko] = useState<PoskoData | null>(null);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        if (mode === "edit" && !poskoId) throw new Error("ID posko tidak tersedia.");
        const [staffResult, poskoResult] = await Promise.all([
          apiRequest("/staff"),
          mode === "edit" ? apiRequest(`/posko/${encodeURIComponent(poskoId!)}`) : Promise.resolve(null),
        ]);
        if (!staffResult?.success || !Array.isArray(staffResult.data)) throw new Error("Gagal memuat koordinator.");
        if (mode === "edit" && (!poskoResult?.success || !poskoResult.data)) throw new Error("Gagal memuat posko.");
        if (active) { setStaff(staffResult.data); setPosko(poskoResult?.data ?? null); }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Gagal memuat form posko.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [mode, poskoId]);

  async function save(data: Record<string, string>) {
    const endpoint = mode === "edit" ? `/posko/${encodeURIComponent(poskoId!)}` : "/posko";
    const result = await apiRequest(endpoint, { method: mode === "edit" ? "PUT" : "POST", body: JSON.stringify(data) });
    if (!result?.success) throw new Error(result?.message || "Gagal menyimpan posko.");
    router.push("/lokasi");
  }

  if (error) return <p role="alert">{error}</p>;
  if (loading) return <p role="status">Memuat form posko...</p>;
  return <ManagementForm title={mode === "edit" ? "Edit Posko" : "Tambah Posko"} backHref="/lokasi" fields={[
    { name: "camp_id", label: "ID / Kode Posko", required: true, defaultValue: posko?.camp_id },
    { name: "camp_address", label: "Alamat", required: true, defaultValue: posko?.camp_address },
    { name: "staff_coordinator_id", label: "Koordinator", required: true, defaultValue: posko?.staff_coordinator_id ?? "", options: staff.map((item) => ({ value: item.id, label: item.full_name })) },
    { name: "hotline", label: "Hotline", type: "tel", required: true, defaultValue: posko?.hotline ?? "" },
  ]} onSave={save} />;
}
