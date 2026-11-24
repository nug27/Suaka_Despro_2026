import { PenyintasFormPage } from "../../form/page";

export default async function EditPenyintasPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PenyintasFormPage key={id} mode="edit" survivorId={id} />;
}
