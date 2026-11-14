import { StaffForm } from "@/src/components/features/staff/form-staff";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <StaffForm key={id} mode="edit" staffId={id} />;
}
