import { LokasiForm } from "@/src/components/features/lokasi/form-lokasi";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LokasiForm key={id} mode="edit" poskoId={id} />;
}
