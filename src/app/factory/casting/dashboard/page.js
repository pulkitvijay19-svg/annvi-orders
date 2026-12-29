import { redirect } from "next/navigation";

export default async function CastingDashboardPage({ searchParams }) {
  const p = await searchParams;
  const batch = typeof p?.batch === "string" ? p.batch : "";
  redirect("/factory/casting-v2/dashboard" + (batch ? "?batch=" + encodeURIComponent(batch) : ""));
}
