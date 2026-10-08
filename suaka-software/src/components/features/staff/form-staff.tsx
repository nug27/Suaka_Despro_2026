import { ManagementForm } from "@/src/components/management/management-form";
import { mockPosko } from "@/src/data/management-mock-data";
export function StaffForm({ mode = "create" }: { mode?: "create" | "edit" }) {
  return <ManagementForm title={mode === "edit" ? "Edit Staff" : "Tambah Staff"} backHref="/staff" fields={[
    { name: "full_name", label: "Nama Lengkap", required: true },
    { name: "email", label: "Email", type: "email", required: true },
    { name: "contact_number", label: "Nomor Kontak", type: "tel", required: true },
    { name: "role", label: "Role", required: true, options: [{ value: "admin", label: "Admin" }, { value: "nakes", label: "Nakes" }] },
    { name: "posko_id", label: "Posko", required: true, options: mockPosko.map((posko) => ({ value: posko.id, label: posko.name })) },
    { name: "current_address", label: "Alamat Saat Ini", required: true },
  ]} />;
}
