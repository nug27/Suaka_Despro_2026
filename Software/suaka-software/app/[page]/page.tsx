import { notFound } from "next/navigation";
import { SuakaPage } from "@/src/presentation/SuakaPage";
import { getPageDefinition, pageCatalog } from "@/src/domain/pageCatalog";

type RouteProps = { params: Promise<{ page: string }> };

export function generateStaticParams() {
  return pageCatalog.map((page) => ({ page: page.key }));
}

export default async function RoutePage({ params }: RouteProps) {
  const { page: pageKey } = await params;
  const page = pageCatalog.find((item) => item.key === pageKey);
  if (!page) notFound();
  return <SuakaPage page={page ?? getPageDefinition("p2")} />;
}
