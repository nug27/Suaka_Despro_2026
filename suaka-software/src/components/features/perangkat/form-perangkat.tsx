"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ManagementForm } from "@/src/components/management/management-form";
import { apiRequest } from "@/src/lib/api";

type DeviceData = { mac_address: string; survivor_id: string | null; posko_id: string | null; battery_percentage: number | null };

export function PerangkatForm({ mode = "create", deviceId }: { mode?: "create" | "edit"; deviceId?: string }) {
  const router = useRouter();
  const [posko, setPosko] = useState<Array<{ id: string; camp_id: string }>>([]);
  const [survivors, setSurvivors] = useState<Array<{ id: string; full_name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [device, setDevice] = useState<DeviceData | null>(null);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        if (mode === "edit" && !deviceId) throw new Error("ID perangkat tidak tersedia.");
        const [camps, people, detail] = await Promise.all([
          apiRequest("/staff/posko"), apiRequest("/survivors"),
          mode === "edit" ? apiRequest(`/devices/${encodeURIComponent(deviceId!)}`) : Promise.resolve(null),
        ]);
        if (!camps?.success || !people?.success || !Array.isArray(camps.data) || !Array.isArray(people.data)) throw new Error("Gagal memuat posko dan penyintas.");
        if (mode === "edit" && (!detail?.success || !detail.data)) throw new Error("Gagal memuat perangkat.");
        if (active) { setPosko(camps.data); setSurvivors(people.data); setDevice(detail?.data ?? null); }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Gagal memuat form.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [mode, deviceId]);
  async function save(data: Record<string, string>) {
    const endpoint = mode === "edit" ? `/devices/${encodeURIComponent(deviceId!)}` : "/devices";
    const result = await apiRequest(endpoint, { method: mode === "edit" ? "PUT" : "POST", body: JSON.stringify(data) });
    if (!result?.success) throw new Error(result?.message || "Gagal menyimpan perangkat.");
    router.push("/perangkat");
  }
  if (loading) return <p role="status">Memuat form perangkat...</p>;
  if (error) return <p role="alert">{error}</p>;
  if (!posko.length) return <p role="alert">Tambahkan posko terlebih dahulu sebelum menambahkan perangkat.</p>;
  return <ManagementForm title={mode === "edit" ? "Edit Perangkat" : "Tambah Perangkat"} backHref="/perangkat" fields={[
    { name: "mac_address", label: "MAC Address", required: true, defaultValue: device?.mac_address },
    { name: "survivor_id", label: "Penyintas", defaultValue: device?.survivor_id ?? "", options: [{ value: "", label: "Belum dipasangkan" }, ...survivors.map((item) => ({ value: item.id, label: item.full_name }))] },
    { name: "posko_id", label: "Posko", required: true, defaultValue: device?.posko_id ?? "", options: posko.map((item) => ({ value: item.id, label: item.camp_id })) },
    { name: "battery_percentage", label: "Baterai (%) - otomatis dari perangkat", disabled: true, defaultValue: device?.battery_percentage == null ? "" : String(device.battery_percentage) },
  ]} onSave={save} />;
}
