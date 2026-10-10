import { ManagementForm } from "@/src/components/management/management-form";
export function LokasiForm({ mode = "create" }: { mode?: "create" | "edit" }) {
  return <ManagementForm title={mode === "edit" ? "Edit Posko" : "Tambah Posko"} backHref="/lokasi" fields={[
    { name: "camp_id", label: "ID / Kode Posko", required: true },
    { name: "camp_address", label: "Alamat", required: true },
    { name: "staff_coordinator_id", label: "Koordinator", required: true, options: [{ value: "STAFF-001", label: "Ayu Saputra" }, { value: "STAFF-002", label: "Bima Wibowo" }] },
    { name: "hotline", label: "Hotline", type: "tel", required: true },
  ]} />;
}
