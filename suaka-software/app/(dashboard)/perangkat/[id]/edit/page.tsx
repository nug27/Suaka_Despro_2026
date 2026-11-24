import { PerangkatForm } from "@/src/components/features/perangkat/form-perangkat";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PerangkatForm key={id} mode="edit" deviceId={id} />;
}
