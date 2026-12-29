import { redirect } from "next/navigation";

// Old dashboard links and the existing login redirect stay compatible.
export default function DashboardPage() {
  redirect("/factory/manufacturing-dashboard");
}
