"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ManagementForm } from "@/src/components/management/management-form";
import { apiRequest } from "@/src/lib/api";

export function PerangkatForm({ mode = "create" }: { mode?: "create" | "edit" }) {
  const router = useRouter();
  const [posko, setPosko] = useState<Array<{ id: string; camp_id: string }>>([]);
  const [survivors, setSurvivors] = useState<Array<{ id: string; full_name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    Promise.all([apiRequest("/staff/posko"), apiRequest("/survivors")])
      .then(([camps, people]) => {
        if (!camps?.success || !people?.success || !Array.isArray(camps.data) || !Array.isArray(people.data)) throw new Error("Gagal memuat posko dan penyintas.");
        if (active) { setPosko(camps.data); setSurvivors(people.data); }
      })
      .catch((err) => { if (active) setError(err instanceof Error ? err.message : "Gagal memuat form."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  async function save(data: Record<string, string>) {
    const result = await apiRequest("/devices", { method: "POST", body: JSON.stringify(data) });
    if (!result?.success) throw new Error(result?.message || "Gagal menyimpan perangkat.");
    router.push("/perangkat");
  }
  if (loading) return <p role="status">Memuat form perangkat...</p>;
  if (error) return <p role="alert">{error}</p>;
  if (!posko.length) return <p role="alert">Tambahkan posko terlebih dahulu sebelum menambahkan perangkat.</p>;
  return <ManagementForm title={mode === "edit" ? "Edit Perangkat" : "Tambah Perangkat"} backHref="/perangkat" fields={[
    { name: "mac_address", label: "MAC Address", required: true },
    { name: "survivor_id", label: "Penyintas", options: [{ value: "", label: "Belum dipasangkan" }, ...survivors.map((item) => ({ value: item.id, label: item.full_name }))] },
    { name: "posko_id", label: "Posko", required: true, options: posko.map((item) => ({ value: item.id, label: item.camp_id })) },
    { name: "battery_percentage", label: "Battery (%)", type: "number" },
  ]} onSave={mode === "create" ? save : undefined} />;
}
