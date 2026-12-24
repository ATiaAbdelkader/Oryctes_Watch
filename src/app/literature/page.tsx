import LiteratureClient from "@/components/LiteratureClient";
import { loadLiterature } from "@/lib/literature";

export default function Page() {
  return <LiteratureClient literature={loadLiterature()} />;
}
