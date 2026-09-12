import { SuakaPage } from "@/src/presentation/SuakaPage";
import { getPageDefinition } from "@/src/domain/pageCatalog";

export default function Home() {
  return <SuakaPage page={getPageDefinition("p2")} />;
}
