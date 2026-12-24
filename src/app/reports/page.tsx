import ReportsClient from "@/components/ReportsClient";
import { loadLiterature } from "@/lib/literature";

export default function Page() {
  return <ReportsClient literature={loadLiterature()} />;
}
