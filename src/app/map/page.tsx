import MapClient from "@/components/MapClient";
import { loadLiterature } from "@/lib/literature";

export default function Page() {
  return <MapClient literature={loadLiterature()} />;
}
