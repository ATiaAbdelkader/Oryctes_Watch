import DashboardClient from "@/components/DashboardClient";
import { loadLiterature } from "@/lib/literature";

export default function Page() {
  return <DashboardClient literature={loadLiterature()} />;
}
