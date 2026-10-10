import { ManagementForm } from "@/src/components/management/management-form";
import { mockPosko } from "@/src/data/management-mock-data";

export function PerangkatForm({ mode = "create" }: { mode?: "create" | "edit" }) {
  return <ManagementForm title={mode === "edit" ? "Edit Perangkat" : "Tambah Perangkat"} backHref="/perangkat" fields={[
    { name: "mac_address", label: "MAC Address", required: true },
    { name: "survivor_id", label: "Penyintas", required: true, options: [{ value: "rina", label: "Rina Sari" }, { value: "budi", label: "Budi Hartono" }] },
    { name: "posko_id", label: "Posko", required: true, options: mockPosko.map((posko) => ({ value: posko.id, label: posko.name })) },
    { name: "battery_percentage", label: "Battery (%)", type: "number" },
  ]} />;
}
